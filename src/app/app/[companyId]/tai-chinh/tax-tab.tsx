"use client";

import React, { useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import {
  Percent,
  Settings2,
  Download,
  Filter,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUpRight,
  HelpCircle,
  FileSpreadsheet,
  Store,
  ShoppingBag,
  Globe,
  Share2,
  Smartphone,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChannelFeeConfigModal } from "../don-hang/channel-fee-config-modal";
import { cn } from "@/lib/utils";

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

interface TaxTabProps {
  companyId: string;
  canEdit: boolean;
}

export function TaxTab({ companyId, canEdit }: TaxTabProps) {
  const [dateFilter, setDateFilter] = useState<"THIS_MONTH" | "LAST_MONTH" | "7DAYS" | "ALL">("THIS_MONTH");
  const [selectedChannel, setSelectedChannel] = useState<string>("ALL");
  const [taxPaymentType, setTaxPaymentType] = useState<"ALL" | "PLATFORM_DEDUCTED" | "SELF_PAYABLE">("ALL");
  const [page, setPage] = useState<number>(1);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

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
  if (taxPaymentType !== "ALL") queryParams.set("taxPaymentType", taxPaymentType);
  queryParams.set("page", String(page));
  queryParams.set("limit", "50");

  const { data, mutate, isLoading } = useSWR(`/api/finance/tax-summary?${queryParams.toString()}`, fetcher);

  const summary = data?.summary || {
    taxableRevenue: 0,
    totalTaxAmount: 0,
    totalVat: 0,
    totalPersonalTax: 0,
    taxDeductedByPlatform: 0,
    taxSelfPayable: 0,
    totalOrdersCount: 0,
  };

  const orders: any[] = data?.orders || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };

  const handleExportCSV = () => {
    if (orders.length === 0) return;
    const headers = [
      "Mã đơn hàng",
      "Kênh bán",
      "Ngày đặt",
      "Khách hàng",
      "Doanh thu tính thuế",
      "Thuế GTGT (1%)",
      "Thuế TNCN (0.5%)",
      "Tổng thuế phát sinh",
      "Hình thức nộp",
    ];
    const rows = orders.map((o) => [
      o.code,
      o.channel,
      new Date(o.orderDate).toLocaleDateString("vi-VN"),
      o.customerName || "Khách lẻ",
      o.taxableRevenue,
      o.vatTax,
      o.personalTax,
      o.totalTax,
      o.taxDeductedByPlatform ? "Sàn đã khấu trừ" : "Doanh nghiệp tự nộp",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Bang_ke_thue_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Header Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <Percent className="h-5 w-5 text-indigo-600" />
            <span>Quản Lý Thuế & Nghĩa Vụ Thuế</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
            Theo dõi thuế GTGT (1%) và TNCN (0.5%), phân loại thuế sàn đã khấu trừ và thuế doanh nghiệp tự kê khai nộp.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="h-9 gap-1.5 rounded-xl text-xs font-semibold border-slate-300 dark:border-[#333333]"
          >
            <Download className="h-4 w-4" />
            <span>Xuất bảng kê thuế</span>
          </Button>

          {canEdit && (
            <Button
              size="sm"
              onClick={() => setIsConfigModalOpen(true)}
              className="h-9 gap-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 shadow-sm"
            >
              <Settings2 className="h-4 w-4" />
              <span>Cấu hình thuế & phí sàn</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tax Policy Guide Alert */}
      <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 text-xs dark:border-indigo-900/40 dark:bg-indigo-950/20">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold text-indigo-950 dark:text-indigo-300">
              Quy định Thuế đối với Kinh doanh Bán lẻ & Sàn TMĐT (Thông tư 40/2021/TT-BTC)
            </div>
            <div className="text-[11px] text-indigo-900/80 dark:text-indigo-300/80 leading-relaxed">
              • <strong>Thuế GTGT: 1%</strong> và <strong>Thuế TNCN: 0.5%</strong> tính trên doanh thu chịu thuế (Tổng tiền sản phẩm - Trợ giá của shop).<br />
              • <strong>Đối với đơn sàn (Shopee...):</strong> Nếu bạn ủy quyền, sàn sẽ tự động trừ thuế khi thanh toán tiền về ví (Sheet <i>Doanh thu</i>, Cột 33 & 34 có số tiền). Nếu bạn tự đóng thuế, sàn không trừ tiền này vào ví (Cột 33 & 34 là 0).<br />
              • <strong>Đối với đơn POS tại quầy, Website, MXH:</strong> Tiền về bằng 100% tiền khách trả, không trừ thuế ở đơn hàng. Bạn sử dụng bảng kê tại đây để tự kê khai nộp thuế.
            </div>
          </div>
        </div>
      </div>

      {/* 4 Financial Tax KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng nghĩa vụ thuế */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Tổng nghĩa vụ thuế</span>
              <Percent className="h-4 w-4 text-slate-400" />
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summary.totalTaxAmount)}
            </div>
            <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-100 dark:border-[#2C2C2C]">
              <span>GTGT 1%: {formatVND(summary.totalVat)}</span>
              <span>TNCN 0.5%: {formatVND(summary.totalPersonalTax)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Thuế sàn đã khấu trừ */}
        <Card className="rounded-2xl border-emerald-200/80 bg-emerald-50/20 shadow-xs dark:border-emerald-900/40 dark:bg-emerald-950/10">
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-400 font-semibold">
              <span>Thuế sàn đã khấu trừ</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatVND(summary.taxDeductedByPlatform)}
            </div>
            <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/70 pt-1 border-t border-emerald-100 dark:border-emerald-900/30">
              Shopee đã trừ trực tiếp vào tiền ví
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Thuế doanh nghiệp tự nộp */}
        <Card className="rounded-2xl border-amber-200/80 bg-amber-50/20 shadow-xs dark:border-amber-900/40 dark:bg-amber-950/10">
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-400 font-semibold">
              <span>Thuế tự kê khai & nộp</span>
              <AlertCircle className="h-4 w-4 text-amber-600" />
            </div>
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300">
              {formatVND(summary.taxSelfPayable)}
            </div>
            <p className="text-[11px] text-amber-600/80 dark:text-amber-400/70 pt-1 border-t border-amber-100 dark:border-amber-900/30">
              Đơn POS, Web, MXH & sàn tự đóng
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Doanh thu chịu thuế */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs dark:border-[#333333] dark:bg-[#1E1E1E]">
          <CardContent className="p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Doanh thu tính thuế</span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" />
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white">
              {formatVND(summary.taxableRevenue)}
            </div>
            <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-[#2C2C2C]">
              Căn cứ tính thuế {summary.totalOrdersCount} đơn
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-slate-200/80 dark:bg-[#1E1E1E] dark:border-[#333333]">
        {/* Date Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "THIS_MONTH", label: "Tháng này" },
            { key: "LAST_MONTH", label: "Tháng trước" },
            { key: "7DAYS", label: "7 ngày qua" },
            { key: "ALL", label: "Toàn bộ" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setDateFilter(tab.key as any);
                setPage(1);
              }}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all",
                dateFilter === tab.key
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 dark:text-neutral-400 dark:hover:bg-[#2C2C2C]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Channel Select */}
          <select
            value={selectedChannel}
            onChange={(e) => {
              setSelectedChannel(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-xl border border-slate-300 dark:border-[#333333] bg-white dark:bg-[#252526] px-2.5 text-xs text-slate-700 dark:text-neutral-300 font-medium"
          >
            <option value="ALL">Tất cả kênh bán</option>
            <option value="SHOPEE">Shopee</option>
            <option value="TIKTOK_SHOP">TikTok Shop</option>
            <option value="POS_STORE">Tại quầy (POS)</option>
            <option value="WEBSITE">Website</option>
            <option value="FACEBOOK">Facebook</option>
          </select>

          {/* Tax Payment Type Select */}
          <select
            value={taxPaymentType}
            onChange={(e) => {
              setTaxPaymentType(e.target.value as any);
              setPage(1);
            }}
            className="h-8 rounded-xl border border-slate-300 dark:border-[#333333] bg-white dark:bg-[#252526] px-2.5 text-xs text-slate-700 dark:text-neutral-300 font-medium"
          >
            <option value="ALL">Tất cả hình thức nộp</option>
            <option value="PLATFORM_DEDUCTED">Sàn đã khấu trừ</option>
            <option value="SELF_PAYABLE">Doanh nghiệp tự nộp</option>
          </select>
        </div>
      </div>

      {/* Tax Breakdown Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden shadow-xs dark:bg-[#1E1E1E] dark:border-[#333333]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/75 dark:bg-[#252526] dark:border-[#333333] text-slate-600 dark:text-neutral-400 font-bold">
                <th className="py-3 px-4">Mã đơn hàng</th>
                <th className="py-3 px-4">Kênh bán</th>
                <th className="py-3 px-4">Ngày đặt</th>
                <th className="py-3 px-4 text-right">Doanh thu tính thuế</th>
                <th className="py-3 px-4 text-right">Thuế GTGT (1%)</th>
                <th className="py-3 px-4 text-right">Thuế TNCN (0.5%)</th>
                <th className="py-3 px-4 text-right">Tổng thuế</th>
                <th className="py-3 px-4 text-center">Hình thức nộp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2C]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Đang tải bảng kê khai thuế...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Không tìm thấy dữ liệu thuế trong khoảng thời gian này
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const channelInfo = CHANNEL_CONFIG[o.channel] || {
                    label: o.channel,
                    color: "text-slate-600 bg-slate-100 border-slate-200",
                  };

                  return (
                    <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-[#252526] transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {o.code}
                        </span>
                        {o.externalOrderId && o.externalOrderId !== o.code && (
                          <span className="block text-[10px] text-slate-400 font-mono">
                            {o.externalOrderId}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={cn("px-2 py-0.5 rounded-lg text-[11px] font-semibold border", channelInfo.color)}>
                          {channelInfo.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {new Date(o.orderDate).toLocaleDateString("vi-VN")}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-900 dark:text-white">
                        {formatVND(o.taxableRevenue)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600 dark:text-neutral-300">
                        {formatVND(o.vatTax)}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600 dark:text-neutral-300">
                        {formatVND(o.personalTax)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white">
                        {formatVND(o.totalTax)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {o.taxDeductedByPlatform ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Sàn đã trừ</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                            <AlertCircle className="h-3 w-3" />
                            <span>Tự kê khai nộp</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between p-3.5 border-t border-slate-100 dark:border-[#2C2C2C] text-xs text-slate-500">
            <div>
              Hiển thị {orders.length} trên tổng số {pagination.total} đơn
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="font-semibold text-slate-700 dark:text-neutral-300">
                {page} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Cấu hình Thuế & Phí sàn */}
      <ChannelFeeConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        onSaved={() => mutate()}
      />
    </div>
  );
}
