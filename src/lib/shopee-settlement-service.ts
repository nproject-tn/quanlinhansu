import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/client";

export interface SettlementProcessResult {
  isSettlement: boolean;
  importedCount: number;
  updatedCount: number;
  returnedCount: number;
  unchangedCount: number;
  totalOrders: number;
  totalGMV: number;
  totalPayout: number;
  statusTransitions: Array<{
    orderId: string;
    oldStatus: string;
    newStatus: string;
    reason?: string;
    returnOrderCode?: string;
    refundAmount?: number;
    payoutAmount?: number;
  }>;
  message: string;
}

/**
 * Xử lý file Bảng kê quyết toán / Doanh thu Shopee (BK-PS-...)
 */
export async function processShopeeSettlement(
  workbook: ExcelJS.Workbook,
  companyId: string,
  _userId?: string
): Promise<SettlementProcessResult> {
  // 1. Kiểm tra xem file có sheet "Doanh thu" hoặc "Bao cáo doanh thu" hay không
  const revWs = workbook.getWorksheet("Doanh thu");
  if (!revWs) {
    return {
      isSettlement: false,
      importedCount: 0,
      updatedCount: 0,
      returnedCount: 0,
      unchangedCount: 0,
      totalOrders: 0,
      totalGMV: 0,
      totalPayout: 0,
      statusTransitions: [],
      message: "Không phải file quyết toán doanh thu Shopee",
    };
  }

  // 2. Đọc sheet "Service Fee Details" (nếu có) để lấy phí hạ tầng và voucher xtra
  const serviceFeeMap = new Map<string, { infraFee: number; voucherXtra: number }>();
  const serviceFeeWs = workbook.getWorksheet("Service Fee Details");
  if (serviceFeeWs) {
    for (let r = 3; r <= serviceFeeWs.rowCount; r++) {
      const row = serviceFeeWs.getRow(r);
      const orderId = String(row.getCell(2).value || "").trim();
      if (orderId) {
        serviceFeeMap.set(orderId, {
          infraFee: Math.abs(Number(row.getCell(3).value) || 0),
          voucherXtra: Math.abs(Number(row.getCell(4).value) || 0),
        });
      }
    }
  }

  // 3. Đọc dữ liệu đơn hàng và sản phẩm từ sheet "Doanh thu"
  interface RawSettlementOrder {
    orderId: string;
    taxId: string;
    refundId: string | null;
    orderDate: Date;
    paidDate: Date;
    paymentMethod: string;
    netPayout: number;
    productPrice: number;
    refundAmount: number;
    sellerDiscount: number;
    fixedFee: number;
    serviceFee: number;
    txFee: number;
    affiliate: number;
    piShip: number;
    vat: number;
    tncn: number;
    buyerName: string;
    buyerPaid: number;
    sellerShipping: number;
    carrier: string;
    infraFee: number;
    voucherXtra: number;
  }

  interface RawSettlementSku {
    orderId: string;
    sku: string;
    productName: string;
    price: number;
  }

  const orderMap = new Map<string, RawSettlementOrder>();
  const skuListMap = new Map<string, RawSettlementSku[]>();

  for (let r = 4; r <= revWs.rowCount; r++) {
    const row = revWs.getRow(r);
    const type = String(row.getCell(2).value || "").trim();
    const orderId = String(row.getCell(3).value || "").trim();
    if (!orderId) continue;

    if (type === "Sku") {
      const sku = String(row.getCell(6).value || "").trim();
      const productName = String(row.getCell(7).value || "").trim() || "Sản phẩm Shopee";
      const price = Math.abs(Number(row.getCell(14).value) || 0);

      const items = skuListMap.get(orderId) || [];
      items.push({ orderId, sku, productName, price });
      skuListMap.set(orderId, items);
    } else if (type === "Order") {
      const rawRefundId = row.getCell(5).value;
      const refundId = rawRefundId && String(rawRefundId).trim() !== "-" ? String(rawRefundId).trim() : null;
      const netPayout = Number(row.getCell(13).value) || 0;
      const productPrice = Math.abs(Number(row.getCell(14).value) || 0);
      const refundAmount = Math.abs(Number(row.getCell(15).value) || 0);
      const sellerDiscount = Math.abs(Number(row.getCell(23).value) || 0);
      const fixedFee = Math.abs(Number(row.getCell(27).value) || 0);
      const serviceFee = Math.abs(Number(row.getCell(28).value) || 0);
      const txFee = Math.abs(Number(row.getCell(29).value) || 0);
      const affiliate = Math.abs(Number(row.getCell(30).value) || 0);
      const piShip = Math.abs(Number(row.getCell(31).value) || 0);
      const vat = Math.abs(Number(row.getCell(33).value) || 0);
      const tncn = Math.abs(Number(row.getCell(34).value) || 0);
      const buyerName = String(row.getCell(38).value || "").trim();
      const buyerPaid = Math.abs(Number(row.getCell(39).value) || 0);
      const sellerShipping = Math.abs(Number(row.getCell(44).value) || 0);
      const carrier = String(row.getCell(46).value || row.getCell(45).value || "SPX Express").trim();

      const feeDetailsExt = serviceFeeMap.get(orderId) || { infraFee: 3000, voucherXtra: 0 };

      // Parse orderDate
      const rawOrderDate = row.getCell(8).value;
      let orderDate = new Date();
      if (rawOrderDate) {
        const d = new Date(String(rawOrderDate));
        if (!isNaN(d.getTime())) orderDate = d;
      }

      orderMap.set(orderId, {
        orderId,
        taxId: String(row.getCell(4).value || "").trim(),
        refundId,
        orderDate,
        paidDate: new Date(),
        paymentMethod: String(row.getCell(10).value || "").trim(),
        netPayout,
        productPrice,
        refundAmount,
        sellerDiscount,
        fixedFee,
        serviceFee,
        txFee,
        affiliate,
        piShip,
        vat,
        tncn,
        buyerName,
        buyerPaid,
        sellerShipping,
        carrier,
        infraFee: feeDetailsExt.infraFee,
        voucherXtra: feeDetailsExt.voucherXtra,
      });
    }
  }

  const allOrderIds = Array.from(orderMap.keys());
  if (allOrderIds.length === 0) {
    return {
      isSettlement: true,
      importedCount: 0,
      updatedCount: 0,
      returnedCount: 0,
      unchangedCount: 0,
      totalOrders: 0,
      totalGMV: 0,
      totalPayout: 0,
      statusTransitions: [],
      message: "Không tìm thấy dữ liệu đơn hàng trong sheet Doanh thu",
    };
  }

  // 4. Tìm các đơn hàng đã có trong DB
  // Chia nhỏ batch 500 để query
  const batchSize = 500;
  const existingOrdersList: any[] = [];
  for (let i = 0; i < allOrderIds.length; i += batchSize) {
    const chunk = allOrderIds.slice(i, i + batchSize);
    const found = await prisma.order.findMany({
      where: {
        companyId,
        OR: [{ externalOrderId: { in: chunk } }, { code: { in: chunk } }],
      },
      include: {
        items: true,
      },
    });
    existingOrdersList.push(...found);
  }

  const existingOrderMap = new Map<string, any>();
  existingOrdersList.forEach((o) => {
    if (o.externalOrderId) existingOrderMap.set(o.externalOrderId, o);
    if (o.code) existingOrderMap.set(o.code, o);
  });

  // Lấy danh sách sản phẩm để map SKU nếu cần tạo mới
  const allSkus = Array.from(
    new Set(
      Array.from(skuListMap.values())
        .flat()
        .map((s) => s.sku)
        .filter(Boolean)
    )
  );

  const matchedProducts = await prisma.product.findMany({
    where: {
      companyId,
      sku: { in: allSkus },
    },
    select: { id: true, sku: true, name: true, costPrice: true },
  });
  const productSkuMap = new Map(matchedProducts.map((p) => [p.sku, p]));

  let importedCount = 0;
  let updatedCount = 0;
  let returnedCount = 0;
  let unchangedCount = 0;
  let totalGMV = 0;
  let totalPayout = 0;
  const statusTransitions: SettlementProcessResult["statusTransitions"] = [];

  // 5. Duyệt từng đơn để cập nhật hoặc tạo mới
  for (const orderData of orderMap.values()) {
    const {
      orderId,
      refundId,
      netPayout,
      productPrice,
      refundAmount,
      sellerDiscount,
      fixedFee,
      serviceFee,
      txFee,
      affiliate,
      piShip,
      vat,
      tncn,
      buyerName,
      buyerPaid,
      sellerShipping,
      carrier,
      infraFee,
      voucherXtra,
      orderDate,
    } = orderData;

    totalPayout += netPayout;
    const finalAmount = buyerPaid > 0 ? buyerPaid : Math.max(0, productPrice - sellerDiscount);
    totalGMV += finalAmount;

    const platformFee =
      fixedFee + serviceFee + txFee + affiliate + piShip + infraFee + voucherXtra + sellerShipping;

    // Phân biệt: Nếu Shopee có khấu trừ thuế ở Cột 33 & 34 (> 0) là người bán uỷ quyền Shopee nộp thuế.
    // Nếu cả 2 cột đều là 0 là người bán tự đóng thuế.
    const isTaxDeductedByShopee = vat > 0 || tncn > 0;
    const baseRevenue = Math.max(0, productPrice - sellerDiscount);
    const expectedVat = Math.round(baseRevenue * 0.01);
    const expectedTncn = Math.round(baseRevenue * 0.005);
    const taxAmount = isTaxDeductedByShopee ? vat + tncn : expectedVat + expectedTncn;

    const feeDetails = {
      isActualSettlement: true,
      vatTax: vat,
      personalTax: tncn,
      taxDeductedByPlatform: isTaxDeductedByShopee,
      expectedVat: isTaxDeductedByShopee ? vat : expectedVat,
      expectedTncn: isTaxDeductedByShopee ? tncn : expectedTncn,
      fixedFee,
      serviceFee,
      transactionFee: txFee,
      affiliateFee: affiliate,
      piShipFee: piShip,
      infrastructureFee: infraFee,
      voucherXtra,
      sellerDiscount,
      sellerShipping,
      buyerPaid,
      productPrice,
      refundAmount,
      netPayout,
    };

    // Xác định trạng thái đơn dựa trên dữ liệu Shopee quyết toán:
    // Nếu có hoàn tiền (refundAmount > 0 hoặc có refundId) -> RETURNED & REFUNDED
    // Ngược lại nếu netPayout > 0 -> DELIVERED & PAID
    // Nếu netPayout <= 0 và productPrice == 0 -> CANCELLED
    let targetStatus: OrderStatus = "DELIVERED";
    let targetPaymentStatus: PaymentStatus = "PAID";
    let isReturn = false;

    if (refundAmount > 0 || refundId) {
      targetStatus = "RETURNED";
      targetPaymentStatus = "REFUNDED";
      isReturn = true;
      returnedCount++;
    } else if (netPayout <= 0 && productPrice <= 0) {
      targetStatus = "CANCELLED";
      targetPaymentStatus = "UNPAID";
    }

    const existingOrder = existingOrderMap.get(orderId);

    if (existingOrder) {
      // ĐƠN ĐÃ TỒN TẠI: Đối soát & Cập nhật
      const statusChanged = existingOrder.orderStatus !== targetStatus;

      if (statusChanged) {
        statusTransitions.push({
          orderId,
          oldStatus: existingOrder.orderStatus,
          newStatus: targetStatus,
          reason: isReturn
            ? `Phát sinh trả hàng/hoàn tiền Shopee (${refundId || "Đã hoàn " + refundAmount.toLocaleString() + "đ"})`
            : "Hoàn thành quyết toán tiền về ví",
          returnOrderCode: refundId || undefined,
          refundAmount: refundAmount > 0 ? refundAmount : undefined,
          payoutAmount: netPayout,
        });

        // Nếu đơn chuyển sang RETURNED hoặc CANCELLED và trước đó đã giao/đang giao -> Hoàn tồn kho
        if (
          (targetStatus === "RETURNED" || targetStatus === "CANCELLED") &&
          existingOrder.orderStatus !== "RETURNED" &&
          existingOrder.orderStatus !== "CANCELLED"
        ) {
          for (const item of existingOrder.items) {
            if (item.productId) {
              await prisma.product.update({
                where: { id: item.productId },
                data: { stockQuantity: { increment: item.quantity } },
              }).catch(() => {});
            }
          }
        }
      }

      await prisma.order.update({
        where: { id: existingOrder.id },
        data: {
          payoutAmount: netPayout,
          taxAmount,
          platformFee,
          finalAmount: finalAmount > 0 ? finalAmount : existingOrder.finalAmount,
          totalAmount: productPrice > 0 ? productPrice : existingOrder.totalAmount,
          discountAmount: sellerDiscount > 0 ? sellerDiscount : existingOrder.discountAmount,
          refundAmount: refundAmount > 0 ? refundAmount : existingOrder.refundAmount,
          returnOrderCode: refundId || existingOrder.returnOrderCode,
          carrier: carrier || existingOrder.carrier,
          feeDetails,
          orderStatus: targetStatus,
          paymentStatus: targetPaymentStatus,
        },
      });

      updatedCount++;
    } else {
      // ĐƠN CHƯA CÓ: Tạo mới từ file quyết toán
      const skus = skuListMap.get(orderId) || [];
      const orderItemsData =
        skus.length > 0
          ? skus.map((s) => {
              const prod = productSkuMap.get(s.sku);
              return {
                companyId,
                productId: prod?.id || null,
                sku: s.sku || "SHOPEE-ITEM",
                productName: s.productName,
                unitPrice: s.price || (finalAmount / skus.length),
                costPrice: prod?.costPrice || 0,
                quantity: 1,
                discount: 0,
                totalPrice: s.price || (finalAmount / skus.length),
              };
            })
          : [
              {
                companyId,
                productId: null as string | null,
                sku: "SHOPEE-DEFAULT",
                productName: "Sản phẩm Shopee",
                unitPrice: finalAmount,
                costPrice: 0,
                quantity: 1,
                discount: sellerDiscount,
                totalPrice: finalAmount,
              },
            ];

      await prisma.order.create({
        data: {
          companyId,
          code: orderId,
          externalOrderId: orderId,
          channel: "SHOPEE",
          orderDate,
          totalAmount: productPrice > 0 ? productPrice : finalAmount,
          discountAmount: sellerDiscount,
          shippingFee: 0,
          finalAmount,
          payoutAmount: netPayout,
          taxAmount,
          platformFee,
          refundAmount,
          returnOrderCode: refundId,
          carrier,
          feeDetails,
          customerName: buyerName || "Khách hàng Shopee",
          paymentStatus: targetPaymentStatus,
          paymentMethod: "E_WALLET",
          orderStatus: targetStatus,
          items: {
            create: orderItemsData,
          },
        },
      });

      // Nếu đơn là DELIVERED, trừ tồn kho
      if (targetStatus === "DELIVERED") {
        for (const item of orderItemsData) {
          if (item.productId) {
            await prisma.product.update({
              where: { id: item.productId },
              data: { stockQuantity: { decrement: item.quantity } },
            }).catch(() => {});
          }
        }
      }

      importedCount++;
    }
  }

  const message = `Đối soát thành công ${allOrderIds.length} đơn hàng Shopee: ${updatedCount} đơn cập nhật doanh thu thực tế, ${importedCount} đơn tạo mới, ${returnedCount} đơn trả hàng/hoàn tiền. Tổng tiền về: ${totalPayout.toLocaleString()} ₫.`;

  return {
    isSettlement: true,
    importedCount,
    updatedCount,
    returnedCount,
    unchangedCount,
    totalOrders: allOrderIds.length,
    totalGMV,
    totalPayout,
    statusTransitions,
    message,
  };
}
