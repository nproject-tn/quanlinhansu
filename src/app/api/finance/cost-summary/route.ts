import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import type { OrderChannel } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

// GET /api/finance/cost-summary - Chi tiết và tổng hợp cơ cấu chi phí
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
    const costType = url.searchParams.get("costType"); // "ALL" | "COGS" | "PLATFORM_FEE" | "DISCOUNT"
    const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10));
    const limit = Math.max(10, Math.min(100, parseInt(url.searchParams.get("limit") || "50", 10)));

    const where: any = {
      companyId,
      orderStatus: { not: "CANCELLED" },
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
      include: {
        items: {
          select: {
            id: true,
            productName: true,
            sku: true,
            quantity: true,
            unitPrice: true,
            costPrice: true,
            totalPrice: true,
          },
        },
        store: { select: { id: true, name: true } },
      },
      orderBy: { orderDate: "desc" },
    });

    let totalGMV = 0;
    let totalCOGS = 0;
    let totalPlatformFee = 0;
    let fixedFeeTotal = 0;
    let paymentFeeTotal = 0;
    let infraFeeTotal = 0;
    let totalDiscounts = 0;
    let totalShipping = 0;

    const channelCostMap: Record<
      string,
      {
        channel: string;
        orderCount: number;
        cogs: number;
        platformFee: number;
        discounts: number;
        totalCost: number;
        revenue: number;
      }
    > = {};

    const mappedOrders: any[] = [];

    for (const order of allOrders) {
      const gmv = order.finalAmount;
      totalGMV += gmv;

      // Tính COGS (giá vốn)
      let orderCOGS = 0;
      for (const item of order.items) {
        orderCOGS += (item.costPrice || 0) * item.quantity;
      }
      totalCOGS += orderCOGS;

      // Phí sàn & chi tiết
      const details = (order.feeDetails as any) || {};
      const platformFee = order.platformFee || 0;
      totalPlatformFee += platformFee;

      const fixedFee = Number(details.fixedFee || 0);
      const transactionFee = Number(details.transactionFee || 0);
      const infraFee = Number(details.infraFee || 0);

      fixedFeeTotal += fixedFee;
      paymentFeeTotal += transactionFee;
      infraFeeTotal += infraFee;

      const discount = order.discountAmount || 0;
      totalDiscounts += discount;

      const shipping = order.shippingFee || 0;
      totalShipping += shipping;

      const orderTotalCost = orderCOGS + platformFee + discount;

      // Channel grouping
      const ch = order.channel;
      if (!channelCostMap[ch]) {
        channelCostMap[ch] = {
          channel: ch,
          orderCount: 0,
          cogs: 0,
          platformFee: 0,
          discounts: 0,
          totalCost: 0,
          revenue: 0,
        };
      }
      channelCostMap[ch].orderCount += 1;
      channelCostMap[ch].cogs += orderCOGS;
      channelCostMap[ch].platformFee += platformFee;
      channelCostMap[ch].discounts += discount;
      channelCostMap[ch].totalCost += orderTotalCost;
      channelCostMap[ch].revenue += gmv;

      // Filter by costType if specified
      if (costType === "COGS" && orderCOGS === 0) continue;
      if (costType === "PLATFORM_FEE" && platformFee === 0) continue;
      if (costType === "DISCOUNT" && discount === 0) continue;

      mappedOrders.push({
        id: order.id,
        code: order.code,
        externalOrderId: order.externalOrderId,
        channel: order.channel,
        orderDate: order.orderDate,
        storeName: order.store?.name || "Kênh Online",
        finalAmount: order.finalAmount,
        totalAmount: order.totalAmount,
        discountAmount: discount,
        shippingFee: shipping,
        orderCOGS,
        platformFee,
        fixedFee,
        transactionFee,
        infraFee,
        orderTotalCost,
        costRatio: gmv > 0 ? Math.min(100, Math.round((orderTotalCost / gmv) * 100)) : 0,
        profit: gmv - orderTotalCost,
      });
    }

    const totalExpense = totalCOGS + totalPlatformFee + totalDiscounts;
    const overallCostRatio = totalGMV > 0 ? Math.round((totalExpense / totalGMV) * 100) : 0;

    // Phân trang
    const totalCount = mappedOrders.length;
    const totalPages = Math.ceil(totalCount / limit);
    const paginatedOrders = mappedOrders.slice((page - 1) * limit, page * limit);

    const channelBreakdown = Object.values(channelCostMap)
      .map((item) => ({
        ...item,
        percentageOfCost: totalExpense > 0 ? Math.round((item.totalCost / totalExpense) * 100) : 0,
      }))
      .sort((a, b) => b.totalCost - a.totalCost);

    return NextResponse.json({
      summary: {
        totalGMV,
        totalExpense,
        totalCOGS,
        totalPlatformFee,
        fixedFeeTotal,
        paymentFeeTotal,
        infraFeeTotal,
        totalDiscounts,
        totalShipping,
        overallCostRatio,
        totalOrdersCount: allOrders.length,
      },
      channelBreakdown,
      orders: paginatedOrders,
      pagination: {
        total: totalCount,
        page,
        limit,
        totalPages,
      },
    });
  } catch (err: any) {
    console.error("GET /api/finance/cost-summary error:", err);
    return NextResponse.json(
      { error: "Lỗi tải báo cáo chi phí: " + err.message },
      { status: 500 }
    );
  }
}
