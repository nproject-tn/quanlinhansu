"use client";

import React, { useState, useEffect } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useNotifications } from "@/components/notifications/notification-center";
import { cn, formatThousandDots, parseThousandNumber } from "@/lib/utils";
import {
  Settings2,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Store,
  Globe,
  X,
  Percent,
  DollarSign,
  HelpCircle,
} from "lucide-react";

interface ChannelFeeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function ChannelFeeConfigModal({ isOpen, onClose, onSaved }: ChannelFeeConfigModalProps) {
  const { notify } = useNotifications();
  const { data, mutate, isLoading } = useSWR(isOpen ? "/api/channel-fee-configs" : null, fetcher);

  const [activeTab, setActiveTab] = useState<"shopee-mall" | "shopee-standard" | "pos" | "online">("shopee-mall");
  const [configs, setConfigs] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (data?.configs) {
      setConfigs(data.configs);
    }
  }, [data]);

  if (!isOpen) return null;

  const getConfig = (channel: string, subType = "STANDARD") => {
    return (
      configs.find((c) => c.channel === channel && c.subType === subType) || {
        channel,
        subType,
        vatRate: 0.01,
        personalTaxRate: 0.005,
        transactionFeeRate: channel === "SHOPEE" ? 0.06 : 0,
        fixedFeeRate: channel === "SHOPEE" ? (subType === "MALL" ? 0.18 : 0.16) : 0,
        affiliateFeeRate: 0,
        voucherExtraFeeRate: 0,
        piShipFee: channel === "SHOPEE" ? 2700 : 0,
        infrastructureFee: channel === "SHOPEE" ? 3000 : 0,
        hasPiShip: channel === "SHOPEE",
        taxDeductedByPlatform: channel === "SHOPEE" || channel === "TIKTOK_SHOP",
        isActive: true,
      }
    );
  };

  const updateConfigField = (channel: string, subType: string, field: string, val: any) => {
    setConfigs((prev) => {
      const idx = prev.findIndex((c) => c.channel === channel && c.subType === subType);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], [field]: val };
        return updated;
      } else {
        const base = getConfig(channel, subType);
        return [...prev, { ...base, [field]: val }];
      }
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/channel-fee-configs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ configs }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Lỗi lưu cấu hình");

      notify({
        title: "Thành công",
        body: "Đã cập nhật cấu hình phí sàn & thuế doanh thu tiền về!",
        tone: "success",
      });
      mutate();
      onSaved?.();
      onClose();
    } catch (err: any) {
      notify({
        title: "Lỗi",
        body: err.message,
        tone: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/channel-fee-configs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetToDefault: true }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Lỗi khôi phục cấu hình");

      notify({
        title: "Đã khôi phục",
        body: "Đã đưa tất cả tỷ lệ phí sàn & thuế về giá trị mặc định chuẩn!",
        tone: "success",
      });
      if (resData.configs) setConfigs(resData.configs);
      mutate();
      onSaved?.();
    } catch (err: any) {
      notify({
        title: "Lỗi",
        body: err.message,
        tone: "error",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const mallCfg = getConfig("SHOPEE", "MALL");
  const stdCfg = getConfig("SHOPEE", "STANDARD");
  const posCfg = getConfig("POS_STORE", "STANDARD");
  const webCfg = getConfig("WEBSITE", "STANDARD");

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1E1E1E] dark:border dark:border-[#333333]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#333333]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#2A2A2A] text-slate-800 dark:text-white shadow-sm">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cấu hình Phí sàn & Thuế (Doanh thu tiền về)
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Tự động tính toán số tiền thực nhận (Net Payout) sau khi trừ phí sàn, phí vận chuyển và thuế.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#2C2C2C] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-500">Đang tải cấu hình phí sàn...</div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Custom Tab Bar */}
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-[#2A2A2A] rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("shopee-mall")}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all",
                  activeTab === "shopee-mall"
                    ? "bg-white text-slate-900 dark:bg-[#1E1E1E] dark:text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <ShoppingBag className="h-3.5 w-3.5 text-red-500" />
                <span>Shopee Mall</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("shopee-standard")}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all",
                  activeTab === "shopee-standard"
                    ? "bg-white text-slate-900 dark:bg-[#1E1E1E] dark:text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <ShoppingBag className="h-3.5 w-3.5 text-orange-500" />
                <span>Shopee Thường</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("pos")}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all",
                  activeTab === "pos"
                    ? "bg-white text-slate-900 dark:bg-[#1E1E1E] dark:text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <Store className="h-3.5 w-3.5 text-blue-500" />
                <span>Tại quầy (POS)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("online")}
                className={cn(
                  "flex items-center justify-center gap-1.5 py-2 rounded-lg transition-all",
                  activeTab === "online"
                    ? "bg-white text-slate-900 dark:bg-[#1E1E1E] dark:text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                )}
              >
                <Globe className="h-3.5 w-3.5 text-emerald-500" />
                <span>Web / MXH</span>
              </button>
            </div>

            {/* TAB 1: SHOPEE MALL */}
            {activeTab === "shopee-mall" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="rounded-xl border border-red-200/70 bg-red-50/30 dark:border-red-900/30 dark:bg-red-950/10 p-3 text-xs text-red-900 dark:text-red-300">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-red-600" />
                    <span>Gian hàng chính hãng Shopee Mall</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-85 leading-relaxed">
                    Cơ sở tính phí & thuế: <strong>Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop</strong>.
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí cố định (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(mallCfg.fixedFeeRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "fixedFeeRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định Shopee Mall: 18%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí xử lý giao dịch (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(mallCfg.transactionFeeRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "transactionFeeRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 6%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế GTGT (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(mallCfg.vatRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "vatRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 1%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế TNCN (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(mallCfg.personalTaxRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "personalTaxRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 0.5%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí Dịch Vụ (Hạ tầng) (VNĐ/đơn)</label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={formatThousandDots(mallCfg.infrastructureFee)}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "infrastructureFee", parseThousandNumber(e.target.value))}
                        className="h-9 pr-10 text-xs font-mono"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">VNĐ</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 3.000đ</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí dịch vụ PiShip (VNĐ/đơn)</label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={formatThousandDots(mallCfg.piShipFee)}
                        disabled={!mallCfg.hasPiShip}
                        onChange={(e) => updateConfigField("SHOPEE", "MALL", "piShipFee", parseThousandNumber(e.target.value))}
                        className="h-9 pr-10 text-xs font-mono"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">VNĐ</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 2.700đ</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#333333] p-3.5 bg-slate-50/50 dark:bg-[#1E1E1E]">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Tham gia gói PiShip của Shopee</div>
                    <div className="text-[11px] text-slate-500">
                      Nếu tắt, hệ thống sẽ tính theo phí ship người bán chịu thay vì phí PiShip 2.700đ.
                    </div>
                  </div>
                  <Switch
                    checked={mallCfg.hasPiShip}
                    onCheckedChange={(checked) => updateConfigField("SHOPEE", "MALL", "hasPiShip", checked)}
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#333333] p-3.5 bg-slate-50/50 dark:bg-[#1E1E1E]">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Ủy quyền cho Shopee khấu trừ thuế khi thanh toán</span>
                      <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-semibold", mallCfg.taxDeductedByPlatform ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300")}>
                        {mallCfg.taxDeductedByPlatform ? "Sàn tự trừ thuế" : "Nhà bán tự đóng thuế"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {mallCfg.taxDeductedByPlatform
                        ? "Shopee sẽ trừ Thuế GTGT 1% & TNCN 0.5% vào tiền về ví (Sheet Doanh thu, Cột 33 & 34 có số tiền cụ thể)."
                        : "Shopee không trừ thuế vào tiền về ví (Cột 33 & 34 là 0). Doanh nghiệp tự kê khai và nộp thuế theo bảng kê tại tab Thuế."}
                    </div>
                  </div>
                  <Switch
                    checked={mallCfg.taxDeductedByPlatform ?? true}
                    onCheckedChange={(checked) => updateConfigField("SHOPEE", "MALL", "taxDeductedByPlatform", checked)}
                  />
                </div>
              </div>
            )}

            {/* TAB 2: SHOPEE STANDARD */}
            {activeTab === "shopee-standard" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="rounded-xl border border-orange-200/70 bg-orange-50/30 dark:border-orange-900/30 dark:bg-orange-950/10 p-3 text-xs text-orange-900 dark:text-orange-300">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShoppingBag className="h-4 w-4 text-orange-600" />
                    <span>Shopee Thường / Shop Yêu Thích / Yêu Thích+</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-85 leading-relaxed">
                    Cơ sở tính phí & thuế: <strong>Tổng tiền sản phẩm - Trợ giá / Mã giảm giá của shop</strong>.
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí cố định (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(stdCfg.fixedFeeRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "fixedFeeRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định Shopee Thường: 16%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí xử lý giao dịch (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(stdCfg.transactionFeeRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "transactionFeeRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 6%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế GTGT (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(stdCfg.vatRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "vatRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 1%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế TNCN (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(stdCfg.personalTaxRate * 1000) / 10}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "personalTaxRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 0.5%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí Dịch Vụ (Hạ tầng) (VNĐ/đơn)</label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={formatThousandDots(stdCfg.infrastructureFee)}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "infrastructureFee", parseThousandNumber(e.target.value))}
                        className="h-9 pr-10 text-xs font-mono"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">VNĐ</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 3.000đ</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Phí dịch vụ PiShip (VNĐ/đơn)</label>
                    <div className="relative">
                      <Input
                        type="text"
                        inputMode="numeric"
                        value={formatThousandDots(stdCfg.piShipFee)}
                        disabled={!stdCfg.hasPiShip}
                        onChange={(e) => updateConfigField("SHOPEE", "STANDARD", "piShipFee", parseThousandNumber(e.target.value))}
                        className="h-9 pr-10 text-xs font-mono"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">VNĐ</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 2.700đ</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#333333] p-3.5 bg-slate-50/50 dark:bg-[#1E1E1E]">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Tham gia gói PiShip của Shopee</div>
                    <div className="text-[11px] text-slate-500">
                      Nếu tắt, hệ thống sẽ tính theo phí ship người bán chịu thay vì phí PiShip 2.700đ.
                    </div>
                  </div>
                  <Switch
                    checked={stdCfg.hasPiShip}
                    onCheckedChange={(checked) => updateConfigField("SHOPEE", "STANDARD", "hasPiShip", checked)}
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-[#333333] p-3.5 bg-slate-50/50 dark:bg-[#1E1E1E]">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Ủy quyền cho Shopee khấu trừ thuế khi thanh toán</span>
                      <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-semibold", stdCfg.taxDeductedByPlatform ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300")}>
                        {stdCfg.taxDeductedByPlatform ? "Sàn tự trừ thuế" : "Nhà bán tự đóng thuế"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {stdCfg.taxDeductedByPlatform
                        ? "Shopee sẽ trừ Thuế GTGT 1% & TNCN 0.5% vào tiền về ví (Sheet Doanh thu, Cột 33 & 34 có số tiền cụ thể)."
                        : "Shopee không trừ thuế vào tiền về ví (Cột 33 & 34 là 0). Doanh nghiệp tự kê khai và nộp thuế theo bảng kê tại tab Thuế."}
                    </div>
                  </div>
                  <Switch
                    checked={stdCfg.taxDeductedByPlatform ?? true}
                    onCheckedChange={(checked) => updateConfigField("SHOPEE", "STANDARD", "taxDeductedByPlatform", checked)}
                  />
                </div>
              </div>
            )}

            {/* TAB 3: POS STORE */}
            {activeTab === "pos" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="rounded-xl border border-blue-200/70 bg-blue-50/30 dark:border-blue-900/30 dark:bg-blue-950/10 p-3 text-xs text-blue-900 dark:text-blue-300">
                  <div className="font-bold flex items-center gap-1.5">
                    <Store className="h-4 w-4 text-blue-600" />
                    <span>Bán lẻ trực tiếp tại cửa hàng (POS)</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-85 leading-relaxed">
                    Không mất phí sàn (Phí sàn = 0đ). Cơ sở tính thuế: <strong>Tổng tiền khách thanh toán</strong>.
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế GTGT (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(posCfg.vatRate * 1000) / 10}
                        onChange={(e) => updateConfigField("POS_STORE", "STANDARD", "vatRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 1%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế TNCN (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(posCfg.personalTaxRate * 1000) / 10}
                        onChange={(e) => updateConfigField("POS_STORE", "STANDARD", "personalTaxRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 0.5%</p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: ONLINE & SOCIAL */}
            {activeTab === "online" && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 dark:border-emerald-900/30 dark:bg-emerald-950/10 p-3 text-xs text-emerald-900 dark:text-emerald-300">
                  <div className="font-bold flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-emerald-600" />
                    <span>Website & Mạng Xã Hội (Facebook, Instagram, Zalo)</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-85 leading-relaxed">
                    Không mất phí sàn (Phí sàn = 0đ). Cơ sở tính thuế: <strong>Tổng tiền khách thanh toán</strong>.
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế GTGT (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(webCfg.vatRate * 1000) / 10}
                        onChange={(e) => updateConfigField("WEBSITE", "STANDARD", "vatRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 1%</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-800 dark:text-neutral-200">Thuế TNCN (%)</label>
                    <div className="relative">
                      <Input
                        type="number"
                        step="0.1"
                        value={Math.round(webCfg.personalTaxRate * 1000) / 10}
                        onChange={(e) => updateConfigField("WEBSITE", "STANDARD", "personalTaxRate", parseFloat(e.target.value) / 100 || 0)}
                        className="h-9 pr-7 text-xs"
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">%</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Mặc định: 0.5%</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-[#333333] pt-4 mt-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={isResetting || isSaving}
            className="h-9 gap-1.5 text-xs text-slate-600 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isResetting ? "Đang đặt lại..." : "Khôi phục mặc định"}</span>
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-9 text-xs"
            >
              Đóng
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaving || isResetting}
              className="h-9 gap-1.5 text-xs bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 shadow-sm"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{isSaving ? "Đang lưu..." : "Lưu cấu hình"}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
