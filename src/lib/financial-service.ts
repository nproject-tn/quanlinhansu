import { prisma } from "@/lib/prisma";
import type { OrderChannel } from "@/generated/prisma/client";

import {
  type ChannelFeeRates,
  DEFAULT_FEE_CONFIGS,
} from "./financial-constants";

export {
  type ChannelFeeRates,
  DEFAULT_FEE_CONFIGS,
};


/**
 * Lấy danh sách cấu hình phí sàn & thuế của doanh nghiệp.
 * Nếu chưa có thì tự động khởi tạo mặc định.
 */
export async function getCompanyFeeConfigs(companyId: string): Promise<ChannelFeeRates[]> {
  const existing = await prisma.channelFeeConfig.findMany({
    where: { companyId },
  });

  if (existing.length > 0) {
    return existing.map((c) => ({
      channel: c.channel,
      subType: c.subType,
      vatRate: c.vatRate,
      personalTaxRate: c.personalTaxRate,
      transactionFeeRate: c.transactionFeeRate,
      fixedFeeRate: c.fixedFeeRate,
      affiliateFeeRate: c.affiliateFeeRate,
      voucherExtraFeeRate: c.voucherExtraFeeRate,
      piShipFee: c.piShipFee,
      infrastructureFee: c.infrastructureFee,
      hasPiShip: c.hasPiShip,
      taxDeductedByPlatform: c.taxDeductedByPlatform,
      isActive: c.isActive,
    }));
  }

  // Khởi tạo các cấu hình mặc định vào DB
  try {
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
        taxDeductedByPlatform: item.taxDeductedByPlatform,
        isActive: item.isActive,
      })),
      skipDuplicates: true,
    });
  } catch (err) {
    console.error("Failed to seed default channel fee configs:", err);
  }

  return DEFAULT_FEE_CONFIGS;
}

export interface CalculatedOrderFinancials {
  taxAmount: number;
  platformFee: number;
  payoutAmount: number;
  feeDetails: {
    baseRevenue: number;
    vatTax: number;
    personalTax: number;
    transactionFee: number;
    fixedFee: number;
    piShipFee: number;
    infrastructureFee: number;
    affiliateFee: number;
    voucherExtraFee: number;
    sellerDiscount: number;
    taxDeductedByPlatform: boolean;
    isActualSettlement?: boolean;
    [key: string]: any;
  };
}

/**
 * Tính toán tự động Phí sàn, Thuế và Doanh thu tiền về (Net Payout)
 */
export function calculateOrderFinancials(params: {
  channel: OrderChannel;
  subType?: string; // "MALL" | "STANDARD"
  totalAmount: number; // Tổng tiền hàng trước chiết khấu
  discountAmount?: number; // Trợ giá / mã giảm giá của shop
  shippingFee?: number; // Phí ship
  finalAmount?: number; // Số tiền khách trả (GMV)
  config?: ChannelFeeRates;
}): CalculatedOrderFinancials {
  const {
    channel,
    subType = "STANDARD",
    totalAmount,
    discountAmount = 0,
    shippingFee = 0,
    finalAmount = Math.max(0, totalAmount - discountAmount + shippingFee),
    config,
  } = params;

  // Lấy config hoặc fallback mặc định
  const fallback =
    DEFAULT_FEE_CONFIGS.find((c) => c.channel === channel && c.subType === subType) ||
    DEFAULT_FEE_CONFIGS.find((c) => c.channel === channel) ||
    DEFAULT_FEE_CONFIGS[0];

  const cfg = config || fallback;
  const isEcommerce = channel === "SHOPEE" || channel === "TIKTOK_SHOP" || channel === "LAZADA";

  if (!isEcommerce) {
    // 1. ĐỐI VỚI ĐƠN BÁN HÀNG TẠI QUẦY (POS), WEBSITE, MẠNG XÃ HỘI (FACEBOOK, ZALO):
    // - Phí sàn = 0đ
    // - Doanh thu tiền về (payoutAmount) = Số tiền khách thanh toán (finalAmount)
    // - Thuế GTGT (1%) và TNCN (0.5%) vẫn tính để theo dõi ở tab Thuế (cho doanh nghiệp tự nộp),
    //   nhưng TUYỆT ĐỐI KHÔNG trừ vào Doanh thu tiền về ở tab Đơn hàng!
    const baseRevenue = finalAmount;
    const vatTax = Math.round(baseRevenue * (cfg.vatRate || 0.01));
    const personalTax = Math.round(baseRevenue * (cfg.personalTaxRate || 0.005));
    const taxAmount = vatTax + personalTax;

    return {
      taxAmount,
      platformFee: 0,
      payoutAmount: finalAmount, // Tiền về = Tiền khách thanh toán
      feeDetails: {
        baseRevenue,
        vatTax,
        personalTax,
        transactionFee: 0,
        fixedFee: 0,
        piShipFee: 0,
        infrastructureFee: 0,
        affiliateFee: 0,
        voucherExtraFee: 0,
        sellerDiscount: discountAmount,
        sellerShipping: 0,
        taxDeductedByPlatform: false,
        isActualSettlement: false,
      },
    };
  }

  // 2. ĐỐI VỚI ĐƠN SÀN TMĐT (SHOPEE, TIKTOK SHOP...):
  // - Cơ sở tính phí & thuế: (Tổng tiền sản phẩm - Trợ giá / mã giảm giá của shop)
  const baseRevenue = Math.max(0, totalAmount - discountAmount);

  // Phí sàn
  const transactionFee = Math.round(baseRevenue * (cfg.transactionFeeRate || 0.06));
  const fixedFee = Math.round(baseRevenue * (cfg.fixedFeeRate || 0.16));
  const piShipFee = cfg.hasPiShip ? (cfg.piShipFee || 2700) : 0;
  const infrastructureFee = cfg.infrastructureFee || 3000;
  const affiliateFee = Math.round(baseRevenue * (cfg.affiliateFeeRate || 0));
  const voucherExtraFee = Math.round(baseRevenue * (cfg.voucherExtraFeeRate || 0));

  const platformFee =
    transactionFee + fixedFee + piShipFee + infrastructureFee + affiliateFee + voucherExtraFee;

  // Thuế GTGT (1%) và TNCN (0.5%)
  const vatTax = Math.round(baseRevenue * (cfg.vatRate || 0.01));
  const personalTax = Math.round(baseRevenue * (cfg.personalTaxRate || 0.005));
  const taxAmount = vatTax + personalTax;

  // Doanh thu tiền về (Net Payout):
  // - Nếu người bán uỷ quyền đóng thuế cho sàn (taxDeductedByPlatform === true):
  //   Sàn tự khấu trừ thuế khi chuyển tiền về ví -> Payout = baseRevenue - platformFee - taxAmount
  // - Nếu người bán tự đóng thuế (taxDeductedByPlatform === false):
  //   Sàn không khấu trừ thuế -> Payout = baseRevenue - platformFee
  const taxDeducted = cfg.taxDeductedByPlatform ?? true;
  const payoutAmount = Math.max(
    0,
    Math.round(baseRevenue - platformFee - (taxDeducted ? taxAmount : 0))
  );

  return {
    taxAmount,
    platformFee,
    payoutAmount,
    feeDetails: {
      baseRevenue,
      vatTax,
      personalTax,
      transactionFee,
      fixedFee,
      piShipFee,
      infrastructureFee,
      affiliateFee,
      voucherExtraFee,
      sellerDiscount: discountAmount,
      taxDeductedByPlatform: taxDeducted,
      isActualSettlement: false,
    },
  };
}
