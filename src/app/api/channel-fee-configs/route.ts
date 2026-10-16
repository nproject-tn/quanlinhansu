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
      return NextResponse.json({ message: "Đã khôi phục cấu hình phí sàn mặc định", configs: updated });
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
    return NextResponse.json({ message: "Đã lưu cấu hình phí sàn & thuế thành công", configs: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Lỗi cập nhật cấu hình phí sàn" }, { status: 500 });
  }
}
