"use client";

import React, { useMemo, useState } from "react";
import {
  X,
  ShieldCheck,
  Printer,
  Search,
  AlertTriangle,
  RotateCcw,
  Truck,
  User,
  Clock,
  Barcode,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export type PrintLogItem = {
  productId?: string | null;
  productName: string;
  sku: string;
  barcode?: string | null;
  variantLabel?: string | null;
  orderQuantity?: number | null;
  printedQuantity: number;
};

export type PrintLogEntry = {
  id: string;
  createdAt: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  targetId?: string | null;
  targetName?: string | null;
  description: string;
  details: {
    source: "IMPORT_PO" | "INVENTORY_REPRINT";
    labelType: "BATCH_STICKER" | "RETAIL_3CODE" | "RETAIL_HANGTAG";
    labelSize: string;
    factoryOrderId?: string | null;
    poCode?: string | null;
    batchCode?: string | null;
    manufacturerName?: string | null;
    reason?: string | null;
    totalPrinted: number;
    totalOrdered?: number | null;
    cumulativePrintedForPo?: number | null;
    isExcessivePrint: boolean;
    items: PrintLogItem[];
  };
};

export type PrintLogsSummary = {
  totalPrintEvents: number;
  totalLabelsPrinted: number;
  reprintEvents: number;
  reprintLabels: number;
  excessivePrintEvents: number;
};

type Props = {
  isOpen: boolean;
  onClose: () => void;
  logs: PrintLogEntry[];
  summary?: PrintLogsSummary;
  isLoading?: boolean;
  onRefresh?: () => void;
  initialFilterSource?: "ALL" | "IMPORT_PO" | "INVENTORY_REPRINT" | "EXCESSIVE";
  initialSearch?: string;
};

function formatDateTimeVi(iso: string) {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${dd}/${mm}/${yyyy} ${hh}:${mi}:${ss}`;
  } catch {
    return iso;
  }
}

function getLabelTypeName(t?: string) {
  if (t === "BATCH_STICKER") return "Tem Mã Lô (Code 128)";
  if (t === "RETAIL_3CODE") return "Tem Bán Lẻ 3 Mã";
  if (t === "RETAIL_HANGTAG") return "Tem Treo Bán Lẻ (In lại)";
  return "Tem sản phẩm";
}

export function PrintHistoryModal({
  isOpen,
  onClose,
  logs,
  summary,
  isLoading = false,
  onRefresh,
  initialFilterSource = "ALL",
  initialSearch = "",
}: Props) {
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "IMPORT_PO" | "INVENTORY_REPRINT" | "EXCESSIVE">(initialFilterSource);
  const [search, setSearch] = useState(initialSearch);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      const d = entry.details;
      if (sourceFilter === "IMPORT_PO" && d.source !== "IMPORT_PO") return false;
      if (sourceFilter === "INVENTORY_REPRINT" && d.source !== "INVENTORY_REPRINT") return false;
      if (sourceFilter === "EXCESSIVE" && !d.isExcessivePrint) return false;
      if (!q) return true;

      const inHeader =
        entry.userName.toLowerCase().includes(q) ||
        entry.userEmail.toLowerCase().includes(q) ||
        (d.batchCode || "").toLowerCase().includes(q) ||
        (d.poCode || "").toLowerCase().includes(q) ||
        (d.reason || "").toLowerCase().includes(q) ||
        (d.manufacturerName || "").toLowerCase().includes(q);
      const inItems = (d.items || []).some(
        (it) =>
          (it.sku || "").toLowerCase().includes(q) ||
          (it.barcode || "").toLowerCase().includes(q) ||
          (it.productName || "").toLowerCase().includes(q)
      );
      return inHeader || inItems;
    });
  }, [logs, sourceFilter, search]);

  if (!isOpen) return null;

  const stats = summary || {
    totalPrintEvents: logs.length,
    totalLabelsPrinted: logs.reduce((acc, l) => acc + (l.details?.totalPrinted || 0), 0),
    reprintEvents: logs.filter((l) => l.details?.source === "INVENTORY_REPRINT").length,
    reprintLabels: logs
      .filter((l) => l.details?.source === "INVENTORY_REPRINT")
      .reduce((acc, l) => acc + (l.details?.totalPrinted || 0), 0),
    excessivePrintEvents: logs.filter((l) => l.details?.isExcessivePrint).length,
  };

  return (
    <div className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:hidden animate-in fade-in duration-150">
      <div
        className="fixed inset-0 w-full h-full min-h-screen bg-black/75 backdrop-blur-md"
        onClick={onClose}
      />

      <div className="relative z-10 bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-6xl w-full flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-neutral-800 bg-white dark:bg-[#202024] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Lịch sử In Tem & Kiểm soát Nội bộ
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#2A2A30] text-slate-600 dark:text-neutral-300 border border-slate-200 dark:border-neutral-700">
                  Không thể xóa / sửa
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Ghi nhận tự động mọi lượt bấm in tem (người in, thời gian, mã lô, từng SKU, số lượng & lý do) để phòng chống thất thoát nội bộ.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isLoading}
                className="text-xs h-8 border-slate-200 dark:border-neutral-700 dark:bg-[#242428] dark:text-neutral-200"
              >
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
                Làm mới
              </Button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-6 py-4 bg-slate-50/70 dark:bg-[#141417] border-b border-slate-200/80 dark:border-neutral-800 shrink-0">
          <div className="p-3 rounded-xl bg-white dark:bg-[#1E1E22] border border-slate-200/80 dark:border-neutral-800">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400 font-semibold">Tổng lượt bấm in</div>
            <div className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
              {stats.totalPrintEvents.toLocaleString("vi-VN")} <span className="text-xs font-sans font-medium text-slate-400">lần</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-[#1E1E22] border border-slate-200/80 dark:border-neutral-800">
            <div className="text-[11px] text-slate-500 dark:text-neutral-400 font-semibold">Tổng số tem đã in</div>
            <div className="text-xl font-mono font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
              {stats.totalLabelsPrinted.toLocaleString("vi-VN")} <span className="text-xs font-sans font-medium text-slate-400">tem</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white dark:bg-[#1E1E22] border border-amber-200/80 dark:border-amber-900/50">
            <div className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">In lại dự phòng (Tồn kho)</div>
            <div className="text-xl font-mono font-black text-amber-600 dark:text-amber-300 mt-0.5">
              {stats.reprintLabels.toLocaleString("vi-VN")} <span className="text-xs font-sans font-medium text-amber-600/80 dark:text-amber-400">tem ({stats.reprintEvents} lần)</span>
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border ${
              stats.excessivePrintEvents > 0
                ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/70"
                : "bg-white dark:bg-[#1E1E22] border-slate-200/80 dark:border-neutral-800"
            }`}
          >
            <div className={`text-[11px] font-semibold flex items-center gap-1 ${stats.excessivePrintEvents > 0 ? "text-rose-700 dark:text-rose-300" : "text-slate-500 dark:text-neutral-400"}`}>
              <AlertTriangle className="h-3.5 w-3.5" />
              Cảnh báo in vượt định mức
            </div>
            <div className={`text-xl font-mono font-black mt-0.5 ${stats.excessivePrintEvents > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
              {stats.excessivePrintEvents.toLocaleString("vi-VN")} <span className="text-xs font-sans font-medium opacity-80">lượt</span>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 bg-white dark:bg-[#18181B] border-b border-slate-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhân viên, Mã SKU, Barcode, Mã Lô, Mã PO, lý do in lại..."
              className="pl-9 h-9 text-xs bg-slate-50 dark:bg-[#202024] border-slate-200 dark:border-neutral-700 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { key: "ALL", label: "Tất cả" },
              { key: "IMPORT_PO", label: "Nhập hàng (Lô PO)" },
              { key: "INVENTORY_REPRINT", label: "In lại (Tồn kho)" },
              { key: "EXCESSIVE", label: "⚠️ Cảnh báo vượt SL" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSourceFilter(tab.key as any)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  sourceFilter === tab.key
                    ? "bg-slate-900 dark:bg-white text-white dark:text-black border-slate-900 dark:border-white"
                    : "bg-white dark:bg-[#202024] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="flex-1 overflow-y-auto hover-scrollbars p-6 bg-slate-50/40 dark:bg-[#121212]">
          {filteredLogs.length === 0 ? (
            <div className="py-16 text-center text-slate-400 dark:text-neutral-500">
              <Printer className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm font-semibold text-slate-600 dark:text-neutral-300">Chưa có lịch sử bấm in tem nào khớp bộ lọc</p>
              <p className="text-xs mt-1">Mọi lần bấm in tem từ Tab Nhập hàng hoặc in lại từ Tab Tồn kho sẽ tự động lưu lại tại đây.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#18181B]">
              <table className="w-full min-w-[920px] text-xs text-left">
                <thead>
                  <tr className="bg-slate-100/90 dark:bg-[#202025] border-b border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-300 uppercase font-bold">
                    <th className="px-4 py-3">Thời gian & Nhân viên</th>
                    <th className="px-4 py-3">Nguồn & Loại tem</th>
                    <th className="px-4 py-3">Mã Lô / PO</th>
                    <th className="px-4 py-3">Chi tiết SKU & Số lượng bấm in</th>
                    <th className="px-4 py-3 text-center">Tổng in</th>
                    <th className="px-4 py-3">Lý do / Kiểm soát</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {filteredLogs.map((entry) => {
                    const d = entry.details;
                    const isReprint = d.source === "INVENTORY_REPRINT";
                    const isExcess = Boolean(d.isExcessivePrint);
                    const hasOrderLimit = typeof d.totalOrdered === "number" && d.totalOrdered > 0 && typeof d.cumulativePrintedForPo === "number";
                    const overOrderAmount = hasOrderLimit ? (d.cumulativePrintedForPo! - d.totalOrdered!) : 0;

                    return (
                      <tr
                        key={entry.id}
                        className={`hover:bg-slate-50/80 dark:hover:bg-white/5 align-top ${
                          isExcess ? "bg-rose-50/30 dark:bg-rose-950/15" : ""
                        }`}
                      >
                        {/* Time & User */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {formatDateTimeVi(entry.createdAt)}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-slate-900 dark:text-white font-semibold">
                            <User className="h-3 w-3 text-indigo-500" />
                            <span>{entry.userName}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-neutral-800 text-slate-500 dark:text-neutral-400">
                              {entry.userRole}
                            </span>
                          </div>
                          {entry.userEmail && (
                            <div className="text-[10px] text-slate-400 dark:text-neutral-500 pl-4">{entry.userEmail}</div>
                          )}
                        </td>

                        {/* Source & Label Type */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {isReprint ? (
                            <Badge className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60 font-bold text-[10px] inline-flex items-center gap-1">
                              <RotateCcw className="h-2.5 w-2.5" /> In lại (Tồn kho)
                            </Badge>
                          ) : (
                            <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60 font-bold text-[10px] inline-flex items-center gap-1">
                              <Truck className="h-2.5 w-2.5" /> Nhập hàng (PO)
                            </Badge>
                          )}
                          <div className="text-[11px] text-slate-600 dark:text-neutral-300 font-medium mt-1">
                            {getLabelTypeName(d.labelType)}
                          </div>
                          {d.labelSize && (
                            <div className="text-[10px] font-mono text-slate-400 dark:text-neutral-500">
                              Khổ: {d.labelSize}
                            </div>
                          )}
                        </td>

                        {/* Batch & PO */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          {d.batchCode ? (
                            <div className="font-mono font-bold text-indigo-600 dark:text-indigo-300">
                              {d.batchCode}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">—</span>
                          )}
                          {d.poCode && (
                            <div className="text-[10px] font-mono text-slate-500 dark:text-neutral-400 mt-0.5">
                              {d.poCode}
                            </div>
                          )}
                          {d.manufacturerName && (
                            <div className="text-[10px] text-slate-500 dark:text-neutral-400 truncate max-w-[150px]">
                              {d.manufacturerName}
                            </div>
                          )}
                        </td>

                        {/* Detailed SKU items */}
                        <td className="px-4 py-3">
                          <div className="space-y-1 max-w-[320px]">
                            {(d.items || []).map((it, idx) => (
                              <div
                                key={`${it.sku}-${idx}`}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#222227] border border-slate-200/70 dark:border-neutral-700/70"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono font-bold text-slate-900 dark:text-white">{it.sku}</span>
                                    {it.barcode && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-slate-500 dark:text-neutral-400">
                                        <Barcode className="h-2.5 w-2.5" />
                                        {it.barcode}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-neutral-400 truncate">
                                    {it.productName}
                                    {it.variantLabel ? ` (${it.variantLabel})` : ""}
                                  </div>
                                </div>
                                <div className="font-mono font-black text-indigo-600 dark:text-indigo-300 shrink-0 text-right">
                                  +{it.printedQuantity.toLocaleString("vi-VN")}
                                  {typeof it.orderQuantity === "number" && it.orderQuantity > 0 && (
                                    <span className="text-[10px] font-normal text-slate-400">/{it.orderQuantity}</span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </td>

                        {/* Total printed */}
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <div className="font-mono font-black text-sm text-slate-900 dark:text-white">
                            {d.totalPrinted.toLocaleString("vi-VN")} <span className="text-[10px] font-normal text-slate-400">tem</span>
                          </div>
                          {hasOrderLimit && (
                            <div
                              className={`text-[10px] font-mono font-bold mt-0.5 ${
                                overOrderAmount > 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              Lũy kế lô: {d.cumulativePrintedForPo}/{d.totalOrdered}
                            </div>
                          )}
                        </td>

                        {/* Reason & Anti-fraud Flags */}
                        <td className="px-4 py-3 max-w-[220px]">
                          {isExcess && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 mb-1 rounded-md bg-rose-100 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {overOrderAmount > 0
                                ? `In vượt SL đặt (+${overOrderAmount} tem)`
                                : `In lại số lượng lớn (${d.totalPrinted} tem)`}
                            </div>
                          )}
                          {d.reason ? (
                            <div className="text-slate-700 dark:text-neutral-200 font-medium leading-snug">
                              {d.reason}
                            </div>
                          ) : (
                            <span className="text-slate-400 dark:text-neutral-500 italic">In tiêu chuẩn theo đơn</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-100 dark:border-neutral-800 bg-white dark:bg-[#202024] shrink-0 text-xs text-slate-500 dark:text-neutral-400">
          <span>Hiển thị {filteredLogs.length} / {logs.length} lượt bấm in tem gần nhất</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="border-slate-200 dark:border-neutral-700 dark:bg-[#242428] dark:text-neutral-200"
          >
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}
