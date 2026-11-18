import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { getCompanyFeeConfigs, DEFAULT_FEE_CONFIGS } from "@/lib/financial-service";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

// GET /api/channel-fee-configs - Lấy danh sách cấu hình phí sàn & thuế của doanh nghiệp
export async function GET() {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const configs = await getCompanyFeeConfigs(companyId);
    return NextResponse.json({ configs });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Lỗi lấy cấu hình phí sàn" }, { status: 500 });
  }
}

// PUT /api/channel-fee-configs - Cập nhật cấu hình phí sàn & thuế
export async function PUT(request: Request) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const { configs, resetToDefault } = body;

    if (resetToDefault) {
      // Xoá cấu hình cũ và tạo lại từ mặc định
      await prisma.channelFeeConfig.deleteMany({ where: { companyId } });
      await prisma.channelFeeConfig.createMany({
        data: DEFAULT_FEE_CONFIGS.map((item) => ({
          companyId,
          channel: item.channel,
          subType: item.subType,
          vatRate: item.vatRate,
          personalTaxRate: item.personalTaxRate,
          transactionFeeRate: item.transactionFeeRate,
          fixedFeeRate: item.fixedFeeRate,
          affiliateFeeRate: item.affiliateFeeRate,
          voucherExtraFeeRate: item.voucherExtraFeeRate,
          piShipFee: item.piShipFee,
          infrastructureFee: item.infrastructureFee,
          hasPiShip: item.hasPiShip,
          isActive: item.isActive,
        })),
      });

      await logActivity({
        companyId,
        userId: user?.id,
        module: "revenue",
        action: "UPDATE",
        targetType: "ChannelFeeConfig",
        targetId: companyId,
        description: "Khôi phục cấu hình phí sàn mặc định",
        details: { action: "reset_to_default" },
      });

      const updated = await getCompanyFeeConfigs(companyId);
      await recalculateCompanyProductPrices(companyId, updated);
      return NextResponse.json({ message: "Đã khôi phục cấu hình phí sàn mặc định & cập nhật lại giá gợi ý sản phẩm", configs: updated });
    }

    if (!Array.isArray(configs)) {
      return NextResponse.json({ error: "Dữ liệu cấu hình không hợp lệ" }, { status: 400 });
    }

    // Upsert từng cấu hình
    for (const item of configs) {
      if (!item.channel) continue;
      const subType = item.subType || "STANDARD";

      await prisma.channelFeeConfig.upsert({
        where: {
          companyId_channel_subType: {
            companyId,
            channel: item.channel,
            subType,
          },
        },
        update: {
          vatRate: Number(item.vatRate) ?? 0.01,
          personalTaxRate: Number(item.personalTaxRate) ?? 0.005,
          transactionFeeRate: Number(item.transactionFeeRate) ?? 0.06,
          fixedFeeRate: Number(item.fixedFeeRate) ?? 0.16,
          affiliateFeeRate: Number(item.affiliateFeeRate) ?? 0,
          voucherExtraFeeRate: Number(item.voucherExtraFeeRate) ?? 0,
          piShipFee: Number(item.piShipFee) ?? 2700,
          infrastructureFee: Number(item.infrastructureFee) ?? 3000,
          hasPiShip: Boolean(item.hasPiShip),
          taxDeductedByPlatform: item.taxDeductedByPlatform !== undefined ? Boolean(item.taxDeductedByPlatform) : true,
          isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
        },
        create: {
          companyId,
          channel: item.channel,
          subType,
          vatRate: Number(item.vatRate) ?? 0.01,
          personalTaxRate: Number(item.personalTaxRate) ?? 0.005,
          transactionFeeRate: Number(item.transactionFeeRate) ?? 0.06,
          fixedFeeRate: Number(item.fixedFeeRate) ?? 0.16,
          affiliateFeeRate: Number(item.affiliateFeeRate) ?? 0,
          voucherExtraFeeRate: Number(item.voucherExtraFeeRate) ?? 0,
          piShipFee: Number(item.piShipFee) ?? 2700,
          infrastructureFee: Number(item.infrastructureFee) ?? 3000,
          hasPiShip: Boolean(item.hasPiShip),
          taxDeductedByPlatform: item.taxDeductedByPlatform !== undefined ? Boolean(item.taxDeductedByPlatform) : true,
          isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
        },
      });
    }

    await logActivity({
      companyId,
      userId: user?.id,
      module: "revenue",
      action: "UPDATE",
      targetType: "ChannelFeeConfig",
      targetId: companyId,
      description: `Cập nhật ${configs.length} cấu hình phí sàn & thuế`,
      details: { updatedCount: configs.length },
    });

    const updated = await getCompanyFeeConfigs(companyId);
    await recalculateCompanyProductPrices(companyId, updated);
    return NextResponse.json({ message: "Đã lưu cấu hình phí sàn & thuế và cập nhật giá gợi ý sản phẩm thành công", configs: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Lỗi cập nhật cấu hình phí sàn" }, { status: 500 });
  }
}

async function recalculateCompanyProductPrices(companyId: string, feeConfigs: any[]) {
  try {
    const fixedCfg = await prisma.fixedCostConfig.findUnique({ where: { companyId } });
    const totalMonthlyFixedCost = fixedCfg
      ? (fixedCfg.rentCost || 0) +
        (fixedCfg.payrollCost || 0) +
        (fixedCfg.utilitiesCost || 0) +
        (fixedCfg.warehouseCost || 0) +
        (fixedCfg.otherCost || 0)
      : 0;
    const expectedUnits = Math.max(1, fixedCfg?.estimatedMonthlySales || 500);
    const unitFixedCost = Math.round(totalMonthlyFixedCost / expectedUnits);

    const posCfg = feeConfigs.find((f) => f.channel === "POS_STORE");
    const shopeeCfg = feeConfigs.find((f) => f.channel === "SHOPEE" && f.subType === "STANDARD") || feeConfigs.find((f) => f.channel === "SHOPEE");
    const tiktokCfg = feeConfigs.find((f) => f.channel === "TIKTOK_SHOP" && f.subType === "STANDARD") || feeConfigs.find((f) => f.channel === "TIKTOK_SHOP");

    const posTaxRate = posCfg
      ? (posCfg.vatRate ?? 0.01) + (posCfg.personalTaxRate ?? 0.005) + (posCfg.transactionFeeRate || 0) + (posCfg.fixedFeeRate || 0)
      : 0.015;
    const shopeeRate = shopeeCfg
      ? (shopeeCfg.vatRate ?? 0.01) + (shopeeCfg.personalTaxRate ?? 0.005) + (shopeeCfg.transactionFeeRate ?? 0.06) + (shopeeCfg.fixedFeeRate ?? 0.16)
      : 0.235;
    const shopeeFixedAdd = shopeeCfg
      ? (shopeeCfg.infrastructureFee ?? 3000) + (shopeeCfg.hasPiShip ? (shopeeCfg.piShipFee ?? 2700) : 0)
      : 5700;
    const tiktokRate = tiktokCfg
      ? (tiktokCfg.vatRate ?? 0.01) + (tiktokCfg.personalTaxRate ?? 0.005) + (tiktokCfg.transactionFeeRate ?? 0.05) + (tiktokCfg.fixedFeeRate ?? 0.10)
      : 0.165;
    const tiktokFixedAdd = tiktokCfg
      ? (tiktokCfg.infrastructureFee ?? 3000) + (tiktokCfg.hasPiShip ? (tiktokCfg.piShipFee ?? 1620) : 0)
      : 3000;

    const existingProducts = await prisma.product.findMany({
      where: { companyId, costPrice: { gt: 0 } },
      select: { id: true, costPrice: true, targetMargin: true, channelPrices: true },
    });

    await Promise.all(
      existingProducts.map((p) => {
        const base = p.costPrice || 0;
        const margin = Math.min(0.85, Math.max(0.05, p.targetMargin || 0.3));
        const posDenom = 1 - (posTaxRate + margin);
        const suggestedPosPrice =
          posDenom > 0.05
            ? Math.ceil(((base + unitFixedCost) / posDenom) / 1000) * 1000
            : Math.ceil((base * 1.5) / 1000) * 1000;

        const shopeeDenom = 1 - (shopeeRate + margin);
        const suggestedShopeePrice =
          shopeeDenom > 0.05
            ? Math.ceil(((base + shopeeFixedAdd) / shopeeDenom) / 1000) * 1000
            : Math.ceil((suggestedPosPrice * 1.28) / 1000) * 1000;

        const tiktokDenom = 1 - (tiktokRate + margin);
        const suggestedTiktokPrice =
          tiktokDenom > 0.05
            ? Math.ceil(((base + tiktokFixedAdd) / tiktokDenom) / 1000) * 1000
            : Math.ceil((suggestedPosPrice * 1.2) / 1000) * 1000;

        const prevCh =
          p.channelPrices && typeof p.channelPrices === "object" && !Array.isArray(p.channelPrices)
            ? (p.channelPrices as Record<string, number>)
            : {};

        return prisma.product.update({
          where: { id: p.id },
          data: {
            suggestedPrice: suggestedPosPrice,
            channelPrices: {
              ...prevCh,
              POS_STORE: suggestedPosPrice,
              WEBSITE: suggestedPosPrice,
              SHOPEE: suggestedShopeePrice,
              TIKTOK_SHOP: suggestedTiktokPrice,
            },
          },
        });
      })
    );
  } catch (err) {
    console.error("Recalculate product prices after fee config update failed:", err);
  }
}
