import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { getCompanyFeeConfigs } from "@/lib/financial-service";
import {
  calculateSellingPrice,
  compareMultiChannelPrices,
  calculateWeightedAverageCost,
  type CostType,
  type PricingStrategy,
  type CostBreakdown,
  type BatchCostAnalytics,
  type BatchItemSummary,
} from "@/lib/pricing-engine";
import type { OrderChannel } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const {
      costType = "PURCHASED",
      breakdown = {},
      customBaseCost,
      targetProfitRate = 0.25,
      pricingStrategy = "MARGIN",
      channel = "POS_STORE",
      subType = "STANDARD",
      operatingCostRate = 0.05,
      operatingFixedCost = 0,
      roundingRule = "ROUND_1000",
      productId,
      sku,
    } = body;

    // 1. Lấy cấu hình phí sàn của doanh nghiệp
    const feeConfigs = await getCompanyFeeConfigs(companyId);
    const selectedFeeConfig = feeConfigs.find((c) => c.channel === channel && c.subType === subType);

    // 2. Tra cứu dữ liệu lịch sử các lô hàng nếu có productId hoặc sku
    let batchAnalytics: BatchCostAnalytics | null = null;
    if (productId || sku) {
      const whereCondition: any = { companyId };
      if (productId) {
        whereCondition.OR = [{ productId }, { items: { some: { productId } } }];
      } else if (sku) {
        whereCondition.OR = [{ sku }, { items: { some: { sku } } }];
      }

      const orders = await prisma.factoryOrder.findMany({
        where: whereCondition,
        include: { items: true },
        orderBy: { orderDate: "desc" },
      });

      const batchSummaries: BatchItemSummary[] = [];

      for (const o of orders) {
        // Nếu có items, tìm item khớp nhất hoặc lấy bình quân các items
        const matchingItems = o.items.filter((it) => {
          if (productId && it.productId === productId) return true;
          if (sku && it.sku === sku) return true;
          return false;
        });

        if (matchingItems.length > 0) {
          for (const it of matchingItems) {
            const qty = it.qcPassedQuantity > 0 ? it.qcPassedQuantity : it.orderQuantity;
            const unitCost = it.unitCost || o.unitCost || 0;
            if (qty > 0) {
              batchSummaries.push({
                batchCode: o.batchCode,
                orderCode: o.code,
                orderDate: o.orderDate,
                quantity: qty,
                unitCost,
                totalCost: it.totalCost || qty * unitCost,
              });
            }
          }
        } else {
          // Lấy ở cấp đơn FactoryOrder
          const qty = o.qcPassedQuantity > 0 ? o.qcPassedQuantity : o.orderQuantity;
          const unitCost = o.unitCost || 0;
          if (qty > 0) {
            batchSummaries.push({
              batchCode: o.batchCode,
              orderCode: o.code,
              orderDate: o.orderDate,
              quantity: qty,
              unitCost,
              totalCost: o.totalCost || qty * unitCost,
            });
          }
        }
      }

      if (batchSummaries.length > 0) {
        const totalQty = batchSummaries.reduce((sum, b) => sum + b.quantity, 0);
        const totalCost = batchSummaries.reduce((sum, b) => sum + b.totalCost, 0);
        const weightedAverageCost = calculateWeightedAverageCost(batchSummaries);
        const costsWithValues = batchSummaries.filter((b) => b.unitCost > 0).map((b) => b.unitCost);
        const latestCost = batchSummaries[0]?.unitCost || 0;
        const minCost = costsWithValues.length > 0 ? Math.min(...costsWithValues) : 0;
        const maxCost = costsWithValues.length > 0 ? Math.max(...costsWithValues) : 0;

        batchAnalytics = {
          batches: batchSummaries,
          totalQuantity: totalQty,
          totalCost,
          weightedAverageCost,
          latestCost,
          minCost,
          maxCost,
        };
      }
    }

    // 3. Tính toán giá bán cho kênh được chọn
    const result = calculateSellingPrice({
      costType: costType as CostType,
      breakdown: breakdown as CostBreakdown,
      customBaseCost: customBaseCost !== undefined ? Number(customBaseCost) : undefined,
      targetProfitRate: Number(targetProfitRate),
      pricingStrategy: pricingStrategy as PricingStrategy,
      channel: channel as OrderChannel,
      subType: subType as "STANDARD" | "MALL",
      feeConfig: selectedFeeConfig,
      operatingCostRate: Number(operatingCostRate),
      operatingFixedCost: Number(operatingFixedCost),
      roundingRule,
    });

    // 4. Tính toán ma trận so sánh các kênh
    const comparison = compareMultiChannelPrices(
      result.baseCost,
      Number(targetProfitRate),
      feeConfigs,
      Number(operatingCostRate),
      roundingRule
    );

    return NextResponse.json({
      result,
      comparison,
      batchAnalytics,
    });
  } catch (err: any) {
    console.error("POST /api/products/calculate-price error:", err);
    return NextResponse.json(
      { error: "Lỗi tính toán giá bán: " + (err.message || String(err)) },
      { status: 500 }
    );
  }
}
