"use client";

import React, { useState, useMemo } from "react";
import useSWR from "swr";
import {
  Tag,
  Plus,
  Percent,
  Layers,
  Zap,
  Gift,
  Search,
  Calendar,
  Clock,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  ArrowRight,
  Package,
  Sliders,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { DiscountCampaignForm } from "./discount-campaign-form";
import { ComboCampaignForm } from "./combo-campaign-form";
import { AddonDealForm } from "./addon-deal-form";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface PromotionsManagerProps {
  companyId: string;
  canEdit: boolean;
  products: any[];
}

export function PromotionsManager({
  companyId,
  canEdit,
  products = [],
}: PromotionsManagerProps) {
  // Navigation / Filter states
  const [activeType, setActiveType] = useState<"ALL" | "DISCOUNT" | "COMBO" | "ADDON_DEAL">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "UPCOMING" | "PAUSED" | "EXPIRED">("ALL");
  const [search, setSearch] = useState("");

  // Editor states: creatingType or editingPromotion
  const [creatingType, setCreatingType] = useState<"DISCOUNT" | "COMBO" | "ADDON_DEAL" | null>(null);
  const [editingPromotion, setEditingPromotion] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCreateDropdown, setShowCreateDropdown] = useState(false);

  // Fetch promotions list from API
  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeType !== "ALL") params.set("type", activeType);
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());
    return `/api/promotions?${params.toString()}`;
  }, [activeType, statusFilter, search]);

  const { data, error, isLoading, mutate } = useSWR<{ promotions: any[] }>(apiUrl, fetcher);
  const promotions = data?.promotions || [];

  // Toggle promotion active state
  const handleToggleActive = async (id: string, currentState: boolean) => {
    if (!canEdit) return;
    try {
      const res = await fetch(`/api/promotions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentState }),
      });
      if (res.ok) {
        mutate();
      } else {
        const err = await res.json();
        alert("Lỗi cập nhật: " + err.error);
      }
    } catch (e: any) {
      alert("Lỗi kết nối: " + e.message);
    }
  };

  // Delete promotion
  const handleDeletePromotion = async (id: string, name: string) => {
    if (!canEdit) return;
    if (!confirm(`Bạn có chắc chắn muốn xóa chương trình khuyến mãi "${name}"?`)) return;

    try {
      const res = await fetch(`/api/promotions/${id}`, { method: "DELETE" });
      if (res.ok) {
        mutate();
      } else {
        const err = await res.json();
        alert("Lỗi xóa: " + err.error);
      }
    } catch (e: any) {
      alert("Lỗi kết nối: " + e.message);
    }
  };

  // Save handler for Forms (Create or Update)
  const handleSaveCampaign = async (payload: any) => {
    setIsSubmitting(true);
    try {
      const isEditing = Boolean(editingPromotion?.id);
      const url = isEditing ? `/api/promotions/${editingPromotion.id}` : `/api/promotions`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Lỗi lưu chương trình khuyến mãi");
      }

      await mutate();
      setCreatingType(null);
      setEditingPromotion(null);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // If in Create or Edit mode, render appropriate Form
  if (creatingType === "DISCOUNT" || editingPromotion?.type === "DISCOUNT") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Percent className="w-5 h-5 text-orange-600" />
              {editingPromotion ? "Chỉnh sửa Chương trình Giảm giá" : "Tạo Chương trình Giảm giá mới"}
            </h2>
            <p className="text-xs text-slate-500">
              Thiết lập giá giảm trực tiếp hoặc theo % cho từng sản phẩm và biến thể
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCreatingType(null);
              setEditingPromotion(null);
            }}
            className="rounded-xl"
          >
            Quay lại danh sách
          </Button>
        </div>

        <DiscountCampaignForm
          initialData={editingPromotion}
          availableProducts={products}
          onSave={handleSaveCampaign}
          onCancel={() => {
            setCreatingType(null);
            setEditingPromotion(null);
          }}
          isSubmitting={isSubmitting}
        />
      </div>
    );
  }

  if (creatingType === "COMBO" || editingPromotion?.type === "COMBO") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-orange-600" />
              {editingPromotion ? "Chỉnh sửa Combo Khuyến Mãi" : "Tạo Combo Khuyến Mãi mới"}
            </h2>
            <p className="text-xs text-slate-500">
              Thiết lập quy tắc mua theo số lượng để nhận chiết khấu bậc thang hoặc đồng giá Combo
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCreatingType(null);
              setEditingPromotion(null);
            }}
            className="rounded-xl"
          >
            Quay lại danh sách
          </Button>
        </div>

        <ComboCampaignForm
          initialData={editingPromotion}
          availableProducts={products}
          onSave={handleSaveCampaign}
          onCancel={() => {
            setCreatingType(null);
            setEditingPromotion(null);
          }}
          isSubmitting={isSubmitting}
        />
      </div>
    );
  }

  if (creatingType === "ADDON_DEAL" || editingPromotion?.type === "ADDON_DEAL") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-orange-600" />
              {editingPromotion ? "Chỉnh sửa Mua Kèm Deal Sốc / Quà Tặng" : "Tạo Mua Kèm Deal Sốc / Quà Tặng mới"}
            </h2>
            <p className="text-xs text-slate-500">
              Thiết lập sản phẩm chính để mở khóa sản phẩm mua kèm giá sốc hoặc quà tặng 0đ
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCreatingType(null);
              setEditingPromotion(null);
            }}
            className="rounded-xl"
          >
            Quay lại danh sách
          </Button>
        </div>

        <AddonDealForm
          initialData={editingPromotion}
          availableProducts={products}
          onSave={handleSaveCampaign}
          onCancel={() => {
            setCreatingType(null);
            setEditingPromotion(null);
          }}
          isSubmitting={isSubmitting}
        />
      </div>
    );
  }

  // Helper for status badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return (
          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 text-[11px] font-semibold px-2 py-0.5 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Đang diễn ra
          </Badge>
        );
      case "UPCOMING":
        return (
          <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 text-[11px] font-semibold px-2 py-0.5 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Sắp diễn ra
          </Badge>
        );
      case "PAUSED":
        return (
          <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 text-[11px] font-semibold px-2 py-0.5 flex items-center gap-1">
            <PauseCircle className="w-3 h-3" />
            Tạm dừng
          </Badge>
        );
      case "EXPIRED":
      default:
        return (
          <Badge className="bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-slate-400 border-slate-200 text-[11px] font-semibold px-2 py-0.5">
            Đã kết thúc
          </Badge>
        );
    }
  };

  // Helper for type badge
  const renderTypeBadge = (type: string, subType?: string | null) => {
    if (type === "DISCOUNT") {
      return (
        <Badge variant="outline" className="text-orange-600 border-orange-200 bg-orange-50/50 dark:bg-orange-950/20 text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5">
          <Percent className="w-3 h-3" />
          Giảm giá SP
        </Badge>
      );
    }
    if (type === "COMBO") {
      return (
        <Badge variant="outline" className="text-purple-600 border-purple-200 bg-purple-50/50 dark:bg-purple-950/20 text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5">
          <Layers className="w-3 h-3" />
          Combo ưu đãi
        </Badge>
      );
    }
    if (type === "ADDON_DEAL") {
      return (
        <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 text-[11px] font-semibold flex items-center gap-1 px-2 py-0.5">
          {subType === "FREE_GIFT" ? (
            <>
              <Gift className="w-3 h-3 text-emerald-600" />
              Mua tặng quà
            </>
          ) : (
            <>
              <Zap className="w-3 h-3" />
              Mua kèm deal sốc
            </>
          )}
        </Badge>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-transparent border border-orange-200/60 dark:border-orange-900/40 relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4 z-20">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-orange-600 text-white shadow-sm shadow-orange-500/30">
              <Tag className="w-4 h-4" />
            </span>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Chương trình Khuyến mãi & Ưu đãi
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            Quản lý các chiến dịch giảm giá trên sản phẩm, Combo mua nhiều giảm sâu và Mua kèm deal sốc/quà tặng
          </p>
        </div>

        {/* Create Campaign Dropdown Button */}
        {canEdit && (
          <div className="relative">
            <Button
              type="button"
              onClick={() => setShowCreateDropdown((prev) => !prev)}
              className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-10 px-4 text-xs font-bold flex items-center gap-2 shadow-md shadow-orange-500/25"
            >
              <Plus className="w-4 h-4" />
              Tạo chương trình khuyến mãi
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>

            {showCreateDropdown && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-transparent"
                  onClick={() => setShowCreateDropdown(false)}
                />
                <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-[#1C1C20] rounded-2xl border border-slate-200 dark:border-neutral-700 shadow-2xl z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateDropdown(false);
                      setCreatingType("DISCOUNT");
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-orange-50 dark:hover:bg-neutral-800 transition-colors flex items-start gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Percent className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Chương trình giảm giá
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Giảm giá trực tiếp theo số tiền hoặc % trên từng sản phẩm
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateDropdown(false);
                      setCreatingType("COMBO");
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-purple-50 dark:hover:bg-neutral-800 transition-colors flex items-start gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Combo khuyến mãi
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Mua kết hợp nhiều sản phẩm để hưởng chiết khấu bậc thang
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateDropdown(false);
                      setCreatingType("ADDON_DEAL");
                    }}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-amber-50 dark:hover:bg-neutral-800 transition-colors flex items-start gap-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Mua kèm deal sốc / Quà tặng
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Mua sản phẩm chính được mua kèm giá sốc hoặc tặng quà 0đ
                      </div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 p-4 shadow-sm space-y-4">
        {/* Type Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveType("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeType === "ALL"
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              Tất cả
            </button>

            <button
              type="button"
              onClick={() => setActiveType("DISCOUNT")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeType === "DISCOUNT"
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              <Percent className="w-3.5 h-3.5" />
              Chương trình giảm giá
            </button>

            <button
              type="button"
              onClick={() => setActiveType("COMBO")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeType === "COMBO"
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Combo khuyến mãi
            </button>

            <button
              type="button"
              onClick={() => setActiveType("ADDON_DEAL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                activeType === "ADDON_DEAL"
                  ? "bg-orange-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Mua kèm deal sốc
            </button>
          </div>

          {/* Status Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Trạng thái:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang diễn ra</option>
              <option value="UPCOMING">Sắp diễn ra</option>
              <option value="PAUSED">Tạm dừng</option>
              <option value="EXPIRED">Đã kết thúc</option>
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên chương trình, mã SKU, tên sản phẩm trong khuyến mãi..."
            className="pl-9 text-xs rounded-xl h-10"
          />
        </div>
      </div>

      {/* Promotions List */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto hover-scrollbars">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#1a1a1e] text-slate-600 dark:text-neutral-400 font-semibold">
                <th className="p-3.5 min-w-[240px]">Chương trình</th>
                <th className="p-3.5 min-w-[130px]">Loại</th>
                <th className="p-3.5 min-w-[200px]">Thời gian áp dụng</th>
                <th className="p-3.5 min-w-[110px] text-center">Sản phẩm</th>
                <th className="p-3.5 min-w-[120px] text-center">Trạng thái</th>
                <th className="p-3.5 min-w-[90px] text-center">Bật / Tắt</th>
                <th className="p-3.5 min-w-[100px] text-center">Thao tác</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400">
                    Đang tải danh sách khuyến mãi...
                  </td>
                </tr>
              ) : promotions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400 dark:text-neutral-500">
                    <Tag className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-semibold">Chưa có chương trình khuyến mãi nào</p>
                    <p className="text-xs mt-1">Bấm nút "Tạo chương trình khuyến mãi" ở trên để tạo chiến dịch mới</p>
                  </td>
                </tr>
              ) : (
                promotions.map((promo) => {
                  const startStr = new Date(promo.startDate).toLocaleString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  });
                  const endStr = new Date(promo.endDate).toLocaleString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  });

                  return (
                    <tr
                      key={promo.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      <td className="p-3.5">
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {promo.name}
                        </div>
                        {promo.description && (
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {promo.description}
                          </div>
                        )}
                      </td>

                      <td className="p-3.5">
                        {renderTypeBadge(promo.type, promo.subType)}
                      </td>

                      <td className="p-3.5">
                        <div className="text-xs text-slate-700 dark:text-neutral-300 font-medium">
                          {startStr}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <ArrowRight className="w-3 h-3" />
                          {endStr}
                        </div>
                      </td>

                      <td className="p-3.5 text-center">
                        <Badge
                          variant="outline"
                          className="bg-slate-50 dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 font-bold text-xs"
                        >
                          {promo._count?.items ?? promo.items?.length ?? 0} SP
                        </Badge>
                      </td>

                      <td className="p-3.5 text-center">
                        {renderStatusBadge(promo.computedStatus)}
                      </td>

                      <td className="p-3.5 text-center">
                        <Switch
                          checked={promo.isActive}
                          onCheckedChange={() =>
                            handleToggleActive(promo.id, promo.isActive)
                          }
                          disabled={!canEdit}
                        />
                      </td>

                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingPromotion(promo)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-neutral-800 transition-colors"
                            title="Chỉnh sửa"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeletePromotion(promo.id, promo.name)
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-neutral-800 transition-colors"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

