import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { createOrder, type CreateOrderItemInput } from "@/lib/order-service";
import { logActivity } from "@/lib/activity-logger";
import { processShopeeSettlement } from "@/lib/shopee-settlement-service";
import type { OrderChannel, OrderStatus, PaymentMethod } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

// Helper: Chuẩn hóa chuỗi tìm kiếm tiêu đề (bỏ dấu tiếng Việt, chuyển đ -> d, chữ thường)
function normalizeHeader(str: string): string {
  return (str || "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

// Helper: Phân tích giá trị ngày tháng từ Excel cell
function parseDateValue(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (typeof val === "string") {
    // Thử parse YYYY-MM-DD HH:mm (Shopee format)
    const ymdMatch = val.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?/);
    if (ymdMatch) {
      const year = parseInt(ymdMatch[1], 10);
      const month = parseInt(ymdMatch[2], 10) - 1;
      const day = parseInt(ymdMatch[3], 10);
      const hour = ymdMatch[4] ? parseInt(ymdMatch[4], 10) : 0;
      const minute = ymdMatch[5] ? parseInt(ymdMatch[5], 10) : 0;
      const d = new Date(year, month, day, hour, minute);
      if (!isNaN(d.getTime())) return d;
    }
    // Thử parse DD/MM/YYYY
    const dmyMatch = val.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      const hour = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
      const minute = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
      const d = new Date(year, month, day, hour, minute);
      if (!isNaN(d.getTime())) return d;
    }
    const parsed = new Date(val);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

// Helper: Phân tích số
function parseNumber(val: any, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "number") return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9.-]/g, "");
    const num = parseFloat(cleaned);
    return isNaN(num) ? fallback : num;
  }
  return fallback;
}

// Helper: Chuyển đổi trạng thái tiếng Việt (từ Shopee / TikTok) sang OrderStatus enum
function parseOrderStatus(rawStatus: string | undefined, defaultStatus: OrderStatus = "PROCESSING"): OrderStatus {
  if (!rawStatus) return defaultStatus;
  const norm = normalizeHeader(rawStatus);

  // 1. Đã giao / Hoàn thành
  if (
    norm.includes("dagiao") ||
    norm.includes("delivered") ||
    norm.includes("hoanthanh") ||
    norm.includes("completed")
  ) {
    return "DELIVERED";
  }

  // 2. Đang giao hàng
  if (
    norm.includes("danggiao") ||
    norm.includes("shipping") ||
    norm.includes("intransit") ||
    norm.includes("dangvanchuyen")
  ) {
    return "SHIPPING";
  }

  // 3. Đang xử lý / Chờ lấy hàng / Đã xác nhận
  if (
    norm.includes("choleyhang") ||
    norm.includes("cholayhang") ||
    norm.includes("dangxuly") ||
    norm.includes("processing") ||
    norm.includes("daxacnhan") ||
    norm.includes("confirmed") ||
    norm.includes("readytoship")
  ) {
    return "PROCESSING";
  }

  // 4. Chờ thanh toán / Chờ xác nhận
  if (
    norm.includes("chothanhtoan") ||
    norm.includes("choxacnhan") ||
    norm.includes("pending") ||
    norm.includes("unpaid")
  ) {
    return "PENDING";
  }

  // 5. Đã hủy
  if (
    norm.includes("dahuy") ||
    norm.includes("cancelled") ||
    norm.includes("canceled") ||
    norm.includes("huy")
  ) {
    return "CANCELLED";
  }

  // 6. Trả hàng / Hoàn tiền
  if (
    norm.includes("trahang") ||
    norm.includes("hoantien") ||
    norm.includes("returned") ||
    norm.includes("refund")
  ) {
    return "RETURNED";
  }

  return defaultStatus;
}

// Helper: Chuyển đổi phương thức thanh toán
function parsePaymentMethod(rawMethod: string | undefined): PaymentMethod {
  if (!rawMethod) return "COD";
  const norm = normalizeHeader(rawMethod);
  if (norm.includes("shopeepay") || norm.includes("vi") || norm.includes("wallet") || norm.includes("momo") || norm.includes("zalopay")) {
    return "E_WALLET";
  }
  if (norm.includes("nganhang") || norm.includes("bank") || norm.includes("chuyenkhoan") || norm.includes("transfer")) {
    return "BANK_TRANSFER";
  }
  if (norm.includes("the") || norm.includes("card") || norm.includes("credit") || norm.includes("debit")) {
    return "CREDIT_CARD";
  }
  if (norm.includes("tienmat") || norm.includes("cash")) {
    return "CASH";
  }
  return "COD";
}

export async function POST(request: Request) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const defaultChannel = (formData.get("defaultChannel") as string) || "SHOPEE";

    if (!file) {
      return NextResponse.json({ error: "Vui lòng chọn file Excel để nhập" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);

    // KIỂM TRA ĐẶC TRƯNG FILE: Nếu có sheet "Doanh thu", đây là file Bảng kê quyết toán Shopee (BK-PS-...)
    const isSettlementFile = Boolean(workbook.getWorksheet("Doanh thu"));
    if (isSettlementFile) {
      const settlementResult = await processShopeeSettlement(workbook, companyId, user?.id);
      if (settlementResult.isSettlement) {
        await logActivity({
          companyId,
          userId: user?.id,
          module: "revenue",
          action: "IMPORT",
          targetType: "OrderSettlement",
          targetId: companyId,
          description: settlementResult.message,
          details: {
            importedCount: settlementResult.importedCount,
            updatedCount: settlementResult.updatedCount,
            returnedCount: settlementResult.returnedCount,
            totalOrders: settlementResult.totalOrders,
            totalPayout: settlementResult.totalPayout,
          },
        });
        return NextResponse.json(settlementResult);
      }
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return NextResponse.json({ error: "File Excel không có trang tính (Sheet) nào" }, { status: 400 });
    }

    // 1. Tìm dòng Header (duyệt 10 dòng đầu tiên)
    let headerRowIndex = -1;
    const columnMap: Record<string, number> = {}; // Tên trường -> số thứ tự cột (1-indexed)

    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (headerRowIndex !== -1 || rowNumber > 10) return;

      const rowValues = row.values as any[];
      const normalizedCells = rowValues.map((v) => normalizeHeader(String(v || "")));

      // Kiểm tra xem dòng này có các từ khóa đặc trưng của bảng đơn hàng không
      const hasOrderId = normalizedCells.some((c) =>
        c.includes("madon") || c.includes("orderid") || c.includes("mahang") || c.includes("ordercode")
      );
      const hasSku = normalizedCells.some((c) =>
        c.includes("sku") || c.includes("maphanloai") || c.includes("masanpham") || c.includes("mahanghoa")
      );

      if (hasOrderId || hasSku) {
        headerRowIndex = rowNumber;
        // Ánh xạ cột
        rowValues.forEach((val, colIdx) => {
          if (!val) return;
          const norm = normalizeHeader(String(val));

          // Mã đơn hàng
          if (!columnMap.orderId && (norm.includes("madonhang") || norm === "madon" || norm.includes("orderid") || norm.includes("ordercode"))) {
            columnMap.orderId = colIdx;
          }
          // Trạng thái đơn hàng
          else if (!columnMap.orderStatus && (norm.includes("trangthaidonhang") || norm.includes("trangthai") || norm.includes("orderstatus") || norm.includes("status"))) {
            columnMap.orderStatus = colIdx;
          }
          // SKU phân loại hàng (Ưu tiên)
          else if (!columnMap.skuVariation && (norm.includes("skuphanloai") || norm.includes("variation") || norm === "skuphanloaihang")) {
            columnMap.skuVariation = colIdx;
          }
          // SKU sản phẩm (Dự phòng)
          else if (!columnMap.productSku && (norm.includes("skusanpham") || norm.includes("productsku") || norm === "sku" || norm.includes("maphanloai") || norm.includes("masanpham"))) {
            columnMap.productSku = colIdx;
          }
          // Tên sản phẩm
          else if (!columnMap.productName && (norm.includes("tensanpham") || norm.includes("productname") || norm.includes("tenhang") || norm.includes("tensp"))) {
            columnMap.productName = colIdx;
          }
          // Tên phân loại hàng (biến thể)
          else if (!columnMap.variantName && (norm.includes("tenphanloai") || norm.includes("variationname"))) {
            columnMap.variantName = colIdx;
          }
          // Số lượng
          else if (!columnMap.quantity && (norm.includes("soluong") || norm.includes("quantity") || norm === "sl" || norm === "qty")) {
            columnMap.quantity = colIdx;
          }
          // Giá bán / Giá ưu đãi
          else if (!columnMap.unitPrice && (norm.includes("giauudai") || norm.includes("dongia") || norm.includes("giagoc") || norm.includes("unitprice") || norm.includes("giaban") || norm.includes("itemprice"))) {
            columnMap.unitPrice = colIdx;
          }
          // Giảm giá / Khuyến mãi
          else if (!columnMap.discount && (norm.includes("magiamgiacuashop") || norm.includes("giamgia") || norm.includes("discount") || norm.includes("chietkhau") || norm.includes("voucher"))) {
            columnMap.discount = colIdx;
          }
          // Phí vận chuyển
          else if (!columnMap.shippingFee && (norm.includes("phivanchuyenmanguoimuoitra") || norm.includes("phivanchuyen") || norm.includes("shippingfee") || norm.includes("tienship") || norm.includes("phiship"))) {
            columnMap.shippingFee = colIdx;
          }
          // Kênh bán
          else if (!columnMap.channel && (norm.includes("kenhban") || norm.includes("channel") || norm.includes("san") || norm.includes("platform"))) {
            columnMap.channel = colIdx;
          }
          // Tên người nhận (bỏ qua 'nhận xét từ người mua')
          else if (!columnMap.customerName && !norm.includes("nhanxet") && (norm.includes("tennguoinhan") || norm.includes("nguoimua") || norm.includes("nguoinhan") || norm.includes("tenkhach") || norm.includes("recipient") || norm.includes("customername") || norm.includes("buyer"))) {
            columnMap.customerName = colIdx;
          }
          // Số điện thoại
          else if (!columnMap.customerPhone && (norm.includes("sodienthoai") || norm.includes("sdt") || norm.includes("phone") || norm.includes("dienthoai"))) {
            columnMap.customerPhone = colIdx;
          }
          // Địa chỉ nhận hàng
          else if (!columnMap.customerAddress && (norm.includes("diachinhanhang") || norm.includes("diachi") || norm.includes("address") || norm.includes("detailedaddress"))) {
            columnMap.customerAddress = colIdx;
          }
          // Tỉnh / Thành phố
          else if (!columnMap.city && (norm.includes("tinhthanhpho") || norm.includes("province") || norm.includes("city"))) {
            columnMap.city = colIdx;
          }
          // TP / Quận / Huyện
          else if (!columnMap.district && (norm.includes("tpquanhuyen") || norm.includes("quanhuyen") || norm.includes("district"))) {
            columnMap.district = colIdx;
          }
          // Mã vận đơn
          else if (!columnMap.trackingCode && (norm.includes("mavandon") || norm.includes("mavan") || norm.includes("tracking"))) {
            columnMap.trackingCode = colIdx;
          }
          // Đơn vị vận chuyển
          else if (!columnMap.carrier && (norm.includes("donvivanchuyen") || norm.includes("carrier") || norm.includes("dvvc"))) {
            columnMap.carrier = colIdx;
          }
          // Ngày đặt hàng
          else if (!columnMap.orderDate && (norm.includes("ngaydathang") || norm.includes("ngaydat") || norm.includes("orderdate") || norm.includes("thoigiantao") || norm.includes("createdtime"))) {
            columnMap.orderDate = colIdx;
          }
          // Phương thức thanh toán
          else if (!columnMap.paymentMethod && (norm.includes("phuongthucthanhtoan") || norm.includes("paymentmethod"))) {
            columnMap.paymentMethod = colIdx;
          }
          // Ghi chú
          else if (!columnMap.note && (norm.includes("ghichu") || norm.includes("note") || norm.includes("loinhan") || norm.includes("nhanxettu"))) {
            columnMap.note = colIdx;
          }
          // Mã yêu cầu hoàn tiền / Mã đơn trả hàng
          else if (!columnMap.returnOrderCode && (norm.includes("mayeucauhoantien") || norm.includes("madontrahang") || norm.includes("returnid") || norm.includes("returncode") || norm.includes("mahoantien") || norm.includes("trahang"))) {
            columnMap.returnOrderCode = colIdx;
          }
        });
      }
    });

    if (headerRowIndex === -1 || !columnMap.orderId) {
      return NextResponse.json(
        {
          error:
            "Không tìm thấy cột 'Mã đơn hàng' (Order ID). Vui lòng kiểm tra tiêu đề file hoặc tải file mẫu Excel chuẩn để đối chiếu.",
        },
        { status: 400 }
      );
    }

    // 2. Thu thập và nhóm dữ liệu theo Mã đơn hàng
    interface RawOrderRow {
      orderId: string;
      rawStatus: string;
      sku: string;
      productName: string;
      variantName: string;
      quantity: number;
      unitPrice: number;
      discount: number;
      shippingFee: number;
      channel: string;
      customerName: string;
      customerPhone: string;
      customerAddress: string;
      trackingCode: string;
      carrier: string;
      returnOrderCode?: string;
      orderDate: Date;
      paymentMethod: string;
      note: string;
    }

    const ordersGrouped: Record<string, RawOrderRow[]> = {};
    let totalRowsCount = 0;

    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber <= headerRowIndex) return;

      const getCellVal = (colIdx: number | undefined) => {
        if (!colIdx) return "";
        const cell = row.getCell(colIdx);
        return cell ? cell.text || (cell.value as string) || "" : "";
      };

      const orderId = String(getCellVal(columnMap.orderId)).trim();
      if (!orderId) return; // Bỏ qua dòng không có mã đơn

      const rawStatus = String(getCellVal(columnMap.orderStatus)).trim();
      
      // SKU: Ưu tiên SKU phân loại hàng, nếu trống thì lấy SKU sản phẩm
      let sku = String(getCellVal(columnMap.skuVariation)).trim();
      if (!sku) {
        sku = String(getCellVal(columnMap.productSku)).trim();
      }

      const productName = String(getCellVal(columnMap.productName)).trim() || "Sản phẩm";
      const variantName = String(getCellVal(columnMap.variantName)).trim();
      const quantity = Math.max(1, Math.round(parseNumber(getCellVal(columnMap.quantity), 1)));
      const unitPrice = parseNumber(getCellVal(columnMap.unitPrice), 0);
      const discount = parseNumber(getCellVal(columnMap.discount), 0);
      const shippingFee = parseNumber(getCellVal(columnMap.shippingFee), 0);
      const channelRaw = String(getCellVal(columnMap.channel)).toUpperCase().trim();
      const customerName = String(getCellVal(columnMap.customerName)).trim();
      const customerPhone = String(getCellVal(columnMap.customerPhone)).trim();
      
      // Ghép địa chỉ chi tiết
      const addressBase = String(getCellVal(columnMap.customerAddress)).trim();
      const district = String(getCellVal(columnMap.district)).trim();
      const city = String(getCellVal(columnMap.city)).trim();
      const fullAddressParts = [addressBase, district, city].filter(Boolean);
      const customerAddress = fullAddressParts.length > 0 ? fullAddressParts.join(", ") : "";

      const trackingCode = String(getCellVal(columnMap.trackingCode)).trim();
      const carrier = String(getCellVal(columnMap.carrier)).trim();
      const returnOrderCode = String(getCellVal(columnMap.returnOrderCode)).trim();
      const orderDate = parseDateValue(row.getCell(columnMap.orderDate || 0)?.value);
      const paymentMethod = String(getCellVal(columnMap.paymentMethod)).trim();
      const note = String(getCellVal(columnMap.note)).trim();

      let channel = defaultChannel;
      if (channelRaw.includes("SHOPEE")) channel = "SHOPEE";
      else if (channelRaw.includes("TIKTOK")) channel = "TIKTOK_SHOP";
      else if (channelRaw.includes("LAZADA")) channel = "LAZADA";
      else if (channelRaw.includes("POS") || channelRaw.includes("QUAY") || channelRaw.includes("OFFLINE")) channel = "POS_STORE";

      if (!ordersGrouped[orderId]) {
        ordersGrouped[orderId] = [];
      }

      ordersGrouped[orderId].push({
        orderId,
        rawStatus,
        sku,
        productName,
        variantName,
        quantity,
        unitPrice,
        discount,
        shippingFee,
        channel,
        customerName,
        customerPhone,
        customerAddress,
        trackingCode,
        carrier,
        returnOrderCode,
        orderDate,
        paymentMethod,
        note,
      });

      totalRowsCount++;
    });

    const distinctOrderIds = Object.keys(ordersGrouped);
    if (distinctOrderIds.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy dòng dữ liệu đơn hàng hợp lệ nào trong file" }, { status: 400 });
    }

    // 3. Tìm các đơn đã tồn tại trong DB để thực hiện UPSERT (cập nhật trạng thái hoặc bỏ qua)
    const existingOrders = await prisma.order.findMany({
      where: {
        companyId,
        OR: [
          { externalOrderId: { in: distinctOrderIds } },
          { code: { in: distinctOrderIds } },
        ],
      },
      include: {
        items: true,
      },
    });

    const existingOrderMap = new Map<string, typeof existingOrders[0]>();
    existingOrders.forEach((o) => {
      if (o.externalOrderId) existingOrderMap.set(o.externalOrderId, o);
      if (o.code) existingOrderMap.set(o.code, o);
    });

    // 4. Lấy danh sách sản phẩm trong kho của công ty để khớp SKU
    const allSkusInFile = Array.from(
      new Set(
        Object.values(ordersGrouped)
          .flat()
          .map((r) => r.sku)
          .filter(Boolean)
      )
    );

    const matchedProducts = await prisma.product.findMany({
      where: {
        companyId,
        isArchived: false,
        OR: [
          { barcode: { in: allSkusInFile } },
          { sku: { in: allSkusInFile } },
        ],
      },
      select: {
        id: true,
        sku: true,
        barcode: true,
        name: true,
        colorName: true,
        sizeName: true,
        sellingPrice: true,
        costPrice: true,
        stockQuantity: true,
      },
    });

    const productByBarcodeMap = new Map(matchedProducts.map((p) => [p.barcode, p]));
    const productsBySkuMap = new Map<string, typeof matchedProducts>();
    for (const p of matchedProducts) {
      const list = productsBySkuMap.get(p.sku) || [];
      list.push(p);
      productsBySkuMap.set(p.sku, list);
    }

    const resolveImportedProduct = (code?: string, variantName?: string) => {
      if (!code) return undefined;
      const clean = code.trim();
      // 1. Exact Barcode match (unambiguously differentiates variants sharing the same 6-char SKU!)
      const byBarcode = productByBarcodeMap.get(clean);
      if (byBarcode) return byBarcode;

      // 2. SKU match: if multiple sub-variants share 1 SKU (e.g. CX1185 for Unseal & Newseal), match by variantName
      const candidates = productsBySkuMap.get(clean);
      if (!candidates || candidates.length === 0) return undefined;
      if (candidates.length === 1) return candidates[0];
      if (variantName && variantName.trim()) {
        const vNorm = variantName.trim().toLowerCase();
        const exactVariant = candidates.find((c) => {
          const s = (c.sizeName || "").trim().toLowerCase();
          const col = (c.colorName || "").trim().toLowerCase();
          return (s && vNorm.includes(s)) || (col && vNorm.includes(col));
        });
        if (exactVariant) return exactVariant;
      }
      return candidates[0];
    };

    // 5. Tiến hành UPSERT: Cập nhật trạng thái đơn cũ hoặc tạo mới đơn chưa có
    let importedCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;
    const warnings: string[] = [];
    const missingSkus = new Set<string>();
    const statusUpdates: { orderId: string; code: string; oldStatus: OrderStatus; newStatus: OrderStatus }[] = [];

    for (const [orderId, items] of Object.entries(ordersGrouped)) {
      const firstItem = items[0];
      const channel = (firstItem.channel || defaultChannel) as OrderChannel;

      // Xác định trạng thái mục tiêu từ file Excel:
      // Nếu là đơn POS/Offline mà không có trạng thái trong file, mặc định là DELIVERED ("Hoàn thành")
      // Nếu là Shopee/sàn khác, bám theo cột trạng thái trong file (mặc định PROCESSING nếu trống)
      const defaultStatusForChannel: OrderStatus = channel === "POS_STORE" ? "DELIVERED" : "PROCESSING";
      const targetStatus: OrderStatus = parseOrderStatus(firstItem.rawStatus, defaultStatusForChannel);

      const existing = existingOrderMap.get(orderId);

      // --- TRƯỜNG HỢP 1: ĐƠN ĐÃ TỒN TẠI TRONG DB ---
      if (existing) {
        const isStatusChanged = targetStatus !== existing.orderStatus;
        const newTrackingCode = firstItem.trackingCode || existing.externalTrackingCode;
        const isTrackingChanged = firstItem.trackingCode && firstItem.trackingCode !== existing.externalTrackingCode;

        if (isStatusChanged || isTrackingChanged) {
          try {
            await prisma.$transaction(async (tx) => {
              // Nếu chuyển sang trạng thái HỦY hoặc TRẢ HÀNG từ trạng thái bình thường: Hoàn trả số lượng kho
              if (
                (targetStatus === "CANCELLED" || targetStatus === "RETURNED") &&
                existing.orderStatus !== "CANCELLED" &&
                existing.orderStatus !== "RETURNED"
              ) {
                for (const it of existing.items) {
                  if (it.productId) {
                    await tx.product.update({
                      where: { id: it.productId },
                      data: { stockQuantity: { increment: it.quantity } },
                    }).catch(() => {});
                  }
                }
              }
              // Nếu đơn trước đó bị HỦY / TRẢ HÀNG nay chuyển lại sang trạng thái xử lý/giao: Trừ kho lại
              else if (
                targetStatus !== "CANCELLED" &&
                targetStatus !== "RETURNED" &&
                (existing.orderStatus === "CANCELLED" || existing.orderStatus === "RETURNED")
              ) {
                for (const it of existing.items) {
                  if (it.productId) {
                    await tx.product.update({
                      where: { id: it.productId },
                      data: { stockQuantity: { decrement: it.quantity } },
                    }).catch(() => {});
                  }
                }
              }

              // Cập nhật trạng thái đơn hàng và thanh toán
              const nextPaymentStatus =
                targetStatus === "RETURNED"
                  ? "REFUNDED"
                  : targetStatus === "CANCELLED"
                  ? "UNPAID"
                  : targetStatus === "DELIVERED"
                  ? "PAID"
                  : existing.paymentStatus;

              await tx.order.update({
                where: { id: existing.id },
                data: {
                  orderStatus: targetStatus,
                  externalTrackingCode: newTrackingCode,
                  paymentStatus: nextPaymentStatus,
                  carrier: firstItem.carrier || existing.carrier,
                  returnOrderCode: firstItem.returnOrderCode || existing.returnOrderCode,
                },
              });
            });

            if (isStatusChanged) {
              updatedCount++;
              statusUpdates.push({
                orderId,
                code: existing.code,
                oldStatus: existing.orderStatus,
                newStatus: targetStatus,
              });
            } else {
              unchangedCount++;
            }
          } catch (err: any) {
            console.warn(`Lỗi cập nhật trạng thái đơn ${orderId}:`, err);
            warnings.push(`Cập nhật đơn ${orderId}: ${err.message}`);
          }
        } else {
          unchangedCount++;
        }
        continue;
      }

      // --- TRƯỜNG HỢP 2: ĐƠN HÀNG MỚI (CHƯA CÓ TRONG DB) ---
      const orderItemsInput: CreateOrderItemInput[] = items.map((item) => {
        const prod = resolveImportedProduct(item.sku, item.variantName);
        if (!prod && item.sku) {
          missingSkus.add(item.sku);
        }

        const fullName = item.variantName ? `${item.productName} (${item.variantName})` : item.productName;

        return {
          productId: prod?.id,
          sku: item.sku || "UNKNOWN_SKU",
          productName: fullName || prod?.name || "Sản phẩm",
          unitPrice: item.unitPrice > 0 ? item.unitPrice : (prod?.sellingPrice || 0),
          costPrice: prod?.costPrice || 0,
          quantity: item.quantity,
          discount: item.discount,
        };
      });

      // Tổng phí ship và giảm giá
      const shippingFee = items.reduce((sum, it) => sum + (it.shippingFee || 0), 0);
      const discountAmount = items.reduce((sum, it) => sum + (it.discount || 0), 0);
      const paymentMethod = parsePaymentMethod(firstItem.paymentMethod);
      const paymentStatus = targetStatus === "DELIVERED" ? "PAID" : "PAID";

      // Ghi chú kèm đơn vị vận chuyển nếu có
      let combinedNote = firstItem.note || "";
      if (firstItem.carrier) {
        combinedNote = combinedNote ? `[ĐVVC: ${firstItem.carrier}] ${combinedNote}` : `[ĐVVC: ${firstItem.carrier}]`;
      }

      try {
        await createOrder({
          companyId,
          channel,
          orderDate: firstItem.orderDate,
          orderStatus: targetStatus,
          paymentStatus,
          paymentMethod,
          customerName: firstItem.customerName || undefined,
          customerPhone: firstItem.customerPhone || undefined,
          customerAddress: firstItem.customerAddress || undefined,
          externalOrderId: orderId,
          externalTrackingCode: firstItem.trackingCode || undefined,
          carrier: firstItem.carrier || undefined,
          returnOrderCode: firstItem.returnOrderCode || undefined,
          shippingFee,
          discountAmount,
          note: combinedNote ? `Nhập từ file sàn: ${combinedNote}` : `Nhập từ file Excel sàn TMĐT (${channel})`,
          items: orderItemsInput,
        });

        importedCount++;
      } catch (err: any) {
        console.warn(`Lỗi tạo đơn ${orderId}:`, err);
        warnings.push(`Đơn ${orderId}: ${err.message}`);
      }
    }

    if (missingSkus.size > 0) {
      warnings.push(
        `Có ${missingSkus.size} mã SKU trong file không khớp với kho hàng (vẫn tạo đơn nhưng không thể trừ tồn kho tự động): ${Array.from(missingSkus).slice(0, 5).join(", ")}${missingSkus.size > 5 ? "..." : ""}`
      );
    }

    // 6. Ghi log hoạt động
    if (user && (importedCount > 0 || updatedCount > 0)) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name || "Quản trị viên",
        userEmail: user.email || "",
        userRole: user.role || "ADMIN",
        action: "IMPORT",
        module: "revenue",
        targetType: "Order",
        description: `Nhập file Excel (${file.name}): Tạo mới ${importedCount} đơn, Cập nhật trạng thái ${updatedCount} đơn, Giữ nguyên ${unchangedCount} đơn`,
      });
    }

    return NextResponse.json({
      success: true,
      totalRows: totalRowsCount,
      totalOrders: distinctOrderIds.length,
      importedCount,
      updatedCount,
      unchangedCount,
      statusUpdates: statusUpdates.slice(0, 50),
      warnings,
      message: `Đã xử lý ${distinctOrderIds.length} đơn hàng: Tạo mới ${importedCount} đơn, Cập nhật trạng thái ${updatedCount} đơn, Giữ nguyên ${unchangedCount} đơn.${warnings.length > 0 ? ` Có ${warnings.length} lưu ý.` : ""}`,
    });
  } catch (err: any) {
    console.error("POST /api/orders/import-excel error:", err);
    return NextResponse.json({ error: "Lỗi xử lý file Excel: " + err.message }, { status: 500 });
  }
}
