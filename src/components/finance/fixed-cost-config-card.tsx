"use client";

import React, { useState, useEffect } from "react";
import useSWR from "swr";
import {
  Building2,
  Users,
  Zap,
  Warehouse,
  Boxes,
  Save,
  Check,
  TrendingUp,
  HelpCircle,
  Sparkles,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatThousandDots, parseThousandDots } from "@/lib/utils";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface FixedCostConfigCardProps {
  companyId: string;
  canEdit: boolean;
}

export function FixedCostConfigCard({ companyId, canEdit }: FixedCostConfigCardProps) {
  const { data, mutate, isLoading } = useSWR(`/api/finance/fixed-costs`, fetcher);

  const [rentCost, setRentCost] = useState<string>("0");
  const [payrollCost, setPayrollCost] = useState<string>("0");
  const [utilitiesCost, setUtilitiesCost] = useState<string>("0");
  const [warehouseCost, setWarehouseCost] = useState<string>("0");
  const [otherCost, setOtherCost] = useState<string>("0");
  const [estimatedMonthlySales, setEstimatedMonthlySales] = useState<string>("1000");
  const [notes, setNotes] = useState<string>("");

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (data?.config) {
      setRentCost(String(data.config.rentCost || 0));
      setPayrollCost(String(data.config.payrollCost || 0));
      setUtilitiesCost(String(data.config.utilitiesCost || 0));
      setWarehouseCost(String(data.config.warehouseCost || 0));
      setOtherCost(String(data.config.otherCost || 0));
      setEstimatedMonthlySales(String(data.config.estimatedMonthlySales || 1000));
      setNotes(data.config.notes || "");
    }
  }, [data]);

  const numRent = parseFloat(rentCost) || 0;
  const numPayroll = parseFloat(payrollCost) || 0;
  const numUtilities = parseFloat(utilitiesCost) || 0;
  const numWarehouse = parseFloat(warehouseCost) || 0;
  const numOther = parseFloat(otherCost) || 0;
  const numSales = Math.max(1, parseInt(estimatedMonthlySales) || 1000);

  const totalFixedMonthly = numRent + numPayroll + numUtilities + numWarehouse + numOther;
  const unitFixedCost = Math.round(totalFixedMonthly / numSales);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    setIsSaving(true);
    setErrorMsg("");
    setSaveSuccess(false);

    try {
      const res = await fetch("/api/finance/fixed-costs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rentCost: numRent,
          payrollCost: numPayroll,
          utilitiesCost: numUtilities,
          warehouseCost: numWarehouse,
          otherCost: numOther,
          estimatedMonthlySales: numSales,
          notes,
        }),
      });

      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Lỗi lưu cấu hình chi phí");

      setSaveSuccess(true);
      await mutate();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const formatVND = (num: number) => num.toLocaleString("vi-VN") + " ₫";

  return (
    <Card className="border border-slate-200/80 dark:border-[#333333] bg-white dark:bg-[#1E1E1E] shadow-sm rounded-2xl overflow-hidden">
      <CardContent className="p-5 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-[#2C2C2C] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Cấu Hình Chi Phí Vận Hành Cố Định (Fixed Operating Expenses)
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1">
              Nhập các chi phí duy trì hàng tháng (mặt bằng, nhân sự, điện nước, kho bãi) để hệ thống tự động phân bổ vào Giá Bán Gợi Ý cho kênh Cửa hàng (POS) & Website.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
              <Sparkles className="h-3 w-3 mr-1 text-indigo-500" />
              Định vị giá POS & Web
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Inputs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. Tiền thuê mặt bằng */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#252528] border border-slate-200/60 dark:border-[#333333]">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Tiền thuê mặt bằng / cửa hàng
                </span>
                <span className="text-[10px] text-slate-400">VNĐ/tháng</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(rentCost)}
                onChange={(e) => setRentCost(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="0"
              />
              <p className="text-[10px] text-slate-400">{formatVND(numRent)}</p>
            </div>

            {/* 2. Tiền lương nhân sự */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#252528] border border-slate-200/60 dark:border-[#333333]">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Tiền lương nhân sự (bán hàng/kho)
                </span>
                <span className="text-[10px] text-slate-400">VNĐ/tháng</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(payrollCost)}
                onChange={(e) => setPayrollCost(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="0"
              />
              <p className="text-[10px] text-slate-400">{formatVND(numPayroll)}</p>
            </div>

            {/* 3. Tiền thuê kho bãi */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#252528] border border-slate-200/60 dark:border-[#333333]">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Warehouse className="h-4 w-4 text-amber-600 dark:text-amber-400" /> Tiền thuê kho bãi lưu trữ
                </span>
                <span className="text-[10px] text-slate-400">VNĐ/tháng</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(warehouseCost)}
                onChange={(e) => setWarehouseCost(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="0"
              />
              <p className="text-[10px] text-slate-400">{formatVND(numWarehouse)}</p>
            </div>

            {/* 4. Tiền điện nước, mạng */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#252528] border border-slate-200/60 dark:border-[#333333]">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-orange-500" /> Tiền điện, nước, internet
                </span>
                <span className="text-[10px] text-slate-400">VNĐ/tháng</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(utilitiesCost)}
                onChange={(e) => setUtilitiesCost(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="0"
              />
              <p className="text-[10px] text-slate-400">{formatVND(numUtilities)}</p>
            </div>

            {/* 5. Chi phí cố định khác */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#252528] border border-slate-200/60 dark:border-[#333333]">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Boxes className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Chi phí duy trì cố định khác
                </span>
                <span className="text-[10px] text-slate-400">VNĐ/tháng</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(otherCost)}
                onChange={(e) => setOtherCost(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="0"
              />
              <p className="text-[10px] text-slate-400">{formatVND(numOther)}</p>
            </div>

            {/* 6. Sản lượng bán dự kiến hàng tháng */}
            <div className="space-y-1.5 p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40">
              <label className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Sản lượng bán dự kiến / tháng
                </span>
                <span className="text-[10px] text-indigo-500 font-bold">Cái / Sản phẩm</span>
              </label>
              <Input
                type="text"
                inputMode="numeric"
                value={formatThousandDots(estimatedMonthlySales)}
                onChange={(e) => setEstimatedMonthlySales(parseThousandDots(e.target.value))}
                disabled={!canEdit || isSaving}
                className="h-9 text-xs font-mono font-bold dark:bg-[#18181B]"
                placeholder="1.000"
              />
              <p className="text-[10px] text-indigo-600 dark:text-indigo-400">
                Chia đều chi phí cố định cho {numSales.toLocaleString("vi-VN")} sản phẩm
              </p>
            </div>
          </div>

          {/* Allocation Calculation Summary Bar */}
          <div className="p-4 rounded-xl bg-slate-900 text-white dark:bg-[#141416] dark:border dark:border-neutral-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                <Building2 className="h-5 w-5 text-indigo-300" />
              </div>
              <div>
                <div className="text-xs text-slate-400">Tổng chi phí vận hành cố định hàng tháng:</div>
                <div className="text-lg font-black tracking-tight text-white font-mono">
                  {formatVND(totalFixedMonthly)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 border-t md:border-t-0 md:border-l border-white/10 pt-3 md:pt-0 md:pl-6">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                <Sparkles className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  Phân bổ chi phí cố định trên mỗi sản phẩm:
                  <Info className="h-3 w-3 text-slate-400" />
                </div>
                <div className="text-xl font-black text-emerald-400 font-mono">
                  +{formatVND(unitFixedCost)} <span className="text-xs font-normal text-slate-300">/ cái</span>
                </div>
              </div>
            </div>

            {canEdit && (
              <div className="flex items-center gap-2 pt-2 md:pt-0">
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs h-9 px-4 shrink-0"
                >
                  {isSaving ? (
                    "Đang lưu..."
                  ) : saveSuccess ? (
                    <span className="flex items-center gap-1.5">
                      <Check className="h-4 w-4 text-emerald-300" /> Đã lưu
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <Save className="h-4 w-4" /> Lưu cấu hình
                    </span>
                  )}
                </Button>
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{errorMsg}</p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
