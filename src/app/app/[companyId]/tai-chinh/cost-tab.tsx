"use client";

import React, { useState } from "react";
import useSWR from "swr";
import {
  Receipt,
  Download,
  Filter,
  Package,
  ShoppingBag,
  Percent,
  TrendingDown,
  ArrowUpRight,
  Store,
  Globe,
  Share2,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { FixedCostConfigCard } from "@/components/finance/fixed-cost-config-card";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

const CHANNEL_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  POS_STORE: { label: "Tại quầy (POS)", icon: Store, color: "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800" },
  SHOPEE: { label: "Shopee", icon: ShoppingBag, color: "text-orange-600 bg-orange-50 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800" },
  TIKTOK_SHOP: { label: "TikTok Shop", icon: Smartphone, color: "text-zinc-800 bg-zinc-100 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700" },
  LAZADA: { label: "Lazada", icon: Globe, color: "text-indigo-600 bg-indigo-50 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800" },
  WEBSITE: { label: "Website", icon: Globe, color: "text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" },
  FACEBOOK: { label: "Facebook", icon: Share2, color: "text-sky-600 bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800" },
  ZALO: { label: "Zalo", icon: Share2, color: "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800" },
};

interface CostTabProps {
  companyId: string;
  canEdit: boolean;
}

export function CostTab({ companyId, canEdit = true }: CostTabProps) {
  const [dateFilter, setDateFilter] = useState<"THIS_MONTH" | "LAST_MONTH" | "7DAYS" | "ALL">("THIS_MONTH");
  const [selectedChannel, setSelectedChannel] = useState<string>("ALL");
  const [costType, setCostType] = useState<"ALL" | "COGS" | "PLATFORM_FEE" | "DISCOUNT">("ALL");
  const [page, setPage] = useState<number>(1);

  // Compute dates based on dateFilter
  const now = new Date();
  let fromDate = "";
  let toDate = "";
  if (dateFilter === "THIS_MONTH") {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    fromDate = firstDay.toISOString();
  } else if (dateFilter === "LAST_MONTH") {
    const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    fromDate = firstDay.toISOString();
    toDate = lastDay.toISOString();
  } else if (dateFilter === "7DAYS") {
    const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    fromDate = d.toISOString();
  }

  const queryParams = new URLSearchParams();
  if (fromDate) queryParams.set("fromDate", fromDate);
  if (toDate) queryParams.set("toDate", toDate);
  if (selectedChannel !== "ALL") queryParams.set("channel", selectedChannel);
  if (costType !== "ALL") queryParams.set("costType", costType);
  queryParams.set("page", page.toString());
  queryParams.set("limit", "25");

  const { data, isLoading } = useSWR(
    `/api/finance/cost-summary?${queryParams.toString()}`,
    fetcher
  );

  const summary = data?.summary || {
    totalGMV: 0,
    totalExpense: 0,
    totalCOGS: 0,
    totalPlatformFee: 0,
    fixedFeeTotal: 0,
    paymentFeeTotal: 0,
    infraFeeTotal: 0,
    totalDiscounts: 0,
    totalShipping: 0,
    overallCostRatio: 0,
    totalOrdersCount: 0,
  };

  const channelBreakdown = data?.channelBreakdown || [];
  const orders = data?.orders || [];
  const pagination = data?.pagination || { total: 0, page: 1, limit: 25, totalPages: 1 };

  // Export CSV
  const handleExportCSV = () => {
    if (!orders || orders.length === 0) return;
    const headers = [
      "Mã đơn hàng",
      "Kênh",
      "Ngày đặt",
      "GMV",
      "Giá vốn (COGS)",
      "Phí sàn",
      "Phí cố định",
      "Phí giao dịch",
      "Phí dịch vụ/PiShip",
      "Chiết khấu shop",
      "Tổng chi phí",
      "Tỷ lệ chi phí (%)",
      "Lợi nhuận gộp",
    ];
    const rows = orders.map((o: any) => [
      o.code,
      CHANNEL_CONFIG[o.channel]?.label || o.channel,
      new Date(o.orderDate).toLocaleDateString("vi-VN"),
      o.finalAmount,
      o.orderCOGS,
      o.platformFee,
      o.fixedFee,
      o.transactionFee,
      o.infraFee,
      o.discountAmount,
      o.orderTotalCost,
      `${o.costRatio}%`,
      o.profit,
    ]);
    const csvContent =
      "\uFEFF" + [headers.join(","), ...rows.map((e: any[]) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Bao_cao_chi_phi_${dateFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  // Percentage calculations for cost structure bar
  const cogsPercent = summary.totalExpense > 0 ? Math.round((summary.totalCOGS / summary.totalExpense) * 100) : 0;
  const platformFeePercent = summary.totalExpense > 0 ? Math.round((summary.totalPlatformFee / summary.totalExpense) * 100) : 0;
  const discountPercent = summary.totalExpense > 0 ? Math.round((summary.totalDiscounts / summary.totalExpense) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Action and Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Date Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 dark:bg-[#252526] p-1.5 rounded-2xl w-fit border border-slate-200/60 dark:border-[#333333]">
          {[
            { key: "THIS_MONTH", label: "Tháng này" },
            { key: "LAST_MONTH", label: "Tháng trước" },
            { key: "7DAYS", label: "7 ngày qua" },
            { key: "ALL", label: "Tất cả" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setDateFilter(tab.key as any);
                setPage(1);
              }}
              className={cn(
                "px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200",
                dateFilter === tab.key
                  ? "bg-white text-slate-900 shadow-sm dark:bg-[#333333] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={orders.length === 0}
            className="h-9 gap-1.5 border-slate-300 dark:border-[#333333] text-xs font-medium"
          >
            <Download className="h-4 w-4" />
            <span>Xuất báo cáo chi phí</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng chi phí */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Tổng chi phí hoạt động
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summary.totalExpense)}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
              <TrendingDown className="h-3.5 w-3.5" />
              <span>Chiếm {summary.overallCostRatio}% tổng doanh thu GMV</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Giá vốn (COGS) */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Giá vốn hàng bán (COGS)
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <Package className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summary.totalCOGS)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
              Giá vốn nhập hàng ({cogsPercent}% tổng chi phí)
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Phí sàn TMĐT */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Phí sàn TMĐT (Shopee, TikTok)
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/50 dark:text-orange-400">
                <ShoppingBag className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold text-orange-600 dark:text-orange-400">
              {formatVND(summary.totalPlatformFee)}
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
              <span>Cố định: {formatVND(summary.fixedFeeTotal)}</span>
              <span>•</span>
              <span>GD: {formatVND(summary.paymentFeeTotal)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Giảm giá & Trợ giá shop */}
        <Card className="border border-slate-200/80 bg-white/70 backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                Chiết khấu & Voucher Shop
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
                <Percent className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summary.totalDiscounts)}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 dark:text-neutral-400">
              Ưu đãi giảm giá shop chịu trực tiếp
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Visual Cost Structure Bar */}
      {summary.totalExpense > 0 && (
        <Card className="border border-slate-200/80 bg-white dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Cơ cấu phân bổ Chi phí kinh doanh
              </span>
              <span className="text-xs text-slate-500 dark:text-neutral-400">
                Tổng cộng: {formatVND(summary.totalExpense)}
              </span>
            </div>

            {/* Stacked Bar */}
            <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-[#2C2C2C] flex overflow-hidden">
              <div
                style={{ width: `${Math.max(cogsPercent, 2)}%` }}
                className="bg-blue-600 transition-all duration-300"
                title={`Giá vốn: ${cogsPercent}%`}
              />
              <div
                style={{ width: `${Math.max(platformFeePercent, 2)}%` }}
                className="bg-orange-500 transition-all duration-300"
                title={`Phí sàn: ${platformFeePercent}%`}
              />
              <div
                style={{ width: `${Math.max(discountPercent, 2)}%` }}
                className="bg-purple-500 transition-all duration-300"
                title={`Khuyến mãi shop: ${discountPercent}%`}
              />
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <div className="h-3 w-3 rounded-full bg-blue-600" />
                <span className="text-slate-600 dark:text-neutral-300">Giá vốn (COGS):</span>
                <span className="font-semibold text-slate-900 dark:text-white">{formatVND(summary.totalCOGS)} ({cogsPercent}%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-3 w-3 rounded-full bg-orange-500" />
                <span className="text-slate-600 dark:text-neutral-300">Phí sàn TMĐT:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{formatVND(summary.totalPlatformFee)} ({platformFeePercent}%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-3 w-3 rounded-full bg-purple-500" />
                <span className="text-slate-600 dark:text-neutral-300">Khuyến mãi & Voucher:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{formatVND(summary.totalDiscounts)} ({discountPercent}%)</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cấu hình Chi phí Vận hành Cố định (Mặt bằng, Nhân sự, Kho bãi, Điện nước) */}
      <FixedCostConfigCard companyId={companyId} canEdit={canEdit} />

      {/* Filter and Search Bar for Orders */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Channel Filter */}
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={selectedChannel}
            onChange={(e) => {
              setSelectedChannel(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo kênh bán hàng"
            className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
          >
            <option value="ALL">Tất cả kênh bán</option>
            <option value="SHOPEE">Shopee</option>
            <option value="TIKTOK_SHOP">TikTok Shop</option>
            <option value="POS_STORE">Bán tại quầy (POS)</option>
            <option value="WEBSITE">Website</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="ZALO">Zalo</option>
          </select>
        </div>

        {/* Cost Type Filter */}
        <select
          value={costType}
          onChange={(e) => {
            setCostType(e.target.value as any);
            setPage(1);
          }}
          aria-label="Lọc theo loại chi phí"
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white"
        >
          <option value="ALL">Tất cả loại chi phí</option>
          <option value="PLATFORM_FEE">Có phí sàn TMĐT</option>
          <option value="COGS">Có giá vốn (COGS)</option>
          <option value="DISCOUNT">Có chiết khấu / giảm giá</option>
        </select>
      </div>

      {/* Order Cost Breakdown Table */}
      <Card className="border border-slate-200/80 bg-white dark:border-[#333333] dark:bg-[#1E1E1E] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 dark:text-neutral-300">
            <thead className="bg-slate-50 dark:bg-[#252526] text-[11px] uppercase tracking-wider text-slate-500 dark:text-neutral-400 border-b border-slate-200 dark:border-[#333333]">
              <tr>
                <th className="px-4 py-3 font-semibold">Mã đơn hàng</th>
                <th className="px-4 py-3 font-semibold">Kênh bán</th>
                <th className="px-4 py-3 font-semibold">Ngày đặt</th>
                <th className="px-4 py-3 font-semibold text-right">Doanh thu GMV</th>
                <th className="px-4 py-3 font-semibold text-right">Giá vốn (COGS)</th>
                <th className="px-4 py-3 font-semibold text-right">Phí sàn TMĐT</th>
                <th className="px-4 py-3 font-semibold text-right">Chiết khấu shop</th>
                <th className="px-4 py-3 font-semibold text-right">Tổng chi phí</th>
                <th className="px-4 py-3 font-semibold text-right">Tỷ lệ chi phí</th>
                <th className="px-4 py-3 font-semibold text-right">Lợi nhuận gộp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2A2A2A]">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-400">
                    Đang tải dữ liệu chi phí...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-slate-400">
                    Không tìm thấy đơn hàng nào trong khoảng thời gian đã chọn.
                  </td>
                </tr>
              ) : (
                orders.map((o: any) => {
                  const channelMeta = CHANNEL_CONFIG[o.channel] || {
                    label: o.channel,
                    icon: ShoppingBag,
                    color: "text-slate-600 bg-slate-50 border-slate-200",
                  };
                  const ChannelIcon = channelMeta.icon;

                  return (
                    <tr
                      key={o.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[#252526]/50 transition-colors"
                    >
                      {/* Code */}
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        <div>{o.code}</div>
                        {o.externalOrderId && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            {o.externalOrderId}
                          </div>
                        )}
                      </td>

                      {/* Channel */}
                      <td className="px-4 py-3">
                        <Badge
                          className={cn("gap-1 text-[11px] font-normal py-0.5 px-2 border", channelMeta.color)}
                        >
                          <ChannelIcon className="h-3 w-3" />
                          <span>{channelMeta.label}</span>
                        </Badge>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {new Date(o.orderDate).toLocaleDateString("vi-VN")}
                      </td>

                      {/* GMV */}
                      <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-white">
                        {formatVND(o.finalAmount)}
                      </td>

                      {/* COGS */}
                      <td className="px-4 py-3 text-right text-blue-600 dark:text-blue-400">
                        {formatVND(o.orderCOGS)}
                      </td>

                      {/* Platform Fee */}
                      <td className="px-4 py-3 text-right">
                        {o.platformFee > 0 ? (
                          <div>
                            <span className="font-medium text-orange-600 dark:text-orange-400">
                              {formatVND(o.platformFee)}
                            </span>
                            <div className="text-[10px] text-slate-400">
                              {o.fixedFee > 0 && `CĐ: ${formatVND(o.fixedFee)}`}
                              {o.transactionFee > 0 && ` • GD: ${formatVND(o.transactionFee)}`}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">0 ₫</span>
                        )}
                      </td>

                      {/* Discount */}
                      <td className="px-4 py-3 text-right text-purple-600 dark:text-purple-400">
                        {o.discountAmount > 0 ? formatVND(o.discountAmount) : <span className="text-slate-400">0 ₫</span>}
                      </td>

                      {/* Total Cost */}
                      <td className="px-4 py-3 text-right font-bold text-rose-600 dark:text-rose-400">
                        {formatVND(o.orderTotalCost)}
                      </td>

                      {/* Cost Ratio */}
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[11px] font-semibold",
                            o.costRatio > 80
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : o.costRatio > 50
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          )}
                        >
                          {o.costRatio}%
                        </span>
                      </td>

                      {/* Gross Profit */}
                      <td className="px-4 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {formatVND(o.profit)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-[#2A2A2A] text-xs">
            <span className="text-slate-500 dark:text-neutral-400">
              Hiển thị {(pagination.page - 1) * pagination.limit + 1} -{" "}
              {Math.min(pagination.page * pagination.limit, pagination.total)} trong tổng số{" "}
              {pagination.total} đơn
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 font-medium">
                {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
