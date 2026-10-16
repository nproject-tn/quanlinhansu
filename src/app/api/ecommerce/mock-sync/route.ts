import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { createOrder, type CreateOrderItemInput } from "@/lib/order-service";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

const MOCK_CUSTOMERS = [
  { name: "Nguyễn Văn Hùng", phone: "0912345678", address: "Số 12 ngõ 45 Cầu Giấy, Hà Nội" },
  { name: "Trần Thị Mai", phone: "0987654321", address: "45/2 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh" },
  { name: "Lê Hoàng Long", phone: "0905123456", address: "102 Lê Duẩn, Hải Châu, Đà Nẵng" },
  { name: "Phạm Thúy Hằng", phone: "0934567890", address: "28 Trần Phú, TP. Nha Trang, Khánh Hòa" },
  { name: "Vũ Minh Quân", phone: "0978901234", address: "78 Nguyễn Trãi, Ninh Kiều, Cần Thơ" },
];

export async function POST(request: Request) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json().catch(() => ({}));
    const platform = (body.platform || "SHOPEE") as "SHOPEE" | "TIKTOK_SHOP" | "LAZADA";
    const shopId = body.shopId;

    // 1. Tìm hoặc kiểm tra kết nối sàn tương ứng
    let connection = null;
    if (shopId) {
      connection = await prisma.ecommerceConnection.findFirst({
        where: { companyId, platform, shopId },
      });
    } else {
      connection = await prisma.ecommerceConnection.findFirst({
        where: { companyId, platform, isActive: true },
      });
    }

    // 2. Lấy danh sách sản phẩm thực tế đang có trong kho của công ty
    const availableProducts = await prisma.product.findMany({
      where: {
        companyId,
        isArchived: false,
      },
      take: 20,
      orderBy: { stockQuantity: "desc" },
    });

    if (availableProducts.length === 0) {
      return NextResponse.json(
        {
          error: "Chưa có sản phẩm nào trong kho. Vui lòng tạo ít nhất 1 sản phẩm tại Tab Hàng Hóa trước khi kéo đơn mô phỏng.",
        },
        { status: 400 }
      );
    }

    // 3. Chọn ngẫu nhiên 1 - 3 sản phẩm từ kho
    const itemCount = Math.min(availableProducts.length, Math.floor(Math.random() * 2) + 1); // 1 hoặc 2 món
    const shuffled = [...availableProducts].sort(() => 0.5 - Math.random());
    const selectedProducts = shuffled.slice(0, itemCount);

    const orderItems: CreateOrderItemInput[] = selectedProducts.map((prod) => {
      const qty = Math.max(1, Math.min(2, prod.stockQuantity > 0 ? 1 : 1));
      return {
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name + (prod.colorName ? ` - ${prod.colorName}` : "") + (prod.sizeName ? ` (${prod.sizeName})` : ""),
        unitPrice: prod.sellingPrice || 150000,
        costPrice: prod.costPrice || 80000,
        quantity: qty,
        discount: 0,
      };
    });

    // 4. Sinh mã đơn sàn & mã vận đơn chuẩn
    const randSuffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    const datePrefix = new Date().toISOString().slice(2, 10).replace(/-/g, ""); // e.g. 260915
    let externalOrderId = "";
    let externalTrackingCode = "";

    if (platform === "SHOPEE") {
      externalOrderId = `${datePrefix}SHP${randSuffix}`;
      externalTrackingCode = `SPX-VN${Math.floor(10000000 + Math.random() * 90000000)}`;
    } else if (platform === "TIKTOK_SHOP") {
      externalOrderId = `TT-${Math.floor(1000000000 + Math.random() * 9000000000)}`;
      externalTrackingCode = `TTS-JNT${Math.floor(10000000 + Math.random() * 90000000)}`;
    } else {
      externalOrderId = `LZD-${Math.floor(1000000000 + Math.random() * 9000000000)}`;
      externalTrackingCode = `LEX-VN${Math.floor(10000000 + Math.random() * 90000000)}`;
    }

    const randomCustomer = MOCK_CUSTOMERS[Math.floor(Math.random() * MOCK_CUSTOMERS.length)];
    const shippingFee = platform === "SHOPEE" ? 22000 : platform === "TIKTOK_SHOP" ? 28000 : 25000;
    const discountAmount = Math.random() > 0.5 ? 15000 : 0;

    // 5. Gọi createOrder - tự động tạo đơn và trừ tồn kho các SKU trong giao dịch an toàn
    const created = await createOrder({
      companyId,
      channel: platform,
      orderStatus: "PROCESSING",
      paymentStatus: "PAID",
      paymentMethod: platform === "TIKTOK_SHOP" ? "E_WALLET" : "COD",
      customerName: randomCustomer.name,
      customerPhone: randomCustomer.phone,
      customerAddress: randomCustomer.address,
      externalOrderId,
      externalTrackingCode,
      shippingFee,
      discountAmount,
      note: `Đơn hàng tự động đồng bộ qua API mô phỏng sàn ${platform}${connection ? ` (Shop: ${connection.shopName})` : ""}`,
      items: orderItems,
    });

    // 6. Cập nhật thời điểm đồng bộ gần nhất của kết nối sàn (nếu có)
    if (connection) {
      await prisma.ecommerceConnection.update({
        where: { id: connection.id },
        data: { lastSyncedAt: new Date() },
      });
    }

    // 7. Ghi nhận Activity Log
    if (user) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name || "Hệ thống",
        userEmail: user.email || "",
        userRole: user.role || "ADMIN",
        action: "CREATE",
        module: "revenue",
        targetType: "Order",
        targetId: created.id,
        targetName: created.code,
        description: `Kéo đơn hàng mô phỏng từ sàn ${platform} (Mã sàn: ${externalOrderId}, trừ kho ${orderItems.length} sản phẩm)`,
      });
    }

    return NextResponse.json({
      success: true,
      order: created,
      message: `Đã mô phỏng kéo thành công đơn hàng ${created.code} (${externalOrderId}) từ sàn ${platform}! Số lượng tồn kho đã được tự động trừ tương ứng.`,
    });
  } catch (err: any) {
    console.error("POST /api/ecommerce/mock-sync error:", err);
    return NextResponse.json({ error: "Lỗi kéo đơn hàng mô phỏng: " + err.message }, { status: 500 });
  }
}
