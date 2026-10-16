import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import type { OrderChannel } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

// GET /api/finance/tax-summary - Báo cáo & Bảng kê khai thuế chi tiết
export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const url = new URL(request.url);
    const channel = url.searchParams.get("channel");
    const fromDate = url.searchParams.get("fromDate");
    const toDate = url.searchParams.get("toDate");
    const taxPaymentType = url.searchParams.get("taxPaymentType"); // "ALL" | "PLATFORM_DEDUCTED" | "SELF_PAYABLE"
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.max(10, Math.min(100, parseInt(url.searchParams.get("limit") || "50", 10)));

    const where: any = {
      companyId,
      orderStatus: { not: "CANCELLED" }, // Bỏ qua đơn đã huỷ
    };

    if (channel && channel !== "ALL") {
      where.channel = channel as OrderChannel;
    }

    if (fromDate || toDate) {
      where.orderDate = {};
      if (fromDate) {
        const start = new Date(fromDate);
        start.setHours(0, 0, 0, 0);
        where.orderDate.gte = start;
      }
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        where.orderDate.lte = end;
      }
    }

    const allOrders = await prisma.order.findMany({
      where,
      select: {
        id: true,
        code: true,
        externalOrderId: true,
        channel: true,
        orderDate: true,
        customerName: true,
        customerPhone: true,
        totalAmount: true,
        discountAmount: true,
        shippingFee: true,
        finalAmount: true,
        taxAmount: true,
        platformFee: true,
        payoutAmount: true,
        feeDetails: true,
        orderStatus: true,
      },
      orderBy: { orderDate: "desc" },
    });

    let taxableRevenue = 0;
    let totalTaxAmount = 0;
    let totalVat = 0;
    let totalPersonalTax = 0;
    let taxDeductedByPlatform = 0;
    let taxSelfPayable = 0;

    const mappedOrders: any[] = [];

    for (const order of allOrders) {
      const details = (order.feeDetails as any) || {};
      const isEcommerce =
        order.channel === "SHOPEE" || order.channel === "TIKTOK_SHOP" || order.channel === "LAZADA";

      // Cơ sở tính thuế
      const baseRev = isEcommerce
        ? Math.max(0, order.totalAmount - order.discountAmount)
        : order.finalAmount;

      // Xác định số thuế GTGT và TNCN
      let vat = details.vatTax !== undefined ? Number(details.vatTax) : Math.round(baseRev * 0.01);
      let tncn = details.personalTax !== undefined ? Number(details.personalTax) : Math.round(baseRev * 0.005);
      
      // Nếu thuế chưa được tính hoặc = 0 nhưng có doanh thu
      if (vat === 0 && tncn === 0 && baseRev > 0) {
        vat = Math.round(baseRev * 0.01);
        tncn = Math.round(baseRev * 0.005);
      }

      const totalTax = vat + tncn;

      // Xác định hình thức nộp thuế:
      // - Với Shopee/sàn: kiểm tra details.taxDeductedByPlatform
      // - Với POS/Web/MXH: luôn là false (doanh nghiệp tự nộp)
      const isDeductedByPlatform = Boolean(isEcommerce && details.taxDeductedByPlatform);

      taxableRevenue += baseRev;
      totalTaxAmount += totalTax;
      totalVat += vat;
      totalPersonalTax += tncn;

      if (isDeductedByPlatform) {
        taxDeductedByPlatform += totalTax;
      } else {
        taxSelfPayable += totalTax;
      }

      mappedOrders.push({
        id: order.id,
        code: order.code,
        externalOrderId: order.externalOrderId,
        channel: order.channel,
        orderDate: order.orderDate,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        totalAmount: order.totalAmount,
        discountAmount: order.discountAmount,
        shippingFee: order.shippingFee,
        finalAmount: order.finalAmount,
        taxableRevenue: baseRev,
        vatTax: vat,
        personalTax: tncn,
        totalTax,
        taxDeductedByPlatform: isDeductedByPlatform,
        payoutAmount: order.payoutAmount,
        orderStatus: order.orderStatus,
      });
    }

    // Filter theo taxPaymentType nếu có yêu cầu
    let filteredOrders = mappedOrders;
    if (taxPaymentType === "PLATFORM_DEDUCTED") {
      filteredOrders = mappedOrders.filter((o) => o.taxDeductedByPlatform);
    } else if (taxPaymentType === "SELF_PAYABLE") {
      filteredOrders = mappedOrders.filter((o) => !o.taxDeductedByPlatform);
    }

    const totalCount = filteredOrders.length;
    const paginatedOrders = filteredOrders.slice((page - 1) * limit, page * limit);

    return NextResponse.json({
      summary: {
        taxableRevenue,
        totalTaxAmount,
        totalVat,
        totalPersonalTax,
        taxDeductedByPlatform,
        taxSelfPayable,
        totalOrdersCount: allOrders.length,
      },
      orders: paginatedOrders,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
      },
    });
  } catch (err: any) {
    console.error("Lỗi lấy báo cáo thuế:", err);
    return NextResponse.json({ error: err.message || "Lỗi lấy dữ liệu thuế" }, { status: 500 });
  }
}
