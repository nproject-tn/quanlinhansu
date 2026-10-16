import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    // Lấy 2 SKU thực tế nếu có để đưa vào làm ví dụ cho người dùng
    const sampleProducts = await prisma.product.findMany({
      where: { companyId, isArchived: false },
      take: 2,
      select: { sku: true, name: true, sellingPrice: true, colorName: true, sizeName: true },
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ApexFlow ERP";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Order_shipping_template", {
      views: [{ showGridLines: true }],
    });

    // Cấu hình cột bám chuẩn theo file xuất đơn hàng thực tế của Shopee
    sheet.columns = [
      { header: "Mã đơn hàng", key: "orderId", width: 22 },
      { header: "Mã Kiện Hàng", key: "packageId", width: 22 },
      { header: "Ngày đặt hàng", key: "orderDate", width: 18 },
      { header: "Trạng Thái Đơn Hàng", key: "orderStatus", width: 20 },
      { header: "Mã vận đơn", key: "trackingCode", width: 22 },
      { header: "Đơn Vị Vận Chuyển", key: "carrier", width: 20 },
      { header: "SKU sản phẩm", key: "productSku", width: 18 },
      { header: "Tên sản phẩm", key: "productName", width: 35 },
      { header: "SKU phân loại hàng", key: "sku", width: 20 },
      { header: "Tên phân loại hàng", key: "variantName", width: 22 },
      { header: "Giá gốc", key: "basePrice", width: 16 },
      { header: "Giá ưu đãi", key: "unitPrice", width: 16 },
      { header: "Số lượng", key: "quantity", width: 12 },
      { header: "Tổng giá trị đơn hàng (VND)", key: "totalAmount", width: 25 },
      { header: "Mã giảm giá của Shop", key: "shopDiscount", width: 20 },
      { header: "Mã giảm giá của Shopee", key: "shopeeDiscount", width: 22 },
      { header: "Phí vận chuyển mà người mua trả", key: "shippingFee", width: 26 },
      { header: "Tổng số tiền người mua thanh toán", key: "finalAmount", width: 28 },
      { header: "Phương thức thanh toán", key: "paymentMethod", width: 22 },
      { header: "Người Mua", key: "buyerUsername", width: 18 },
      { header: "Tên Người nhận", key: "customerName", width: 22 },
      { header: "Số điện thoại", key: "customerPhone", width: 16 },
      { header: "Tỉnh/Thành phố", key: "city", width: 22 },
      { header: "TP / Quận / Huyện", key: "district", width: 22 },
      { header: "Địa chỉ nhận hàng", key: "customerAddress", width: 40 },
      { header: "Ghi chú", key: "note", width: 25 },
    ];

    // Style cho Header
    const headerRow = sheet.getRow(1);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E293B" }, // Slate 800
      };
      cell.font = {
        name: "Arial",
        size: 11,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin", color: { argb: "FF334155" } },
        left: { style: "thin", color: { argb: "FF334155" } },
        bottom: { style: "thin", color: { argb: "FF334155" } },
        right: { style: "thin", color: { argb: "FF334155" } },
      };
    });

    // Dữ liệu mẫu (mô phỏng chính xác cấu trúc xuất của Shopee)
    const sampleSku1 = sampleProducts[0]?.sku || "VX010605";
    const sampleName1 = sampleProducts[0]?.name || "Áo Polo Nam Classic";
    const sampleVariant1 = sampleProducts[0]?.colorName || sampleProducts[0]?.sizeName
      ? `${sampleProducts[0]?.colorName || "Đen"},${sampleProducts[0]?.sizeName || "L"}`
      : "Đen,L";
    const samplePrice1 = sampleProducts[0]?.sellingPrice || 350000;

    const sampleSku2 = sampleProducts[1]?.sku || "VX010604";
    const sampleName2 = sampleProducts[1]?.name || "Áo Thun Cổ Tròn";
    const sampleVariant2 = sampleProducts[1]?.colorName || sampleProducts[1]?.sizeName
      ? `${sampleProducts[1]?.colorName || "Trắng"},${sampleProducts[1]?.sizeName || "M"}`
      : "Trắng,M";
    const samplePrice2 = sampleProducts[1]?.sellingPrice || 220000;

    const sampleRows = [
      {
        orderId: "2609166X4NAFQ0",
        packageId: "6051547977076224358",
        orderDate: "2026-09-16 13:15",
        orderStatus: "Đã giao",
        trackingCode: "SPXVN069820580459",
        carrier: "Nhanh-SPX Express",
        productSku: sampleSku1.slice(0, 4),
        productName: sampleName1,
        sku: sampleSku1,
        variantName: sampleVariant1,
        basePrice: samplePrice1,
        unitPrice: samplePrice1,
        quantity: 1,
        totalAmount: samplePrice1,
        shopDiscount: 0,
        shopeeDiscount: 0,
        shippingFee: 0,
        finalAmount: samplePrice1,
        paymentMethod: "Ví ShopeePay",
        buyerUsername: "quyaithule",
        customerName: "Nguyễn Văn Hùng",
        customerPhone: "0912345678",
        city: "Thành phố Hồ Chí Minh",
        district: "Phường Long Trường",
        customerAddress: "Số 12 Mega Ruby Khang Điền, Phường Long Trường, Thành phố Hồ Chí Minh",
        note: "",
      },
      {
        orderId: "2609167GM7RDTN", // Đơn hàng nhiều sản phẩm (Mặt hàng 1)
        packageId: "6052826610605056358",
        orderDate: "2026-09-16 18:46",
        orderStatus: "Đang giao",
        trackingCode: "SPXVN069338755379",
        carrier: "Nhanh-SPX Express",
        productSku: sampleSku1.slice(0, 4),
        productName: sampleName1,
        sku: sampleSku1,
        variantName: sampleVariant1,
        basePrice: samplePrice1,
        unitPrice: samplePrice1,
        quantity: 1,
        totalAmount: samplePrice1 + samplePrice2,
        shopDiscount: 15000,
        shopeeDiscount: 20000,
        shippingFee: 16500,
        finalAmount: samplePrice1 + samplePrice2 - 35000 + 16500,
        paymentMethod: "TK Ngân hàng liên kết ShopeePay",
        buyerUsername: "thutrang2026",
        customerName: "Trần Thu Trang",
        customerPhone: "0987654321",
        city: "Hà Nội",
        district: "Quận Cầu Giấy",
        customerAddress: "Tầng 5, Tòa nhà Detech, 8 Tôn Thất Thuyết, Cầu Giấy, Hà Nội",
        note: "Giao trong giờ hành chính",
      },
      {
        orderId: "2609167GM7RDTN", // Đơn hàng nhiều sản phẩm (Mặt hàng 2)
        packageId: "6052826610605056358",
        orderDate: "2026-09-16 18:46",
        orderStatus: "Đang giao",
        trackingCode: "SPXVN069338755379",
        carrier: "Nhanh-SPX Express",
        productSku: sampleSku2.slice(0, 4),
        productName: sampleName2,
        sku: sampleSku2,
        variantName: sampleVariant2,
        basePrice: samplePrice2,
        unitPrice: samplePrice2,
        quantity: 1,
        totalAmount: samplePrice1 + samplePrice2,
        shopDiscount: 15000,
        shopeeDiscount: 20000,
        shippingFee: 16500,
        finalAmount: samplePrice1 + samplePrice2 - 35000 + 16500,
        paymentMethod: "TK Ngân hàng liên kết ShopeePay",
        buyerUsername: "thutrang2026",
        customerName: "Trần Thu Trang",
        customerPhone: "0987654321",
        city: "Hà Nội",
        district: "Quận Cầu Giấy",
        customerAddress: "Tầng 5, Tòa nhà Detech, 8 Tôn Thất Thuyết, Cầu Giấy, Hà Nội",
        note: "Món thứ 2 trong cùng đơn hàng",
      },
      {
        orderId: "2609179AB8CDE1",
        packageId: "6053891029384910293",
        orderDate: "2026-09-17 09:30",
        orderStatus: "Chờ lấy hàng",
        trackingCode: "SPXVN061122334455",
        carrier: "Nhanh-SPX Express",
        productSku: sampleSku2.slice(0, 4),
        productName: sampleName2,
        sku: sampleSku2,
        variantName: sampleVariant2,
        basePrice: samplePrice2,
        unitPrice: samplePrice2,
        quantity: 2,
        totalAmount: samplePrice2 * 2,
        shopDiscount: 0,
        shopeeDiscount: 0,
        shippingFee: 0,
        finalAmount: samplePrice2 * 2,
        paymentMethod: "Thanh toán khi nhận hàng (COD)",
        buyerUsername: "minhhoang99",
        customerName: "Lê Minh Hoàng",
        customerPhone: "0909123456",
        city: "Đà Nẵng",
        district: "Quận Hải Châu",
        customerAddress: "123 Bạch Đằng, Hải Châu, Đà Nẵng",
        note: "",
      },
    ];

    sampleRows.forEach((rowData) => {
      const row = sheet.addRow(rowData);
      row.height = 22;
      row.eachCell((cell) => {
        cell.font = { name: "Arial", size: 10 };
        cell.alignment = { vertical: "middle", horizontal: "left" };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="ApexFlow_Mau_Don_Hang_Shopee_Chuan.xlsx"`,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    });
  } catch (err: any) {
    console.error("GET /api/orders/export-template error:", err);
    return NextResponse.json({ error: "Lỗi tạo file mẫu Excel: " + err.message }, { status: 500 });
  }
}
