"use client";

import React, { useState, useMemo } from "react";
import {
  LayoutDashboard,
  Building2,
  Package,
  Truck,
  Layers,
  Boxes,
  ShoppingBag,
  Landmark,
  TrendingUp,
  Receipt,
  Percent,
  Users,
  Settings2,
  CalendarDays,
  Settings,
  CircleDollarSign,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
  Save,
  Search,
  Filter,
  FlaskConical,
  UserPlus,
  X,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SystemTabConfigData, TabStatus } from "@/lib/tab-utils";

const TAB_ICONS: Record<string, React.ElementType> = {
  dashboard: LayoutDashboard,
  store: Building2,
  "hang-hoa": Package,
  "hang-hoa:import": Truck,
  "hang-hoa:products": Layers,
  "hang-hoa:inventory": Boxes,
  "don-hang": ShoppingBag,
  "tai-chinh": Landmark,
  "tai-chinh:doanh-thu": TrendingUp,
  "tai-chinh:chi-phi": Receipt,
  "tai-chinh:thue": Percent,
  "nhan-vien": Users,
  "cau-hinh-ca": Settings2,
  "lich-xep-ca": CalendarDays,
  "cai-dat": Settings,
  "ban-hang": CircleDollarSign,
};

const PRESET_BADGES = ["Đang cập nhật", "Đang bảo trì", "Coming soon"];

export function AdminTabConfigManager({
  initialConfigs,
}: {
  initialConfigs: SystemTabConfigData[];
}) {
  const [configs, setConfigs] = useState<SystemTabConfigData[]>(initialConfigs);
  // Bản lưu trữ cấu hình đã lưu trong DB để so sánh phát hiện thay đổi
  const [savedConfigs, setSavedConfigs] = useState<Record<string, SystemTabConfigData>>(() => {
    const map: Record<string, SystemTabConfigData> = {};
    for (const c of initialConfigs) {
      map[c.tabKey] = { ...c, testerEmails: [...(c.testerEmails || [])] };
    }
    return map;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<"ALL" | "MAIN" | "SUB">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TabStatus>("ALL");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [saveSuccessKey, setSaveSuccessKey] = useState<string | null>(null);
  const [newTesterInputs, setNewTesterInputs] = useState<Record<string, string>>({});

  // Kiểm tra xem một tab có thay đổi chưa lưu hay không
  const isTabDirty = (tab: SystemTabConfigData): boolean => {
    const saved = savedConfigs[tab.tabKey];
    if (!saved) return false;
    if (tab.status !== saved.status) return true;
    if ((tab.badgeText || "") !== (saved.badgeText || "")) return true;
    if ((tab.message || "") !== (saved.message || "")) return true;

    const currentTesters = (tab.testerEmails || []).map((e) => e.trim().toLowerCase()).sort();
    const savedTesters = (saved.testerEmails || []).map((e) => e.trim().toLowerCase()).sort();
    if (currentTesters.length !== savedTesters.length) return true;
    for (let i = 0; i < currentTesters.length; i++) {
      if (currentTesters[i] !== savedTesters[i]) return true;
    }
    return false;
  };

  // Hoàn tác thay đổi của một tab về cấu hình đã lưu
  const handleRevertTab = (tabKey: string) => {
    const saved = savedConfigs[tabKey];
    if (!saved) return;
    setConfigs((prev) =>
      prev.map((c) =>
        c.tabKey === tabKey ? { ...saved, testerEmails: [...(saved.testerEmails || [])] } : c
      )
    );
    setNewTesterInputs((prev) => ({ ...prev, [tabKey]: "" }));
  };

  // Cập nhật state cục bộ cho một tab
  const handleUpdateTab = (tabKey: string, updates: Partial<SystemTabConfigData>) => {
    setConfigs((prev) =>
      prev.map((item) => (item.tabKey === tabKey ? { ...item, ...updates } : item))
    );
  };

  const handleAddTesterEmail = (tabKey: string) => {
    const raw = (newTesterInputs[tabKey] || "").trim().toLowerCase();
    if (!raw) return;
    if (!raw.includes("@") || !raw.includes(".")) {
      alert("Vui lòng nhập định dạng email hợp lệ (ví dụ: tester@gmail.com)");
      return;
    }
    const tab = configs.find((c) => c.tabKey === tabKey);
    const existing = tab?.testerEmails || [];
    if (existing.map((e) => e.toLowerCase()).includes(raw)) {
      alert(`Email "${raw}" đã có trong danh sách tester của tab này.`);
      return;
    }
    handleUpdateTab(tabKey, {
      testerEmails: [...existing, raw],
    });
    setNewTesterInputs((prev) => ({ ...prev, [tabKey]: "" }));
  };

  const handleRemoveTesterEmail = (tabKey: string, emailToRemove: string) => {
    const tab = configs.find((c) => c.tabKey === tabKey);
    const existing = tab?.testerEmails || [];
    handleUpdateTab(tabKey, {
      testerEmails: existing.filter((e) => e.toLowerCase() !== emailToRemove.toLowerCase()),
    });
  };

  // Lưu cấu hình xuống database thông qua API
  const handleSave = async (tab: SystemTabConfigData) => {
    setSavingKey(tab.tabKey);
    try {
      const res = await fetch("/api/admin/tab-configs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tabKey: tab.tabKey,
          label: tab.label,
          group: tab.group,
          parentKey: tab.parentKey,
          route: tab.route,
          status: tab.status,
          badgeText: tab.badgeText,
          message: tab.message,
          testerEmails: tab.testerEmails || [],
          order: tab.order,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        alert(`Lỗi: ${errorData.error || "Không thể lưu cấu hình"}`);
        return;
      }

      const data = await res.json();
      if (data.success && data.updated) {
        setConfigs((prev) =>
          prev.map((item) => (item.tabKey === tab.tabKey ? { ...item, ...data.updated } : item))
        );
        // Cập nhật cấu hình đã lưu
        setSavedConfigs((prev) => ({
          ...prev,
          [tab.tabKey]: { ...data.updated, testerEmails: [...(data.updated.testerEmails || [])] },
        }));
        setSaveSuccessKey(tab.tabKey);
        setTimeout(() => setSaveSuccessKey(null), 2500);
      }
    } catch (err) {
      console.error("Lỗi lưu tab:", err);
      alert("Đã xảy ra lỗi kết nối khi lưu cấu hình.");
    } finally {
      setSavingKey(null);
    }
  };

  // Đặt nhanh tất cả các tab về ACTIVE
  const handleResetAllToActive = async () => {
    if (!confirm("Bạn có chắc chắn muốn bật hiển thị bình thường cho TẤT CẢ các tab không?")) {
      return;
    }
    for (const tab of configs) {
      if (tab.status !== "ACTIVE") {
        await handleSave({ ...tab, status: "ACTIVE" });
      }
    }
  };

  // Lọc tab
  const filteredConfigs = configs.filter((tab) => {
    if (selectedGroup !== "ALL" && tab.group !== selectedGroup) return false;
    if (statusFilter !== "ALL" && tab.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchLabel = tab.label.toLowerCase().includes(q);
      const matchKey = tab.tabKey.toLowerCase().includes(q);
      const matchRoute = (tab.route || "").toLowerCase().includes(q);
      if (!matchLabel && !matchKey && !matchRoute) return false;
    }
    return true;
  });

  const activeCount = configs.filter((c) => c.status === "ACTIVE").length;
  const maintenanceCount = configs.filter((c) => c.status === "MAINTENANCE").length;
  const hiddenCount = configs.filter((c) => c.status === "HIDDEN").length;

  const dirtyTabs = useMemo(() => {
    return configs.filter((c) => isTabDirty(c));
  }, [configs, savedConfigs]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Stats */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-md dark:border-[#333333] dark:bg-[#1E1E1E]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Quản lý Tab & Trạng thái Tính năng Hệ thống
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#9D9D9D] max-w-2xl leading-relaxed">
              Tùy chỉnh bật/tắt hiển thị hoặc làm mờ tính năng theo nội dung thông báo (ví dụ:{" "}
              <strong>&ldquo;Đang cập nhật&rdquo;</strong>, <strong>&ldquo;Đang bảo trì&rdquo;</strong>,{" "}
              <strong>&ldquo;Coming soon&rdquo;</strong>). Thiết lập có hiệu lực tức thời trên toàn bộ các workspace của người dùng. Tài khoản Super Admin luôn có quyền xem trước & bypass để kiểm thử.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {dirtyTabs.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  for (const t of dirtyTabs) {
                    await handleSave(t);
                  }
                }}
                className="text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-700 text-white gap-1.5 shadow-sm"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Lưu tất cả ({dirtyTabs.length} thay đổi)</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetAllToActive}
              className="text-xs font-semibold rounded-xl border-slate-200 hover:bg-slate-100 dark:border-[#3C3C3C] dark:bg-[#2D2D30] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]"
            >
              Mở tất cả Tab (Active)
            </Button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 dark:border-[#2C2C2E]">
          <div className="flex items-center gap-3 rounded-xl bg-emerald-50/60 p-2.5 dark:bg-emerald-950/20">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-white font-bold text-xs shadow-xs">
              {activeCount}
            </div>
            <div>
              <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                Bình thường (Active)
              </div>
              <div className="text-[11px] text-emerald-700/70 dark:text-emerald-400/60">
                Hiển thị và dùng đầy đủ
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-amber-50/60 p-2.5 dark:bg-amber-950/20">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white font-bold text-xs shadow-xs">
              {maintenanceCount}
            </div>
            <div>
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                Làm mờ / Bảo trì
              </div>
              <div className="text-[11px] text-amber-700/70 dark:text-amber-400/60">
                Hiện nhãn &amp; khóa click
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-rose-50/60 p-2.5 dark:bg-rose-950/20">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500 text-white font-bold text-xs shadow-xs">
              {hiddenCount}
            </div>
            <div>
              <div className="text-xs font-semibold text-rose-900 dark:text-rose-300">
                Ẩn hoàn toàn
              </div>
              <div className="text-[11px] text-rose-700/70 dark:text-rose-400/60">
                Ẩn khỏi menu của user
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Tìm theo tên tab, mã định danh, route..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-xs h-9 rounded-xl dark:bg-[#252528] dark:border-[#383838] dark:text-white"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Nhóm lọc Menu chính / Menu con */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#252528] border border-slate-200/80 dark:border-[#383838]">
            <button
              type="button"
              onClick={() => setSelectedGroup("ALL")}
              className={cn(
                "px-2.5 py-1 text-xs font-semibold rounded-lg transition-all",
                selectedGroup === "ALL"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
              )}
            >
              Tất cả ({configs.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedGroup("MAIN")}
              className={cn(
                "px-2.5 py-1 text-xs font-semibold rounded-lg transition-all",
                selectedGroup === "MAIN"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
              )}
            >
              Menu Chính ({configs.filter((c) => c.group === "MAIN").length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedGroup("SUB")}
              className={cn(
                "px-2.5 py-1 text-xs font-semibold rounded-lg transition-all",
                selectedGroup === "SUB"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
              )}
            >
              Tab Con ({configs.filter((c) => c.group === "SUB").length})
            </button>
          </div>

          {/* Lọc trạng thái */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#252528] border border-slate-200/80 dark:border-[#383838]">
            {(["ALL", "ACTIVE", "MAINTENANCE", "HIDDEN"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "px-2 py-1 text-[11px] font-semibold rounded-lg transition-all",
                  statusFilter === st
                    ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                )}
              >
                {st === "ALL" && "Mọi trạng thái"}
                {st === "ACTIVE" && "Active"}
                {st === "MAINTENANCE" && "Bảo trì/Mờ"}
                {st === "HIDDEN" && "Ẩn"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Danh sách các Tab */}
      <div className="space-y-4">
        {filteredConfigs.map((tab) => {
          const Icon = TAB_ICONS[tab.tabKey] || Package;
          const isSaving = savingKey === tab.tabKey;
          const isSaved = saveSuccessKey === tab.tabKey;
          const isDirty = isTabDirty(tab);

          return (
            <div
              key={tab.tabKey}
              className={cn(
                "rounded-2xl border bg-white p-5 shadow-xs transition-all dark:bg-[#1E1E1E]",
                isDirty && "ring-2 ring-amber-500/40 border-amber-400 dark:border-amber-600 shadow-sm",
                tab.status === "ACTIVE" && !isDirty && "border-slate-200 dark:border-[#333333]",
                tab.status === "MAINTENANCE" && !isDirty &&
                  "border-amber-300/80 bg-amber-50/20 dark:border-amber-800/40 dark:bg-amber-950/10",
                tab.status === "HIDDEN" && !isDirty &&
                  "border-rose-200/80 bg-rose-50/20 dark:border-rose-900/40 dark:bg-rose-950/10"
              )}
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
                {/* Cột 1: Thông tin Tab & Status Selector */}
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors shadow-xs",
                        tab.status === "ACTIVE" && "bg-slate-900 text-white dark:bg-white dark:text-slate-900",
                        tab.status === "MAINTENANCE" && "bg-amber-500 text-white",
                        tab.status === "HIDDEN" && "bg-rose-500 text-white"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white text-base">
                          {tab.label}
                        </span>
                        {isDirty && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs animate-pulse">
                            Chưa lưu
                          </span>
                        )}
                        <span
                          className={cn(
                            "text-[10px] font-mono px-2 py-0.5 rounded-md border",
                            tab.group === "MAIN"
                              ? "bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#2C2C2E] dark:text-[#CCCCCC] dark:border-[#383838]"
                              : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/40"
                          )}
                        >
                          {tab.group === "MAIN" ? "Menu Chính" : `Tab con (${tab.parentKey})`}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400 dark:text-[#888888]">
                          {tab.route}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-0.5 font-mono">
                        Key: <span className="font-semibold text-slate-700 dark:text-neutral-300">{tab.tabKey}</span>
                      </div>
                    </div>
                  </div>

                  {/* Segmented Button Chọn trạng thái (Bình thường / Làm mờ / Ẩn) */}
                  <div className="pt-1">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-[#AAAAAA] uppercase tracking-wider mb-1.5">
                      Trạng thái hoạt động:
                    </label>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#252528] border border-slate-200 dark:border-[#383838]">
                      <button
                        type="button"
                        onClick={() => handleUpdateTab(tab.tabKey, { status: "ACTIVE" })}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all",
                          tab.status === "ACTIVE"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                        )}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Bình thường (Active)
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateTab(tab.tabKey, {
                            status: "MAINTENANCE",
                            badgeText: tab.badgeText || "Đang bảo trì",
                          })
                        }
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all",
                          tab.status === "MAINTENANCE"
                            ? "bg-amber-500 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                        )}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Làm mờ &amp; Khóa (Maintenance)
                      </button>

                      <button
                        type="button"
                        onClick={() => handleUpdateTab(tab.tabKey, { status: "HIDDEN" })}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all",
                          tab.status === "HIDDEN"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                        )}
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        Ẩn hoàn toàn (Hidden)
                      </button>
                    </div>
                  </div>

                  {/* Khu vực cấu hình chi tiết khi chọn Làm mờ (MAINTENANCE) */}
                  {tab.status === "MAINTENANCE" && (
                    <div className="rounded-xl border border-amber-200/80 bg-white/80 p-3.5 space-y-3 dark:border-amber-900/50 dark:bg-[#252528]">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-amber-900 dark:text-amber-300">
                            Nhãn hiển thị (Badge Text):
                          </label>
                          <span className="text-[11px] text-slate-400">Chọn mẫu nhanh:</span>
                        </div>

                        {/* Nút chọn mẫu nhanh */}
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          {PRESET_BADGES.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => handleUpdateTab(tab.tabKey, { badgeText: preset })}
                              className={cn(
                                "px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-all",
                                tab.badgeText === preset
                                  ? "bg-amber-500 text-white border-amber-500 shadow-xs"
                                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-[#1E1E1E] dark:text-[#CCCCCC] dark:border-[#383838]"
                              )}
                            >
                              {preset}
                            </button>
                          ))}
                        </div>

                        {/* Ô nhập tùy chỉnh nội dung nhãn */}
                        <Input
                          value={tab.badgeText || ""}
                          onChange={(e) => handleUpdateTab(tab.tabKey, { badgeText: e.target.value })}
                          placeholder="Ví dụ: Đang cập nhật, Đang bảo trì, Coming soon, Sắp ra mắt..."
                          className="h-8 text-xs dark:bg-[#1E1E1E] dark:border-[#383838] dark:text-white"
                        />
                      </div>

                      {/* Lời nhắn chi tiết */}
                      <div>
                        <label className="block text-xs font-bold text-amber-900 dark:text-amber-300 mb-1">
                          Nội dung giải thích chi tiết khi người dùng nhấn vào tab:
                        </label>
                        <textarea
                          rows={2}
                          value={tab.message || ""}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                            handleUpdateTab(tab.tabKey, { message: e.target.value })
                          }
                          placeholder="Ví dụ: Tính năng đang trong quá trình nâng cấp giao diện và thuật toán. Dự kiến mở lại trong thời gian tới..."
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-slate-400 resize-none dark:bg-[#1E1E1E] dark:border-[#383838] dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  {tab.status === "HIDDEN" && (
                    <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200/60 text-rose-800 text-xs flex items-center gap-2 dark:bg-rose-950/20 dark:border-rose-900/40 dark:text-rose-300">
                      <EyeOff className="h-4 w-4 shrink-0" />
                      <span>
                        Tab này sẽ <strong>biến mất hoàn toàn</strong> khỏi thanh điều hướng của người dùng thường và chặn truy cập trực tiếp bằng URL. Chỉ tài khoản Super Admin và các tester được chỉ định bên dưới mới nhìn thấy để test.
                      </span>
                    </div>
                  )}

                  {/* Khu vực Cấu hình Tester (Hiển thị khi Làm mờ/Bảo trì hoặc Ẩn) */}
                  {(tab.status === "MAINTENANCE" || tab.status === "HIDDEN") && (
                    <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-2.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FlaskConical className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          <label className="text-xs font-bold text-blue-950 dark:text-blue-300">
                            Danh sách Tester được phép test tính năng ({tab.testerEmails?.length || 0})
                          </label>
                        </div>
                        <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                          Super Admin mặc định luôn có quyền test
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-[#9D9D9D] leading-relaxed">
                        Thêm email của các tester được quyền thấy và truy cập tính năng để thử nghiệm tính năng mới ngay cả khi tab đang bị làm mờ hoặc ẩn (lưu ý: phân quyền do doanh nghiệp cấp cho nhân viên vẫn là ưu tiên cao nhất).
                      </p>

                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Nhập email tester (ví dụ: tester@gmail.com)..."
                          value={newTesterInputs[tab.tabKey] || ""}
                          onChange={(e) =>
                            setNewTesterInputs((prev) => ({ ...prev, [tab.tabKey]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddTesterEmail(tab.tabKey);
                            }
                          }}
                          className="h-8 text-xs bg-white dark:bg-[#1E1E1E] dark:border-[#383838] dark:text-white flex-1"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleAddTesterEmail(tab.tabKey)}
                          className="h-8 text-xs font-semibold px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg gap-1 shrink-0"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Thêm Tester
                        </Button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(tab.testerEmails || []).map((email) => (
                          <span
                            key={email}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-white text-blue-950 border border-blue-200 dark:bg-[#1E1E1E] dark:text-blue-300 dark:border-blue-900/60 shadow-xs"
                          >
                            <span>{email}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTesterEmail(tab.tabKey, email)}
                              className="text-slate-400 hover:text-rose-500 transition-colors ml-0.5"
                              title="Xóa tester"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        ))}

                        {(!tab.testerEmails || tab.testerEmails.length === 0) && (
                          <span className="text-[11px] text-slate-400 dark:text-[#888888] italic">
                            Chưa có tester nào được gán (chỉ Super Admin mới truy cập được tính năng).
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Cột 2: Live Preview & Nút Lưu */}
                <div className="lg:w-72 shrink-0 flex flex-col justify-between space-y-4 border-t lg:border-t-0 lg:border-l border-slate-100 lg:pl-5 pt-4 lg:pt-0 dark:border-[#2C2C2E]">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-[#AAAAAA] uppercase tracking-wider mb-2">
                      Xem trước trong Sidebar:
                    </label>

                    {/* Preview box */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#18181A] border border-slate-200 dark:border-[#2D2D30] font-sans">
                      {tab.status === "HIDDEN" ? (
                        <div className="py-2 text-center text-xs text-rose-500 font-medium italic">
                          [Đã ẩn - Không hiển thị]
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-all",
                            tab.status === "MAINTENANCE"
                              ? "opacity-60 bg-slate-200/40 text-slate-500 dark:bg-[#252528] dark:text-[#888888] cursor-not-allowed"
                              : "bg-white text-slate-900 shadow-xs dark:bg-[#2D2D30] dark:text-white"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{tab.label}</span>
                          </div>

                          {tab.status === "MAINTENANCE" && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80">
                              {tab.badgeText || "Đang bảo trì"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Nút Lưu Cấu Hình - Chỉ hiển thị khi có thay đổi chưa lưu hoặc đang lưu / vừa lưu xong */}
                  <div className="pt-2">
                    {isDirty || isSaving || isSaved ? (
                      <div className="space-y-1.5 animate-in fade-in duration-200">
                        <Button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleSave(tab)}
                          className={cn(
                            "w-full h-9 rounded-xl font-bold text-xs gap-1.5 shadow-sm transition-all",
                            isSaved
                              ? "bg-emerald-600 text-white hover:bg-emerald-700"
                              : "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20 shadow-md animate-pulse focus:animate-none"
                          )}
                        >
                          {isSaving ? (
                            <span>Đang lưu...</span>
                          ) : isSaved ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Đã lưu thành công
                            </>
                          ) : (
                            <>
                              <Save className="h-3.5 w-3.5" />
                              Lưu cấu hình Tab
                            </>
                          )}
                        </Button>

                        {!isSaving && !isSaved && (
                          <button
                            type="button"
                            onClick={() => handleRevertTab(tab.tabKey)}
                            className="w-full flex items-center justify-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:text-[#888888] dark:hover:text-[#CCCCCC] transition-colors py-0.5"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Hủy thay đổi</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5 py-2 px-3 text-[11px] font-medium text-slate-400 dark:text-[#888888] bg-slate-50 dark:bg-[#18181A] rounded-xl border border-slate-200/60 dark:border-[#2C2C2E] select-none">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>Đã lưu (Không có thay đổi)</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {filteredConfigs.length === 0 && (
          <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-[#333333]">
            Không tìm thấy tab nào phù hợp với bộ lọc tìm kiếm.
          </div>
        )}
      </div>
    </div>
  );
}
