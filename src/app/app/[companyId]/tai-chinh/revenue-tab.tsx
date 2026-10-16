"use client";

import React, { useState, useMemo } from "react";
import useSWR from "swr";
import {
  TrendingUp,
  DollarSign,
  Package,
  Store as StoreIcon,
  ShoppingCart,
  Download,
  Filter,
  BarChart3,
  Globe,
  Share2,
  Smartphone,
  Layers,
  ArrowUpRight,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

const CHANNEL_CONFIG: Record<string, { label: string; bg: string; text: string; border: string; icon: any }> = {
  POS_STORE: {
    label: "Tại quầy (POS)",
    bg: "bg-blue-50 dark:bg-blue-950/40",
    text: "text-blue-700 dark:text-blue-400",
    border: "border-blue-200 dark:border-blue-800",
    icon: StoreIcon,
  },
  SHOPEE: {
    label: "Shopee",
    bg: "bg-orange-50 dark:bg-orange-950/40",
    text: "text-orange-600 dark:text-orange-400",
    border: "border-orange-200 dark:border-orange-800",
    icon: ShoppingCart,
  },
  TIKTOK_SHOP: {
    label: "TikTok Shop",
    bg: "bg-zinc-100 dark:bg-zinc-800",
    text: "text-zinc-900 dark:text-zinc-100",
    border: "border-zinc-300 dark:border-zinc-700",
    icon: Smartphone,
  },
  LAZADA: {
    label: "Lazada",
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    text: "text-indigo-600 dark:text-indigo-400",
    border: "border-indigo-200 dark:border-indigo-800",
    icon: Globe,
  },
  WEBSITE: {
    label: "Website",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-200 dark:border-emerald-800",
    icon: Globe,
  },
  FACEBOOK: {
    label: "Facebook / COD",
    bg: "bg-sky-50 dark:bg-sky-950/40",
    text: "text-sky-700 dark:text-sky-400",
    border: "border-sky-200 dark:border-sky-800",
    icon: Share2,
  },
  ZALO: {
    label: "Zalo / COD",
    bg: "bg-teal-50 dark:bg-teal-950/40",
    text: "text-teal-700 dark:text-teal-400",
    border: "border-teal-200 dark:border-teal-800",
    icon: Share2,
  },
  MANUAL_OTHER: {
    label: "Kênh khác",
    bg: "bg-slate-50 dark:bg-slate-800",
    text: "text-slate-700 dark:text-slate-300",
    border: "border-slate-200 dark:border-slate-700",
    icon: Layers,
  },
};

interface RevenueTabProps {
  companyId: string;
  canEdit: boolean;
}

export function RevenueTab({ companyId }: RevenueTabProps) {
  const [dateRangeFilter, setDateRangeFilter] = useState<"TODAY" | "7DAYS" | "THIS_MONTH" | "LAST_MONTH" | "ALL">("THIS_MONTH");
  const [selectedChannel, setSelectedChannel] = useState<string>("ALL");
  const [selectedStore, setSelectedStore] = useState<string>("ALL");

  // Compute fromDate & toDate
  const dateParams = useMemo(() => {
    const now = new Date();
    if (dateRangeFilter === "TODAY") {
      const today = now.toISOString().slice(0, 10);
      return { fromDate: today, toDate: today };
    }
    if (dateRangeFilter === "7DAYS") {
      const past = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      return { fromDate: past.toISOString().slice(0, 10), toDate: now.toISOString().slice(0, 10) };
    }
    if (dateRangeFilter === "THIS_MONTH") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
      return { fromDate: start, toDate: end };
    }
    if (dateRangeFilter === "LAST_MONTH") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
      const end = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
      return { fromDate: start, toDate: end };
    }
    return { fromDate: "", toDate: "" };
  }, [dateRangeFilter]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedChannel !== "ALL") params.append("channel", selectedChannel);
    if (selectedStore !== "ALL") params.append("storeId", selectedStore);
    if (dateParams.fromDate) params.append("fromDate", dateParams.fromDate);
    if (dateParams.toDate) params.append("toDate", dateParams.toDate);
    return params.toString();
  }, [selectedChannel, selectedStore, dateParams]);

  const { data: summaryData, isLoading } = useSWR(
    `/api/revenue/summary?${queryString}`,
    fetcher
  );

  const { data: stores } = useSWR<any[]>("/api/stores", fetcher);

  const channelBreakdown = summaryData?.channelBreakdown || [];
  const storeBreakdown = summaryData?.storeBreakdown || [];
  const dailyTrend = summaryData?.dailyTrend || [];

  // Export summary report
  const handleExportReport = () => {
    if (!dailyTrend || dailyTrend.length === 0) return;
    const headers = ["Ngày", "Tổng GMV (Khách trả)", "Doanh thu Tiền về ví", "Số đơn hàng"];
    const rows = dailyTrend.map((d: any) => [
      d.date,
      d.revenue,
      d.payout,
      d.orderCount,
    ]);
    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((e: any[]) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Bao_cao_doanh_thu_${dateRangeFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Date Filter & Channel Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Date Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 dark:bg-[#252526] p-1.5 rounded-2xl w-fit border border-slate-200/60 dark:border-[#333333]">
          {[
            { key: "TODAY", label: "Hôm nay" },
            { key: "7DAYS", label: "7 ngày qua" },
            { key: "THIS_MONTH", label: "Tháng này" },
            { key: "LAST_MONTH", label: "Tháng trước" },
            { key: "ALL", label: "Toàn thời gian" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setDateRangeFilter(tab.key as any)}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200",
                dateRangeFilter === tab.key
                  ? "bg-white text-slate-900 shadow-sm dark:bg-[#333333] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Buttons and Store Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Channel Filter */}
          <select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            aria-label="Lọc theo kênh bán hàng"
            className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
          >
            <option value="ALL">Tất cả kênh</option>
            <option value="POS_STORE">Bán tại quầy (POS)</option>
            <option value="SHOPEE">Shopee</option>
            <option value="TIKTOK_SHOP">TikTok Shop</option>
            <option value="WEBSITE">Website</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="ZALO">Zalo</option>
          </select>

          {/* Store Filter */}
          {stores && stores.length > 0 && (
            <select
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              aria-label="Lọc theo cửa hàng"
              className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
            >
              <option value="ALL">Tất cả cửa hàng</option>
              {stores.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportReport}
            className="h-9 gap-1.5 border-slate-300 dark:border-[#333333] text-xs font-medium"
          >
            <Download className="h-4 w-4" />
            <span>Xuất Excel</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng GMV */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Tổng GMV (Khách thanh toán)
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summaryData?.totalGMV || summaryData?.totalRevenue || 0)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
              Tổng tiền sản phẩm sau chiết khấu + ship
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Doanh thu Tiền về ví */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Doanh thu Tiền về ví (Net Payout)
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatVND(summaryData?.totalPayout || summaryData?.totalRevenue || 0)}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <Info className="h-3 w-3 text-emerald-500" />
              <span>Thực tế vào ví (Đã trừ phí sàn)</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Lợi nhuận gộp */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Lợi nhuận gộp ước tính
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
              <BarChart3 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summaryData?.grossProfit || 0)}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-300">
              <span>Tỷ suất lợi nhuận: {summaryData?.profitMargin || 0}%</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Tổng số đơn hàng */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
              Tổng số đơn hàng
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-[#2A2A2A] dark:text-white">
              <Package className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {summaryData?.totalOrders || 0}{" "}
              <span className="text-sm font-normal text-slate-500">đơn</span>
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
              Giá trị TB/đơn: {formatVND(summaryData?.averageOrderValue || 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Channel Proportion Breakdown Bar */}
      {channelBreakdown.length > 0 && (
        <Card className="border border-slate-200/80 bg-white dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Phân bổ Doanh thu theo Kênh bán hàng</span>
              <span className="text-xs font-normal text-slate-500">Tỷ trọng GMV</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-[#2C2C2C] flex overflow-hidden">
              {channelBreakdown.map((item: any) => {
                const widthPercent = Math.max(item.percentage, 2);
                let barColor = "bg-slate-400";
                if (item.channel === "SHOPEE") barColor = "bg-orange-500";
                else if (item.channel === "TIKTOK_SHOP") barColor = "bg-zinc-800 dark:bg-zinc-200";
                else if (item.channel === "POS_STORE") barColor = "bg-blue-600";
                else if (item.channel === "WEBSITE") barColor = "bg-emerald-500";
                else if (item.channel === "FACEBOOK") barColor = "bg-sky-500";
                else if (item.channel === "ZALO") barColor = "bg-teal-500";

                return (
                  <div
                    key={item.channel}
                    style={{ width: `${widthPercent}%` }}
                    className={cn(barColor, "transition-all duration-300")}
                    title={`${item.channel}: ${item.percentage}%`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
              {channelBreakdown.map((item: any) => {
                const config = CHANNEL_CONFIG[item.channel] || {
                  label: item.channel,
                  bg: "bg-slate-50",
                  text: "text-slate-700",
                  border: "border-slate-200",
                  icon: Layers,
                };
                const Icon = config.icon;
                return (
                  <div
                    key={item.channel}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-100 dark:border-[#2C2C2C] bg-slate-50/50 dark:bg-[#252526]/50"
                  >
                    <div className={cn("p-2 rounded-lg border", config.bg, config.text, config.border)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-neutral-200 truncate">
                        {config.label}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {formatVND(item.revenue)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Tiền về: {formatVND(item.payout)} ({item.percentage}%)
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Daily Trend & Store Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Daily Trend */}
        <Card className="border border-slate-200/80 bg-white dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Xu hướng Doanh thu theo Ngày</span>
              <span className="text-xs font-normal text-slate-500">So sánh GMV & Tiền về ví</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dailyTrend.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Chưa có dữ liệu xu hướng ngày trong khoảng thời gian này.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {dailyTrend.map((d: any) => (
                  <div
                    key={d.date}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-[#2C2C2C] bg-slate-50/50 dark:bg-[#252526]/40 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {d.date}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {d.orderCount} đơn hàng
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {formatVND(d.revenue)}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Tiền về: {formatVND(d.payout)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Store Breakdown */}
        <Card className="border border-slate-200/80 bg-white dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span>Doanh thu theo Chi nhánh / Cửa hàng</span>
              <span className="text-xs font-normal text-slate-500">Hiệu quả từng điểm bán</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {storeBreakdown.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Chưa có dữ liệu cửa hàng trong khoảng thời gian này.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                {storeBreakdown.map((s: any) => (
                  <div
                    key={s.storeId}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-[#2C2C2C] bg-slate-50/50 dark:bg-[#252526]/40 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <StoreIcon className="h-4 w-4 text-slate-500" />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {s.storeName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.count} đơn hàng ({s.percentage}%)
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {formatVND(s.revenue)}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Tiền về: {formatVND(s.payout)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
