"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  X,
  Calculator,
  Sparkles,
  ArrowRight,
  Check,
  TrendingUp,
  Percent,
  Layers,
  HelpCircle,
  AlertTriangle,
  Store,
  ShoppingBag,
  ExternalLink,
  RotateCcw,
  ShieldCheck,
  History,
  DollarSign,
  Package,
  Truck,
  Scissors,
  Box,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn, formatThousandDots, parseThousandDots } from "@/lib/utils";
import {
  type CostType,
  type PricingStrategy,
  type CostBreakdown,
  type PriceCalculationResult,
  type BatchCostAnalytics,
  calculateSellingPrice,
  compareMultiChannelPrices,
  calculateBaseCost,
  roundPrice,
} from "@/lib/pricing-engine";
import type { OrderChannel } from "@/lib/financial-constants";

interface ProductPricingCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCostPrice?: number;
  initialSellingPrice?: number;
  initialCostType?: CostType;
  initialCostBreakdown?: CostBreakdown;
  initialTargetMargin?: number;
  initialPricingStrategy?: PricingStrategy;
  productId?: string;
  sku?: string;
  productName?: string;
  onApplyPrice: (data: {
    costPrice: number;
    sellingPrice: number;
    costType: CostType;
    costBreakdown: CostBreakdown;
    targetMargin: number;
    pricingStrategy: PricingStrategy;
    channelPrices?: Record<string, number>;
  }) => void;
}

const CHANNELS: Array<{
  id: OrderChannel;
  subType: "STANDARD" | "MALL";
  label: string;
  badge: string;
  color: string;
}> = [
  { id: "POS_STORE", subType: "STANDARD", label: "Cửa hàng POS", badge: "Ngoại sàn", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400" },
  { id: "WEBSITE", subType: "STANDARD", label: "Website / MXH", badge: "Ngoại sàn", color: "bg-blue-500/10 text-blue-600 border-blue-500/30 dark:text-blue-400" },
  { id: "SHOPEE", subType: "STANDARD", label: "Shopee Thường", badge: "Sàn TMĐT", color: "bg-orange-500/10 text-orange-600 border-orange-500/30 dark:text-orange-400" },
  { id: "SHOPEE", subType: "MALL", label: "Shopee Mall", badge: "Sàn TMĐT (Mall)", color: "bg-red-500/10 text-red-600 border-red-500/30 dark:text-red-400" },
  { id: "TIKTOK_SHOP", subType: "STANDARD", label: "TikTok Shop", badge: "Sàn TMĐT", color: "bg-cyan-500/10 text-cyan-600 border-cyan-500/30 dark:text-cyan-400" },
  { id: "LAZADA", subType: "STANDARD", label: "Lazada", badge: "Sàn TMĐT", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/30 dark:text-indigo-400" },
];

export function ProductPricingCalculatorModal({
  isOpen,
  onClose,
  initialCostPrice = 0,
  initialSellingPrice = 0,
  initialCostType = "PURCHASED",
  initialCostBreakdown,
  initialTargetMargin = 0.25,
  initialPricingStrategy = "MARGIN",
  productId,
  sku,
  productName,
  onApplyPrice,
}: ProductPricingCalculatorModalProps) {
  // 1. State cấu hình nguồn gốc chi phí
  const [costType, setCostType] = useState<CostType>(initialCostType);
  const [rawMaterialCost, setRawMaterialCost] = useState<string>(
    initialCostBreakdown?.rawMaterialCost ? String(initialCostBreakdown.rawMaterialCost) : ""
  );
  const [manufacturingCost, setManufacturingCost] = useState<string>(
    initialCostBreakdown?.manufacturingCost ? String(initialCostBreakdown.manufacturingCost) : ""
  );
  const [importPrice, setImportPrice] = useState<string>(
    initialCostBreakdown?.importPrice
      ? String(initialCostBreakdown.importPrice)
      : initialCostPrice > 0
      ? String(initialCostPrice)
      : ""
  );
  const [shippingCost, setShippingCost] = useState<string>(
    initialCostBreakdown?.shippingCost ? String(initialCostBreakdown.shippingCost) : ""
  );
  const [packagingCost, setPackagingCost] = useState<string>(
    initialCostBreakdown?.packagingCost ? String(initialCostBreakdown.packagingCost) : ""
  );
  const [otherCost, setOtherCost] = useState<string>(
    initialCostBreakdown?.otherCost ? String(initialCostBreakdown.otherCost) : ""
  );

  // 2. Kênh bán & Mục tiêu lợi nhuận
  const [selectedChannelKey, setSelectedChannelKey] = useState<string>("POS_STORE:STANDARD");
  const [pricingStrategy, setPricingStrategy] = useState<PricingStrategy>(initialPricingStrategy);
  const [targetMarginPercent, setTargetMarginPercent] = useState<string>(
    String(Math.round(initialTargetMargin * 100))
  );
  const [operatingCostPercent, setOperatingCostPercent] = useState<string>("5");
  const [operatingFixedCost, setOperatingFixedCost] = useState<string>("0");
  const [roundingRule, setRoundingRule] = useState<"ROUND_1000" | "ROUND_5000" | "ROUND_10000" | "CHARM_9000">(
    "ROUND_1000"
  );

  // 3. Batch Analytics & History
  const [batchAnalytics, setBatchAnalytics] = useState<BatchCostAnalytics | null>(null);
  const [isLoadingBatches, setIsLoadingBatches] = useState(false);
  const [costBaselineMode, setCostBaselineMode] = useState<"BREAKDOWN" | "BATCH_AVERAGE" | "BATCH_LATEST">(
    "BREAKDOWN"
  );

  // Parse Channel
  const selectedChannelObj = useMemo(() => {
    const [ch, sub] = selectedChannelKey.split(":");
    return CHANNELS.find((c) => c.id === ch && c.subType === sub) || CHANNELS[0];
  }, [selectedChannelKey]);

  // Load Batch History if productId or sku provided
  useEffect(() => {
    if (!isOpen) return;

    if (productId || sku) {
      setIsLoadingBatches(true);
      fetch("/api/products/calculate-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          sku,
          costType,
          targetProfitRate: Number(targetMarginPercent) / 100,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.batchAnalytics) {
            setBatchAnalytics(data.batchAnalytics);
          }
        })
        .catch((err) => console.error("Failed to load batch analytics:", err))
        .finally(() => setIsLoadingBatches(false));
    }
  }, [isOpen, productId, sku]);

  // Compute Base Cost
  const computedBreakdown: CostBreakdown = useMemo(() => {
    return {
      rawMaterialCost: parseFloat(rawMaterialCost) || 0,
      manufacturingCost: parseFloat(manufacturingCost) || 0,
      importPrice: parseFloat(importPrice) || 0,
      shippingCost: parseFloat(shippingCost) || 0,
      packagingCost: parseFloat(packagingCost) || 0,
      otherCost: parseFloat(otherCost) || 0,
    };
  }, [rawMaterialCost, manufacturingCost, importPrice, shippingCost, packagingCost, otherCost]);

  const activeBaseCost = useMemo(() => {
    if (costBaselineMode === "BATCH_AVERAGE" && batchAnalytics?.weightedAverageCost) {
      return batchAnalytics.weightedAverageCost;
    }
    if (costBaselineMode === "BATCH_LATEST" && batchAnalytics?.latestCost) {
      return batchAnalytics.latestCost;
    }
    return calculateBaseCost(costType, computedBreakdown);
  }, [costType, computedBreakdown, costBaselineMode, batchAnalytics]);

  // Perform Calculation
  const calculationResult: PriceCalculationResult = useMemo(() => {
    const targetProfitRate = (parseFloat(targetMarginPercent) || 0) / 100;
    const operatingCostRate = (parseFloat(operatingCostPercent) || 0) / 100;
    const opFixed = parseFloat(operatingFixedCost) || 0;

    return calculateSellingPrice({
      costType,
      breakdown: computedBreakdown,
      customBaseCost: activeBaseCost,
      targetProfitRate,
      pricingStrategy,
      channel: selectedChannelObj.id,
      subType: selectedChannelObj.subType,
      operatingCostRate,
      operatingFixedCost: opFixed,
      roundingRule,
    });
  }, [
    costType,
    computedBreakdown,
    activeBaseCost,
    targetMarginPercent,
    pricingStrategy,
    selectedChannelObj,
    operatingCostPercent,
    operatingFixedCost,
    roundingRule,
  ]);

  // Multi-channel comparison table
  const channelComparison = useMemo(() => {
    const targetProfitRate = (parseFloat(targetMarginPercent) || 0) / 100;
    const operatingCostRate = (parseFloat(operatingCostPercent) || 0) / 100;
    return compareMultiChannelPrices(activeBaseCost, targetProfitRate, undefined, operatingCostRate, roundingRule);
  }, [activeBaseCost, targetMarginPercent, operatingCostPercent, roundingRule]);

  if (!isOpen) return null;

  const handleApply = () => {
    // Generate channelPrices map
    const channelPricesMap: Record<string, number> = {};
    for (const comp of channelComparison) {
      const key = `${comp.channel}_${comp.subType}`;
      channelPricesMap[key] = comp.finalPrice;
    }

    onApplyPrice({
      costPrice: activeBaseCost,
      sellingPrice: calculationResult.finalPrice,
      costType,
      costBreakdown: computedBreakdown,
      targetMargin: (parseFloat(targetMarginPercent) || 0) / 100,
      pricingStrategy,
      channelPrices: channelPricesMap,
    });
    onClose();
  };

  const formatVnd = (num: number) => {
    return Math.round(num).toLocaleString("vi-VN") + " ₫";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-white dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333333] rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* HEADER */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-[#2D2D30] flex items-center justify-between bg-slate-50/70 dark:bg-[#252526]/70 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs border border-emerald-500/20">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Công Cụ Định Giá Bán Tự Động
                </h2>
                <Badge className="text-xs bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
                  ApexFlow Pricing Engine
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#9D9D9D]">
                {productName ? `Sản phẩm: ${productName}` : "Tự động cân bằng Giá vốn - Chi phí sàn - Chi phí vận hành & Lợi nhuận mục tiêu"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* CỘT TRÁI: CẤU HÌNH CHI PHÍ & LỢI NHUẬN (7 CỘT) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* 1. Chọn loại hình sản phẩm */}
            <div className="bg-slate-50 dark:bg-[#252526] p-4 rounded-xl border border-slate-200 dark:border-[#333333] space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#E0E0E0] flex items-center gap-2">
                  <Package className="w-4 h-4 text-emerald-500" />
                  Nguồn Gốc Sản Phẩm & Cấu Trúc Chi Phí
                </label>
                <div className="inline-flex p-1 bg-slate-200/70 dark:bg-[#1E1E1E] rounded-lg border border-slate-300 dark:border-[#3C3C3C]">
                  <button
                    type="button"
                    onClick={() => setCostType("PURCHASED")}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                      costType === "PURCHASED"
                        ? "bg-white dark:bg-[#2D2D30] text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-[#9D9D9D] hover:text-slate-900"
                    }`}
                  >
                    📦 Hàng Nhập Sẵn
                  </button>
                  <button
                    type="button"
                    onClick={() => setCostType("MANUFACTURED")}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                      costType === "MANUFACTURED"
                        ? "bg-white dark:bg-[#2D2D30] text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-[#9D9D9D] hover:text-slate-900"
                    }`}
                  >
                    🏭 Tự Sản Xuất / Gia Công
                  </button>
                </div>
              </div>

              {/* Các ô nhập liệu theo loại hình */}
              {costType === "PURCHASED" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                      Giá Nhập Hàng Gốc (VNĐ) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={formatThousandDots(importPrice)}
                        onChange={(e) => {
                          setImportPrice(parseThousandDots(e.target.value));
                          setCostBaselineMode("BREAKDOWN");
                        }}
                        className="pr-8 font-semibold text-slate-900 dark:text-white font-mono"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                      Cước Vận Chuyển Về Kho (VNĐ)
                    </label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={formatThousandDots(shippingCost)}
                        onChange={(e) => {
                          setShippingCost(parseThousandDots(e.target.value));
                          setCostBaselineMode("BREAKDOWN");
                        }}
                        className="pr-8 font-mono"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                      Nguyên Phụ Liệu / Vải (VNĐ) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={formatThousandDots(rawMaterialCost)}
                        onChange={(e) => {
                          setRawMaterialCost(parseThousandDots(e.target.value));
                          setCostBaselineMode("BREAKDOWN");
                        }}
                        className="pr-8 font-semibold font-mono"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                      Tiền Công Gia Công / Cắt May (VNĐ)
                    </label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={formatThousandDots(manufacturingCost)}
                        onChange={(e) => {
                          setManufacturingCost(parseThousandDots(e.target.value));
                          setCostBaselineMode("BREAKDOWN");
                        }}
                        className="pr-8 font-semibold font-mono"
                      />
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Chi phí chung (Bao bì, phụ phí) */}
              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-200/60 dark:border-[#333333]">
                <div>
                  <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                    Bao Bì, Tag / Thẻ Bài, Hộp (VNĐ)
                  </label>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatThousandDots(packagingCost)}
                      onChange={(e) => {
                        setPackagingCost(parseThousandDots(e.target.value));
                        setCostBaselineMode("BREAKDOWN");
                      }}
                      className="pr-8 font-mono"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                    Chi Phí Khác / Hao Hụt (VNĐ)
                  </label>
                  <div className="relative">
                    <Input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      value={formatThousandDots(otherCost)}
                      onChange={(e) => {
                        setOtherCost(parseThousandDots(e.target.value));
                        setCostBaselineMode("BREAKDOWN");
                      }}
                      className="pr-8 font-mono"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">₫</span>
                  </div>
                </div>
              </div>

              {/* TỔNG GIÁ VỐN CƠ SỞ HIỆN TẠI */}
              <div className="p-3 bg-white dark:bg-[#1E1E1E] rounded-lg border border-slate-200 dark:border-[#333333] flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-[#9D9D9D]">
                  Tổng Giá Vốn Cấu Thành (Base Cost):
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-emerald-400">
                  {formatVnd(calculateBaseCost(costType, computedBreakdown))}
                </span>
              </div>
            </div>

            {/* 2. Xử lý ổn định giá theo Lô Hàng (Multi-batch Smoothing) */}
            {batchAnalytics && batchAnalytics.batches.length > 0 && (
              <div className="bg-amber-500/5 dark:bg-amber-500/10 p-4 rounded-xl border border-amber-500/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">
                      Lịch Sử Nhập Hàng Qua Các Lô ({batchAnalytics.batches.length} lô)
                    </span>
                  </div>
                  <Badge className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    Tổng nhập: {batchAnalytics.totalQuantity.toLocaleString()} sp
                  </Badge>
                </div>

                <p className="text-xs text-slate-600 dark:text-[#9D9D9D] leading-relaxed">
                  Mỗi lô hàng có thể nhập giá khác nhau, nhưng giá niêm yết cần giữ ổn định. Bạn có thể chọn Giá Vốn Bình Quân Gia Quyền để tính giá bán chuẩn:
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCostBaselineMode("BREAKDOWN")}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      costBaselineMode === "BREAKDOWN"
                        ? "bg-white dark:bg-[#2D2D30] border-amber-500 shadow-xs ring-1 ring-amber-500"
                        : "bg-white/60 dark:bg-[#1E1E1E] border-slate-200 dark:border-[#333333] opacity-80 hover:opacity-100"
                    }`}
                  >
                    <div className="text-[10px] text-slate-500 dark:text-[#9D9D9D]">Định Mức Hiện Tại</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatVnd(calculateBaseCost(costType, computedBreakdown))}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCostBaselineMode("BATCH_AVERAGE")}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      costBaselineMode === "BATCH_AVERAGE"
                        ? "bg-white dark:bg-[#2D2D30] border-amber-500 shadow-xs ring-1 ring-amber-500"
                        : "bg-white/60 dark:bg-[#1E1E1E] border-slate-200 dark:border-[#333333] opacity-80 hover:opacity-100"
                    }`}
                  >
                    <div className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                      ⭐ Bình Quân Các Lô
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatVnd(batchAnalytics.weightedAverageCost)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCostBaselineMode("BATCH_LATEST")}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      costBaselineMode === "BATCH_LATEST"
                        ? "bg-white dark:bg-[#2D2D30] border-amber-500 shadow-xs ring-1 ring-amber-500"
                        : "bg-white/60 dark:bg-[#1E1E1E] border-slate-200 dark:border-[#333333] opacity-80 hover:opacity-100"
                    }`}
                  >
                    <div className="text-[10px] text-slate-500 dark:text-[#9D9D9D]">Lô Gần Nhất</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                      {formatVnd(batchAnalytics.latestCost)}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* 3. Kênh Bán Hàng Mục Tiêu */}
            <div className="bg-slate-50 dark:bg-[#252526] p-4 rounded-xl border border-slate-200 dark:border-[#333333] space-y-3">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#E0E0E0] flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-500" />
                Chọn Kênh Bán Hàng Mục Tiêu
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CHANNELS.map((ch) => {
                  const key = `${ch.id}:${ch.subType}`;
                  const isSelected = selectedChannelKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedChannelKey(key)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? "bg-white dark:bg-[#2D2D30] border-emerald-500 shadow-xs ring-2 ring-emerald-500/20"
                          : "bg-white/60 dark:bg-[#1E1E1E] border-slate-200 dark:border-[#333333] hover:border-slate-300 dark:hover:border-[#444]"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {ch.label}
                        </span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                      </div>
                      <Badge className={cn("text-[10px] border", ch.color)}>
                        {ch.badge}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Mục tiêu lợi nhuận & Chi phí vận hành */}
            <div className="bg-slate-50 dark:bg-[#252526] p-4 rounded-xl border border-slate-200 dark:border-[#333333] space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#E0E0E0] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  Mục Tiêu Lợi Nhuận & Vận Hành
                </label>
                <div className="inline-flex p-0.5 bg-slate-200/70 dark:bg-[#1E1E1E] rounded-lg border border-slate-300 dark:border-[#3C3C3C]">
                  <button
                    type="button"
                    onClick={() => setPricingStrategy("MARGIN")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                      pricingStrategy === "MARGIN"
                        ? "bg-white dark:bg-[#2D2D30] text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-500 dark:text-[#9D9D9D]"
                    }`}
                  >
                    % Trên Giá Bán (Margin)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPricingStrategy("MARKUP")}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all ${
                      pricingStrategy === "MARKUP"
                        ? "bg-white dark:bg-[#2D2D30] text-emerald-600 dark:text-emerald-400 shadow-xs"
                        : "text-slate-500 dark:text-[#9D9D9D]"
                    }`}
                  >
                    % Trên Giá Vốn (Markup)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-slate-600 dark:text-[#9D9D9D]">
                      {pricingStrategy === "MARGIN" ? "Lợi Nhuận Mong Muốn (% Giá Bán)" : "Lợi Nhuận Mong Muốn (% Giá Vốn)"}
                    </label>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {targetMarginPercent}%
                    </span>
                  </div>
                  <div className="relative">
                    <Input
                      type="number"
                      value={targetMarginPercent}
                      onChange={(e) => setTargetMarginPercent(e.target.value)}
                      className="pr-8 font-bold"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">%</span>
                  </div>
                  {/* Quick Preset Buttons */}
                  <div className="flex items-center gap-1.5 mt-2">
                    {["15", "20", "25", "30", "35", "40"].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setTargetMarginPercent(p)}
                        className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
                          targetMarginPercent === p
                            ? "bg-emerald-500 text-white border-emerald-500"
                            : "bg-white dark:bg-[#1E1E1E] text-slate-600 dark:text-[#9D9D9D] border-slate-200 dark:border-[#333333] hover:border-slate-300"
                        }`}
                      >
                        {p}%
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-600 dark:text-[#9D9D9D] mb-1 block">
                    Chi Phí Vận Hành & Ads (% Doanh Thu)
                  </label>
                  <div className="relative">
                    <Input
                      type="number"
                      value={operatingCostPercent}
                      onChange={(e) => setOperatingCostPercent(e.target.value)}
                      className="pr-8"
                    />
                    <span className="absolute right-3 top-2.5 text-xs text-slate-400">%</span>
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-[#777] mt-1">
                    Ngân sách marketing, nhân sự kho, đóng gói phân bổ
                  </p>
                </div>
              </div>

              {/* Quy tắc làm tròn */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-[#333333]">
                <span className="text-xs text-slate-600 dark:text-[#9D9D9D]">Quy Tắc Làm Tròn Giá:</span>
                <select
                  value={roundingRule}
                  onChange={(e: any) => setRoundingRule(e.target.value)}
                  className="text-xs bg-white dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333333] rounded-lg px-2.5 py-1 text-slate-900 dark:text-white"
                >
                  <option value="ROUND_1000">Làm tròn đến 1.000 ₫ (vd: 250.000)</option>
                  <option value="ROUND_5000">Làm tròn đến 5.000 ₫ (vd: 255.000)</option>
                  <option value="ROUND_10000">Làm tròn đến 10.000 ₫ (vd: 260.000)</option>
                  <option value="CHARM_9000">Giá tâm lý đuôi 9 (vd: 249.000, 299.000)</option>
                </select>
              </div>
            </div>

          </div>

          {/* CỘT PHẢI: KẾT QUẢ TÍNH TOÁN & DÒNG TIỀN (5 CỘT) */}
          <div className="lg:col-span-5 space-y-5">
            
            {/* THẺ HERO: GIÁ BÁN ĐỀ XUẤT */}
            <div className="bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-cyan-500/10 dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-[#1E1E1E] p-5 rounded-2xl border border-emerald-500/30 dark:border-emerald-500/20 shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-500" />
                  Giá Bán Đề Xuất Cho {selectedChannelObj.label}
                </span>
                <Badge className="text-xs bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold">
                  {selectedChannelObj.badge}
                </Badge>
              </div>

              <div className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight my-2">
                {formatVnd(calculationResult.finalPrice)}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-emerald-500/20">
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-[#9D9D9D]">Lợi Nhuận Ròng Thực Tế:</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    +{formatVnd(calculationResult.netProfit)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-[#9D9D9D]">Biên Lợi Nhuận / Giá Bán:</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {Math.round(calculationResult.actualMarginRate * 1000) / 10}%
                  </div>
                </div>
              </div>
            </div>

            {/* BÓC TÁCH DÒNG TIỀN CHI TIẾT (WATERFALL BREAKDOWN) */}
            <div className="bg-white dark:bg-[#252526] p-4 rounded-xl border border-slate-200 dark:border-[#333333] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#E0E0E0] flex items-center justify-between">
                <span>Bóc Tách Dòng Tiền Trên 1 Sản Phẩm</span>
                <span className="text-[10px] text-slate-400 font-normal">
                  (Chi phí sàn tính trên giá bán)
                </span>
              </h4>

              <div className="space-y-2 text-xs">
                {/* 1. Doanh thu bán */}
                <div className="flex items-center justify-between text-slate-900 dark:text-white font-bold pb-1.5 border-b border-slate-100 dark:border-[#333333]">
                  <span>1. Doanh Thu Bán Ra (Giá Bán)</span>
                  <span>{formatVnd(calculationResult.finalPrice)}</span>
                </div>

                {/* 2. Giá vốn */}
                <div className="flex items-center justify-between text-slate-600 dark:text-[#9D9D9D]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    Giá vốn hàng bán (COGS)
                  </span>
                  <span className="text-red-500 font-semibold">
                    - {formatVnd(calculationResult.baseCost)}
                  </span>
                </div>

                {/* 3. Phí sàn */}
                {calculationResult.channelFees.totalChannelFeeAmount > 0 && (
                  <div className="space-y-1 pl-3 border-l-2 border-orange-500/30">
                    <div className="flex items-center justify-between text-slate-600 dark:text-[#9D9D9D]">
                      <span>Phí sàn TMĐT & Thuế:</span>
                      <span className="text-red-500 font-semibold">
                        - {formatVnd(calculationResult.channelFees.totalChannelFeeAmount)}
                      </span>
                    </div>

                    {calculationResult.channelFees.fixedFeeAmount > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#888] pl-2">
                        <span>• Phí cố định sàn:</span>
                        <span>- {formatVnd(calculationResult.channelFees.fixedFeeAmount)}</span>
                      </div>
                    )}

                    {calculationResult.channelFees.transactionFeeAmount > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#888] pl-2">
                        <span>• Phí xử lý giao dịch:</span>
                        <span>- {formatVnd(calculationResult.channelFees.transactionFeeAmount)}</span>
                      </div>
                    )}

                    {(calculationResult.channelFees.vatAmount > 0 || calculationResult.channelFees.personalTaxAmount > 0) && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#888] pl-2">
                        <span>• Thuế GTGT & TNCN (1.5%):</span>
                        <span>- {formatVnd(calculationResult.channelFees.vatAmount + calculationResult.channelFees.personalTaxAmount)}</span>
                      </div>
                    )}

                    {calculationResult.channelFees.serviceFixedFeeAmount > 0 && (
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#888] pl-2">
                        <span>• Phí PiShip & Dịch vụ hạ tầng:</span>
                        <span>- {formatVnd(calculationResult.channelFees.serviceFixedFeeAmount)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Vận hành */}
                {calculationResult.operatingFees.totalOperatingAmount > 0 && (
                  <div className="flex items-center justify-between text-slate-600 dark:text-[#9D9D9D]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                      Chi phí vận hành & Marketing ({operatingCostPercent}%)
                    </span>
                    <span className="text-red-500 font-semibold">
                      - {formatVnd(calculationResult.operatingFees.totalOperatingAmount)}
                    </span>
                  </div>
                )}

                {/* 5. Lợi nhuận ròng còn lại */}
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-bold pt-2 border-t border-slate-200 dark:border-[#333333]">
                  <span>= Lợi Nhuận Ròng (Net Profit)</span>
                  <span>+{formatVnd(calculationResult.netProfit)}</span>
                </div>
              </div>
            </div>

            {/* BẢNG SO SÁNH MA TRẬN ĐA KÊNH */}
            <div className="bg-slate-50 dark:bg-[#252526] p-4 rounded-xl border border-slate-200 dark:border-[#333333] space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#E0E0E0] flex items-center justify-between">
                <span>Ma Trận Giá Bán Đa Kênh</span>
                <span className="text-[10px] text-emerald-500 font-semibold">Cùng biên lợi nhuận {targetMarginPercent}%</span>
              </h4>

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {channelComparison.map((item, idx) => {
                  const isCurrent = item.channel === selectedChannelObj.id && item.subType === selectedChannelObj.subType;
                  const channelInfo = CHANNELS.find((c) => c.id === item.channel && c.subType === item.subType);
                  return (
                    <div
                      key={idx}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                        isCurrent
                          ? "bg-emerald-500/10 border-emerald-500/40 text-slate-900 dark:text-white font-semibold"
                          : "bg-white dark:bg-[#1E1E1E] border-slate-200/80 dark:border-[#333333] text-slate-700 dark:text-[#C0C0C0]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>{channelInfo?.label || item.channel}</span>
                        {isCurrent && (
                          <Badge className="text-[9px] bg-emerald-500/20 text-emerald-600 border-none px-1 py-0">
                            Đang chọn
                          </Badge>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatVnd(item.finalPrice)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="pt-2 flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="flex-1 text-xs py-5"
              >
                Đóng
              </Button>
              <Button
                type="button"
                onClick={handleApply}
                className="flex-2 text-xs py-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                Áp Dụng Mức Giá Này Cho Sản Phẩm
              </Button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
