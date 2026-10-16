import { DEFAULT_FEE_CONFIGS, type ChannelFeeRates, type OrderChannel } from "./financial-constants";

export type CostType = "MANUFACTURED" | "PURCHASED";
export type PricingStrategy = "MARGIN" | "MARKUP";

export interface CostBreakdown {
  // Sản phẩm tự sản xuất / gia công
  rawMaterialCost?: number;   // Chi phí nguyên phụ liệu (vải, chỉ, phụ kiện,...)
  manufacturingCost?: number; // Tiền gia công (cắt, may, in, thêu, gia công ngoài,...)
  // Sản phẩm nhập sẵn
  importPrice?: number;       // Giá mua/nhập từ xưởng hoặc nhà cung cấp
  // Chi phí dùng chung
  shippingCost?: number;      // Chi phí vận chuyển về kho / vận chuyển nguyên phụ liệu
  packagingCost?: number;     // Chi phí bao bì, tem mác, hộp đóng gói, phụ kiện
  otherCost?: number;         // Chi phí hao hụt, kiểm định, rủi ro khác
}

export interface PricingCalculationInput {
  costType: CostType;
  breakdown: CostBreakdown;
  customBaseCost?: number;    // Nếu truyền giá vốn trực tiếp (ví dụ giá bình quân lô)
  targetProfitRate: number;   // Tỷ suất lợi nhuận mong muốn (e.g. 0.25 = 25%)
  pricingStrategy?: PricingStrategy; // 'MARGIN' (mặc định - trên giá bán) hoặc 'MARKUP' (trên giá vốn)
  channel: OrderChannel;
  subType?: "STANDARD" | "MALL";
  feeConfig?: ChannelFeeRates; // Cấu hình phí sàn cụ thể của doanh nghiệp
  operatingCostRate?: number; // Tỷ lệ chi phí vận hành & ads trên giá bán (e.g. 0.10 = 10%)
  operatingFixedCost?: number; // Chi phí vận hành cố định (VNĐ)
  roundingRule?: "NONE" | "ROUND_1000" | "ROUND_5000" | "ROUND_10000" | "CHARM_9000";
}

export interface ChannelPricingBreakdown {
  vatAmount: number;
  personalTaxAmount: number;
  transactionFeeAmount: number;
  fixedFeeAmount: number;
  affiliateFeeAmount: number;
  voucherExtraFeeAmount: number;
  serviceFixedFeeAmount: number; // PiShip + Hạ tầng
  totalChannelFeeAmount: number;
  effectiveRate: number; // Tổng % phí sàn trên giá bán
}

export interface OperatingPricingBreakdown {
  operatingRateAmount: number;
  operatingFixedAmount: number;
  totalOperatingAmount: number;
}

export interface PriceCalculationResult {
  costType: CostType;
  baseCost: number;
  suggestedPrice: number;
  finalPrice: number;
  channel: OrderChannel;
  subType: string;
  channelFees: ChannelPricingBreakdown;
  operatingFees: OperatingPricingBreakdown;
  netProfit: number;
  actualMarginRate: number; // % Lợi nhuận trên giá bán (Net Margin)
  actualMarkupRate: number; // % Lợi nhuận trên giá vốn (Markup)
  isViable: boolean;
  notes?: string;
}

export interface BatchItemSummary {
  batchCode: string;
  orderCode: string;
  orderDate: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface BatchCostAnalytics {
  batches: BatchItemSummary[];
  totalQuantity: number;
  totalCost: number;
  weightedAverageCost: number;
  latestCost: number;
  minCost: number;
  maxCost: number;
}

/**
 * Tính tổng giá vốn cơ sở (Base Cost) từ bảng bóc tách chi phí.
 */
export function calculateBaseCost(costType: CostType, breakdown: CostBreakdown): number {
  const shipping = Number(breakdown.shippingCost) || 0;
  const packaging = Number(breakdown.packagingCost) || 0;
  const other = Number(breakdown.otherCost) || 0;

  if (costType === "MANUFACTURED") {
    const rawMaterial = Number(breakdown.rawMaterialCost) || 0;
    const manufacturing = Number(breakdown.manufacturingCost) || 0;
    return rawMaterial + manufacturing + shipping + packaging + other;
  } else {
    const importPrice = Number(breakdown.importPrice) || 0;
    return importPrice + shipping + packaging + other;
  }
}

/**
 * Làm tròn giá bán theo nguyên tắc bán lẻ / tâm lý học giá.
 */
export function roundPrice(price: number, rule: PricingCalculationInput["roundingRule"] = "ROUND_1000"): number {
  if (rule === "NONE" || !rule) {
    return Math.round(price);
  }
  if (rule === "ROUND_1000") {
    return Math.ceil(price / 1000) * 1000;
  }
  if (rule === "ROUND_5000") {
    return Math.ceil(price / 5000) * 5000;
  }
  if (rule === "ROUND_10000") {
    return Math.ceil(price / 10000) * 10000;
  }
  if (rule === "CHARM_9000") {
    // Giá đuôi 9 (ví dụ: 199.000đ, 249.000đ, 299.000đ)
    const roundedToTen = Math.ceil(price / 10000) * 10000;
    const charmPrice = roundedToTen - 1000;
    return charmPrice >= price ? charmPrice : charmPrice + 10000;
  }
  return Math.round(price);
}

/**
 * Thuật toán Tính Giá Bán Tự Động theo Kênh (Sàn TMĐT vs Ngoại sàn).
 * 
 * QUY TẮC CỐT LÕI:
 * Chi phí sàn theo % luôn nhân với GIÁ BÁN (P), KHÔNG nhân với giá vốn (C).
 * 
 * Công thức:
 * - Khi tính theo % Lợi nhuận trên Giá Bán (Margin r_profit):
 *   P = (BaseCost + FixedFees) / [1 - (r_channel + r_ops + r_profit)]
 * 
 * - Khi tính theo % Lợi nhuận trên Giá Vốn (Markup m_profit):
 *   P = [BaseCost * (1 + m_profit) + FixedFees] / [1 - (r_channel + r_ops)]
 */
export function calculateSellingPrice(input: PricingCalculationInput): PriceCalculationResult {
  const {
    costType,
    breakdown,
    customBaseCost,
    targetProfitRate,
    pricingStrategy = "MARGIN",
    channel,
    subType = "STANDARD",
    feeConfig,
    operatingCostRate = 0,
    operatingFixedCost = 0,
    roundingRule = "ROUND_1000",
  } = input;

  // 1. Tính giá vốn cơ sở
  const baseCost = customBaseCost !== undefined ? customBaseCost : calculateBaseCost(costType, breakdown);

  // 2. Lấy cấu hình phí sàn phù hợp
  let config = feeConfig;
  if (!config) {
    config = DEFAULT_FEE_CONFIGS.find((c) => c.channel === channel && c.subType === subType) ||
      DEFAULT_FEE_CONFIGS.find((c) => c.channel === channel) || {
        channel,
        subType,
        vatRate: channel === "POS_STORE" || channel === "WEBSITE" || channel === "FACEBOOK" || channel === "ZALO" ? 0 : 0.01,
        personalTaxRate: channel === "POS_STORE" || channel === "WEBSITE" || channel === "FACEBOOK" || channel === "ZALO" ? 0 : 0.005,
        transactionFeeRate: channel === "SHOPEE" ? 0.06 : channel === "TIKTOK_SHOP" ? 0.05 : 0,
        fixedFeeRate: channel === "SHOPEE" ? (subType === "MALL" ? 0.18 : 0.16) : channel === "TIKTOK_SHOP" ? 0.10 : 0,
        affiliateFeeRate: 0,
        voucherExtraFeeRate: 0,
        piShipFee: channel === "SHOPEE" ? 2700 : 0,
        infrastructureFee: channel === "SHOPEE" ? 3000 : 0,
        hasPiShip: channel === "SHOPEE",
        taxDeductedByPlatform: true,
        isActive: true,
      };
  }

  // 3. Tổng hợp tỷ lệ % trên giá bán (r_channel)
  const isOffPlatform = channel === "POS_STORE" || channel === "WEBSITE" || channel === "FACEBOOK" || channel === "ZALO";
  
  // Ngoại sàn: phí sàn = 0%, chỉ có thuế nếu cấu hình có thuế
  const vatRate = config.vatRate || 0;
  const personalTaxRate = config.personalTaxRate || 0;
  const transactionFeeRate = isOffPlatform ? 0 : (config.transactionFeeRate || 0);
  const fixedFeeRate = isOffPlatform ? 0 : (config.fixedFeeRate || 0);
  const affiliateFeeRate = isOffPlatform ? 0 : (config.affiliateFeeRate || 0);
  const voucherExtraFeeRate = isOffPlatform ? 0 : (config.voucherExtraFeeRate || 0);

  const totalChannelPercentRate = vatRate + personalTaxRate + transactionFeeRate + fixedFeeRate + affiliateFeeRate + voucherExtraFeeRate;

  // 4. Chi phí cố định bằng tiền mặt (Fixed Cash Fees)
  const serviceFixedFee = isOffPlatform ? 0 : ((config.hasPiShip ? config.piShipFee : 0) + config.infrastructureFee);
  const totalFixedCashFee = serviceFixedFee + operatingFixedCost;

  // 5. Tính toán giá bán đề xuất P
  let suggestedPrice = 0;
  let isViable = true;
  let notes = "";

  if (pricingStrategy === "MARGIN") {
    // Mẫu số: 1 - (r_channel + r_ops + r_profit)
    const denominator = 1 - (totalChannelPercentRate + operatingCostRate + targetProfitRate);
    if (denominator <= 0.01) {
      isViable = false;
      suggestedPrice = (baseCost + totalFixedCashFee) / 0.1; // Fallback an toàn
      notes = "Tổng % chi phí sàn, vận hành và lợi nhuận mong muốn vượt quá 100% doanh thu!";
    } else {
      suggestedPrice = (baseCost + totalFixedCashFee) / denominator;
    }
  } else {
    // Markup: P = [C * (1 + m) + FixedCash] / [1 - (r_channel + r_ops)]
    const denominator = 1 - (totalChannelPercentRate + operatingCostRate);
    if (denominator <= 0.01) {
      isViable = false;
      suggestedPrice = (baseCost * (1 + targetProfitRate) + totalFixedCashFee) / 0.1;
      notes = "Tổng % chi phí sàn và vận hành vượt quá 100% doanh thu!";
    } else {
      suggestedPrice = (baseCost * (1 + targetProfitRate) + totalFixedCashFee) / denominator;
    }
  }

  // 6. Làm tròn giá bán
  const finalPrice = roundPrice(suggestedPrice, roundingRule);

  // 7. Bóc tách chi tiết dòng tiền dựa trên finalPrice
  const vatAmount = Math.round(finalPrice * vatRate);
  const personalTaxAmount = Math.round(finalPrice * personalTaxRate);
  const transactionFeeAmount = Math.round(finalPrice * transactionFeeRate);
  const fixedFeeAmount = Math.round(finalPrice * fixedFeeRate);
  const affiliateFeeAmount = Math.round(finalPrice * affiliateFeeRate);
  const voucherExtraFeeAmount = Math.round(finalPrice * voucherExtraFeeRate);
  const totalChannelFeeAmount = vatAmount + personalTaxAmount + transactionFeeAmount + fixedFeeAmount + affiliateFeeAmount + voucherExtraFeeAmount + serviceFixedFee;

  const operatingRateAmount = Math.round(finalPrice * operatingCostRate);
  const totalOperatingAmount = operatingRateAmount + operatingFixedCost;

  // Lợi nhuận ròng thực tế
  const netProfit = finalPrice - baseCost - totalChannelFeeAmount - totalOperatingAmount;
  const actualMarginRate = finalPrice > 0 ? netProfit / finalPrice : 0;
  const actualMarkupRate = baseCost > 0 ? netProfit / baseCost : 0;

  return {
    costType,
    baseCost,
    suggestedPrice: Math.round(suggestedPrice),
    finalPrice,
    channel,
    subType,
    channelFees: {
      vatAmount,
      personalTaxAmount,
      transactionFeeAmount,
      fixedFeeAmount,
      affiliateFeeAmount,
      voucherExtraFeeAmount,
      serviceFixedFeeAmount: serviceFixedFee,
      totalChannelFeeAmount,
      effectiveRate: finalPrice > 0 ? totalChannelFeeAmount / finalPrice : 0,
    },
    operatingFees: {
      operatingRateAmount,
      operatingFixedAmount: operatingFixedCost,
      totalOperatingAmount,
    },
    netProfit,
    actualMarginRate,
    actualMarkupRate,
    isViable,
    notes,
  };
}

/**
 * Tính toán ma trận so sánh giá bán giữa các kênh phân phối.
 */
export function compareMultiChannelPrices(
  baseCost: number,
  targetProfitRate: number,
  feeConfigs?: ChannelFeeRates[],
  operatingCostRate: number = 0.05,
  roundingRule: PricingCalculationInput["roundingRule"] = "ROUND_1000"
): PriceCalculationResult[] {
  const channelsToCompare: Array<{ channel: OrderChannel; subType: "STANDARD" | "MALL" }> = [
    { channel: "POS_STORE", subType: "STANDARD" },
    { channel: "WEBSITE", subType: "STANDARD" },
    { channel: "SHOPEE", subType: "STANDARD" },
    { channel: "SHOPEE", subType: "MALL" },
    { channel: "TIKTOK_SHOP", subType: "STANDARD" },
    { channel: "LAZADA", subType: "STANDARD" },
  ];

  return channelsToCompare.map(({ channel, subType }) => {
    const feeConfig = feeConfigs?.find((f) => f.channel === channel && f.subType === subType);
    return calculateSellingPrice({
      costType: "PURCHASED",
      breakdown: { importPrice: baseCost },
      customBaseCost: baseCost,
      targetProfitRate,
      pricingStrategy: "MARGIN",
      channel,
      subType,
      feeConfig,
      operatingCostRate,
      roundingRule,
    });
  });
}

/**
 * Tính toán Giá vốn Bình quân Gia quyền (Weighted Average Cost) từ danh sách các lô hàng.
 */
export function calculateWeightedAverageCost(batches: Array<{ quantity: number; unitCost: number }>): number {
  if (!batches || batches.length === 0) return 0;
  let totalQty = 0;
  let totalAmount = 0;

  for (const b of batches) {
    const q = Number(b.quantity) || 0;
    const u = Number(b.unitCost) || 0;
    if (q > 0 && u > 0) {
      totalQty += q;
      totalAmount += q * u;
    }
  }

  if (totalQty === 0) return 0;
  return Math.round(totalAmount / totalQty);
}

/**
 * Tính giá bán gợi ý nhanh có kết hợp Chi phí Vận hành Cố định (Mặt bằng, Nhân sự, Kho bãi, Điện nước).
 */
export function calculateSuggestedRetailPrice({
  baseCost,
  unitFixedCost = 0,
  targetProfitRate = 0.25,
  channel = "POS_STORE",
  roundingRule = "ROUND_1000",
}: {
  baseCost: number;
  unitFixedCost?: number;
  targetProfitRate?: number;
  channel?: OrderChannel;
  roundingRule?: "NONE" | "ROUND_1000" | "ROUND_5000" | "ROUND_10000" | "CHARM_9000";
}): number {
  if (baseCost <= 0) return 0;
  const result = calculateSellingPrice({
    costType: "PURCHASED",
    breakdown: { importPrice: baseCost },
    customBaseCost: baseCost,
    targetProfitRate,
    pricingStrategy: "MARGIN",
    channel,
    operatingCostRate: 0,
    operatingFixedCost: unitFixedCost,
    roundingRule,
  });
  return result.finalPrice;
}
