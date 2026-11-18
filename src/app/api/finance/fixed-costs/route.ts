import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { getCompanyFeeConfigs } from "@/lib/financial-service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const config = await prisma.fixedCostConfig.findUnique({
      where: { companyId },
    });

    const rentCost = config?.rentCost || 0;
    const payrollCost = config?.payrollCost || 0;
    const utilitiesCost = config?.utilitiesCost || 0;
    const warehouseCost = config?.warehouseCost || 0;
    const otherCost = config?.otherCost || 0;
    const estimatedMonthlySales = config?.estimatedMonthlySales && config.estimatedMonthlySales > 0 ? config.estimatedMonthlySales : 1000;

    const totalMonthlyFixedCost = rentCost + payrollCost + utilitiesCost + warehouseCost + otherCost;
    const unitFixedCost = Math.round(totalMonthlyFixedCost / estimatedMonthlySales);

    return NextResponse.json({
      config: config || {
        companyId,
        rentCost: 0,
        payrollCost: 0,
        utilitiesCost: 0,
        warehouseCost: 0,
        otherCost: 0,
        estimatedMonthlySales: 1000,
        notes: "",
      },
      totalMonthlyFixedCost,
      unitFixedCost,
    });
  } catch (err: any) {
    console.error("GET /api/finance/fixed-costs error:", err);
    return NextResponse.json({ error: "Lỗi lấy cấu hình chi phí cố định: " + err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const rentCost = Math.max(0, Number(body.rentCost) || 0);
    const payrollCost = Math.max(0, Number(body.payrollCost) || 0);
    const utilitiesCost = Math.max(0, Number(body.utilitiesCost) || 0);
    const warehouseCost = Math.max(0, Number(body.warehouseCost) || 0);
    const otherCost = Math.max(0, Number(body.otherCost) || 0);
    const estimatedMonthlySales = Math.max(1, Number(body.estimatedMonthlySales) || 1000);
    const notes = typeof body.notes === "string" ? body.notes : null;

    const saved = await prisma.fixedCostConfig.upsert({
      where: { companyId },
      create: {
        companyId,
        rentCost,
        payrollCost,
        utilitiesCost,
        warehouseCost,
        otherCost,
        estimatedMonthlySales,
        notes,
      },
      update: {
        rentCost,
        payrollCost,
        utilitiesCost,
        warehouseCost,
        otherCost,
        estimatedMonthlySales,
        notes,
      },
    });

    const totalMonthlyFixedCost = rentCost + payrollCost + utilitiesCost + warehouseCost + otherCost;
    const unitFixedCost = Math.round(totalMonthlyFixedCost / estimatedMonthlySales);

    // Recalculate and sync suggestedPrice & channelPrices for all existing products with costPrice > 0
    try {
      const feeConfigs = await getCompanyFeeConfigs(companyId);
      const posCfg = feeConfigs.find((c) => c.channel === "POS_STORE") || {
        vatRate: 0.01,
        personalTaxRate: 0.005,
        transactionFeeRate: 0,
        fixedFeeRate: 0,
      };
      const shopeeCfg =
        feeConfigs.find((c) => c.channel === "SHOPEE" && c.subType === "STANDARD") ||
        feeConfigs.find((c) => c.channel === "SHOPEE") || {
          vatRate: 0.01,
          personalTaxRate: 0.005,
          transactionFeeRate: 0.06,
          fixedFeeRate: 0.16,
          affiliateFeeRate: 0,
          voucherExtraFeeRate: 0,
          piShipFee: 2700,
          infrastructureFee: 3000,
          hasPiShip: true,
        };
      const tiktokCfg = feeConfigs.find((c) => c.channel === "TIKTOK_SHOP") || {
        vatRate: 0.01,
        personalTaxRate: 0.005,
        transactionFeeRate: 0.05,
        fixedFeeRate: 0.1,
      };

      const posRate =
        (Number(posCfg.vatRate) ?? 0.01) +
        (Number(posCfg.personalTaxRate) ?? 0.005) +
        (Number(posCfg.transactionFeeRate) || 0) +
        (Number(posCfg.fixedFeeRate) || 0);
      const shopeeRate =
        (Number(shopeeCfg.vatRate) ?? 0.01) +
        (Number(shopeeCfg.personalTaxRate) ?? 0.005) +
        (Number(shopeeCfg.transactionFeeRate) ?? 0.06) +
        (Number(shopeeCfg.fixedFeeRate) ?? 0.16) +
        (Number((shopeeCfg as any).affiliateFeeRate) || 0) +
        (Number((shopeeCfg as any).voucherExtraFeeRate) || 0);
      const shopeeFixedCash =
        ((shopeeCfg as any).hasPiShip !== false ? (Number((shopeeCfg as any).piShipFee) ?? 2700) : 0) +
        (Number((shopeeCfg as any).infrastructureFee) ?? 3000);
      const tiktokRate =
        (Number(tiktokCfg.vatRate) ?? 0.01) +
        (Number(tiktokCfg.personalTaxRate) ?? 0.005) +
        (Number(tiktokCfg.transactionFeeRate) ?? 0.05) +
        (Number(tiktokCfg.fixedFeeRate) ?? 0.1);

      const existingProducts = await prisma.product.findMany({
        where: { companyId, costPrice: { gt: 0 } },
        select: { id: true, costPrice: true, targetMargin: true, channelPrices: true },
      });

      for (const prod of existingProducts) {
        const base = Number(prod.costPrice) || 0;
        const marginRate = Math.min(0.85, Math.max(0.05, Number(prod.targetMargin) || 0.3));
        const posDenom = 1 - (posRate + marginRate);
        const suggestedPosPrice =
          posDenom > 0.05
            ? Math.ceil((base + unitFixedCost) / posDenom / 1000) * 1000
            : Math.ceil((base * 1.5) / 1000) * 1000;
        const shopeeDenom = 1 - (shopeeRate + marginRate);
        const suggestedShopeePrice =
          shopeeDenom > 0.05
            ? Math.ceil((base + shopeeFixedCash) / shopeeDenom / 1000) * 1000
            : Math.ceil((suggestedPosPrice * 1.28) / 1000) * 1000;
        const tiktokDenom = 1 - (tiktokRate + marginRate);
        const suggestedTiktokPrice =
          tiktokDenom > 0.05
            ? Math.ceil((base + 3000) / tiktokDenom / 1000) * 1000
            : Math.ceil((suggestedPosPrice * 1.2) / 1000) * 1000;

        const prevChannels =
          prod.channelPrices && typeof prod.channelPrices === "object"
            ? (prod.channelPrices as Record<string, number>)
            : {};

        await prisma.product.update({
          where: { id: prod.id },
          data: {
            suggestedPrice: suggestedPosPrice,
            channelPrices: {
              ...prevChannels,
              POS_STORE: suggestedPosPrice,
              WEBSITE: suggestedPosPrice,
              SHOPEE: suggestedShopeePrice,
              TIKTOK_SHOP: suggestedTiktokPrice,
            },
          },
        });
      }
    } catch (syncErr) {
      console.error("Sync product suggestedPrice on fixed cost update error:", syncErr);
    }

    return NextResponse.json({
      config: saved,
      totalMonthlyFixedCost,
      unitFixedCost,
      message: "Đã lưu cấu hình chi phí cố định thành công",
    });
  } catch (err: any) {
    console.error("POST /api/finance/fixed-costs error:", err);
    return NextResponse.json({ error: "Lỗi lưu cấu hình chi phí cố định: " + err.message }, { status: 500 });
  }
}
