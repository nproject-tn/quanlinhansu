export type OrderChannel =
  | "SHOPEE"
  | "TIKTOK_SHOP"
  | "LAZADA"
  | "POS_STORE"
  | "WEBSITE"
  | "FACEBOOK"
  | "ZALO"
  | "MANUAL_OTHER";

export interface ChannelFeeRates {
  channel: OrderChannel;
  subType: string; // "MALL" | "STANDARD"
  vatRate: number; // 0.01 = 1%
  personalTaxRate: number; // 0.005 = 0.5%
  transactionFeeRate: number; // 0.06 = 6%
  fixedFeeRate: number; // 0.18 for Mall, 0.16 for Standard
  affiliateFeeRate: number;
  voucherExtraFeeRate: number;
  piShipFee: number; // 2700
  infrastructureFee: number; // 3000
  hasPiShip: boolean;
  taxDeductedByPlatform: boolean; // true: Sàn tự trừ thuế khi thanh toán; false: Nhà bán tự nộp thuế
  isActive: boolean;
}

export const DEFAULT_FEE_CONFIGS: ChannelFeeRates[] = [
  {
    channel: "SHOPEE",
    subType: "MALL",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0.06,
    fixedFeeRate: 0.18, // Phí cố định Shopee Mall: 18%
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 2700,
    infrastructureFee: 3000,
    hasPiShip: true,
    taxDeductedByPlatform: true,
    isActive: true,
  },
  {
    channel: "SHOPEE",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0.06,
    fixedFeeRate: 0.16, // Phí cố định Shopee Thường: 16%
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 2700,
    infrastructureFee: 3000,
    hasPiShip: true,
    taxDeductedByPlatform: true,
    isActive: true,
  },
  {
    channel: "POS_STORE",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0,
    fixedFeeRate: 0,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: false,
    isActive: true,
  },
  {
    channel: "WEBSITE",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0,
    fixedFeeRate: 0,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: false,
    isActive: true,
  },
  {
    channel: "FACEBOOK",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0,
    fixedFeeRate: 0,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: false,
    isActive: true,
  },
  {
    channel: "ZALO",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0,
    fixedFeeRate: 0,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: false,
    isActive: true,
  },
  {
    channel: "TIKTOK_SHOP",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0.05,
    fixedFeeRate: 0.10,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: true,
    isActive: true,
  },
  {
    channel: "MANUAL_OTHER",
    subType: "STANDARD",
    vatRate: 0.01,
    personalTaxRate: 0.005,
    transactionFeeRate: 0,
    fixedFeeRate: 0,
    affiliateFeeRate: 0,
    voucherExtraFeeRate: 0,
    piShipFee: 0,
    infrastructureFee: 0,
    hasPiShip: false,
    taxDeductedByPlatform: false,
    isActive: true,
  },
];
