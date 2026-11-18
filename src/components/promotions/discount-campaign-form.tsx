"use client";

import React, { useState, useMemo } from "react";
import {
  Package,
  Plus,
  Trash2,
  Sliders,
  CheckSquare,
  Square,
  X,
  Calendar,
  AlertCircle,
  HelpCircle,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { FastInfoTooltip } from "@/components/ui/fast-info-tooltip";
import { ProductSelectionModal } from "./product-selection-modal";
import { formatThousandDots, parseThousandNumber } from "@/lib/utils";

export interface PromotionItemState {
  productId: string;
  name: string;
  sku: string;
  imageUrl?: string | null;
  originalPrice: number;
  discountType: "PERCENT" | "FIXED_AMOUNT";
  discountValue: number; // % or amount
  specialPrice: number; // Giá sau giảm
  stockQuantity: number;
  promoStock: number | null; // null = Không giới hạn
  purchaseLimit: number | null; // null = Không giới hạn
  isActive: boolean;
  parentName?: string;
  groupKey?: string;
  colorName?: string | null;
  sizeName?: string | null;
}

interface DiscountCampaignFormProps {
  initialData?: any;
  availableProducts: any[];
  onSave: (payload: any) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function DiscountCampaignForm({
  initialData,
  availableProducts,
  onSave,
  onCancel,
  isSubmitting = false,
}: DiscountCampaignFormProps) {
  // Campaign basic info
  const [name, setName] = useState(initialData?.name || "");

  // Format default dates: start now, end in 7 days
  const defaultStartDate = useMemo(() => {
    if (initialData?.startDate) {
      return new Date(initialData.startDate).toISOString().slice(0, 16);
    }
    const d = new Date();
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }, [initialData]);

  const defaultEndDate = useMemo(() => {
    if (initialData?.endDate) {
      return new Date(initialData.endDate).toISOString().slice(0, 16);
    }
    const d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    d.setMinutes(0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }, [initialData]);

  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);

  // Selected promo items state
  const [items, setItems] = useState<PromotionItemState[]>(() => {
    if (initialData?.items && Array.isArray(initialData.items)) {
      return initialData.items.map((it: any) => {
        const prod = it.product || {};
        const origPrice = Number(it.originalPrice || prod.sellingPrice || 0);
        const specPrice = it.specialPrice !== null && it.specialPrice !== undefined
          ? Number(it.specialPrice)
          : origPrice;
        const discVal = it.discountValue !== null && it.discountValue !== undefined
          ? Number(it.discountValue)
          : (origPrice > 0 ? Math.max(0, Math.round(((origPrice - specPrice) / origPrice) * 100)) : 0);

        return {
          productId: it.productId,
          name: prod.name || it.name || "Sản phẩm",
          sku: prod.sku || it.sku || "",
          imageUrl: prod.imageUrl || it.imageUrl || null,
          originalPrice: origPrice,
          discountType: (it.discountType as any) || "PERCENT",
          discountValue: discVal,
          specialPrice: specPrice,
          stockQuantity: prod.stockQuantity ?? prod.quantity ?? 0,
          promoStock: it.promoStock !== undefined ? it.promoStock : null,
          purchaseLimit: it.purchaseLimit !== undefined ? it.purchaseLimit : null,
          isActive: it.isActive !== undefined ? it.isActive : true,
          parentName: prod.collectionName || prod.category?.name || prod.name,
          colorName: prod.colorName,
          sizeName: prod.sizeName,
        };
      });
    }
    return [];
  });

  // Modal selector state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  // Batch setup drawer state
  const [showBatchSetup, setShowBatchSetup] = useState(true);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());

  // Batch input values
  const [batchDiscountPercent, setBatchDiscountPercent] = useState<string>("");
  const [batchPromoStock, setBatchPromoStock] = useState<string>("UNLIMITED");
  const [batchCustomPromoStock, setBatchCustomPromoStock] = useState<string>("");
  const [batchPurchaseLimit, setBatchPurchaseLimit] = useState<string>("UNLIMITED");
  const [batchCustomPurchaseLimit, setBatchCustomPurchaseLimit] = useState<string>("");

  // Group items by parent name or category
  const groupedItems = useMemo(() => {
    const map = new Map<string, PromotionItemState[]>();
    for (const it of items) {
      const key = it.parentName || it.name;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)!.push(it);
    }
    return Array.from(map.entries()).map(([parentName, variants]) => ({
      parentName,
      imageUrl: variants[0]?.imageUrl,
      variants,
    }));
  }, [items]);

  // Product modal confirmation
  const handleAddProducts = (selectedProducts: any[]) => {
    const existingIds = new Set(items.map((it) => it.productId));
    const newItems: PromotionItemState[] = [];

    for (const p of selectedProducts) {
      if (!existingIds.has(p.id)) {
        const origPrice = p.sellingPrice || 0;
        newItems.push({
          productId: p.id,
          name: p.name,
          sku: p.sku || "",
          imageUrl: p.imageUrl || null,
          originalPrice: origPrice,
          discountType: "PERCENT",
          discountValue: 0,
          specialPrice: origPrice,
          stockQuantity: p.quantity ?? p.stockQuantity ?? 0,
          promoStock: null,
          purchaseLimit: null,
          isActive: true,
          parentName: p.collectionName || p.category?.name || p.name,
          colorName: p.colorName,
          sizeName: p.sizeName,
        });
      }
    }

    setItems((prev) => [...prev, ...newItems]);
  };

  // Selection handlers
  const toggleSelectAll = () => {
    if (selectedItemIds.size === items.length) {
      setSelectedItemIds(new Set());
    } else {
      setSelectedItemIds(new Set(items.map((it) => it.productId)));
    }
  };

  const toggleSelectGroup = (variants: PromotionItemState[]) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      const isAllSelected = variants.every((v) => next.has(v.productId));
      for (const v of variants) {
        if (isAllSelected) {
          next.delete(v.productId);
        } else {
          next.add(v.productId);
        }
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Change individual special price -> auto recalculate discount %
  const handlePriceChange = (productId: string, rawVal: string) => {
    const numPrice = parseThousandNumber(rawVal);
    setItems((prev) =>
      prev.map((it) => {
        if (it.productId !== productId) return it;
        const newSpecPrice = Math.max(0, numPrice);
        let discPercent = 0;
        if (it.originalPrice > 0) {
          discPercent = Math.max(
            0,
            Math.min(100, Math.round(((it.originalPrice - newSpecPrice) / it.originalPrice) * 100))
          );
        }
        return {
          ...it,
          specialPrice: newSpecPrice,
          discountValue: discPercent,
          discountType: "PERCENT",
        };
      })
    );
  };

  // Change individual discount % -> auto recalculate special price
  const handleDiscountPercentChange = (productId: string, rawVal: string) => {
    const cleanStr = rawVal.replace(/\D/g, "");
    const percent = cleanStr === "" ? 0 : Math.min(100, Math.max(0, parseInt(cleanStr, 10)));
    setItems((prev) =>
      prev.map((it) => {
        if (it.productId !== productId) return it;
        const newSpecPrice = Math.max(
          0,
          Math.round(it.originalPrice * (1 - percent / 100))
        );
        return {
          ...it,
          discountValue: percent,
          specialPrice: newSpecPrice,
          discountType: "PERCENT",
        };
      })
    );
  };

  // Toggle active switch for variant
  const handleToggleActive = (productId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.productId === productId ? { ...it, isActive: !it.isActive } : it
      )
    );
  };

  // Delete item
  const handleDeleteItem = (productId: string) => {
    setItems((prev) => prev.filter((it) => it.productId !== productId));
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      next.delete(productId);
      return next;
    });
  };

  // Delete group
  const handleDeleteGroup = (variants: PromotionItemState[]) => {
    const idsToDelete = new Set(variants.map((v) => v.productId));
    setItems((prev) => prev.filter((it) => !idsToDelete.has(it.productId)));
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      for (const id of idsToDelete) next.delete(id);
      return next;
    });
  };

  // Apply batch setup
  const handleApplyBatchSetup = () => {
    if (selectedItemIds.size === 0) {
      alert("Vui lòng chọn ít nhất 1 sản phẩm để áp dụng thiết lập hàng loạt!");
      return;
    }

    const percent = batchDiscountPercent !== "" ? parseInt(batchDiscountPercent, 10) : null;
    const promoStockVal =
      batchPromoStock === "UNLIMITED"
        ? null
        : parseInt(batchCustomPromoStock, 10) || null;
    const purchaseLimitVal =
      batchPurchaseLimit === "UNLIMITED"
        ? null
        : parseInt(batchCustomPurchaseLimit, 10) || null;

    setItems((prev) =>
      prev.map((it) => {
        if (!selectedItemIds.has(it.productId)) return it;

        let newSpecPrice = it.specialPrice;
        let newDiscVal = it.discountValue;

        if (percent !== null && !isNaN(percent)) {
          const clampedPercent = Math.min(100, Math.max(0, percent));
          newDiscVal = clampedPercent;
          newSpecPrice = Math.max(
            0,
            Math.round(it.originalPrice * (1 - clampedPercent / 100))
          );
        }

        return {
          ...it,
          discountValue: newDiscVal,
          specialPrice: newSpecPrice,
          promoStock: promoStockVal !== undefined ? promoStockVal : it.promoStock,
          purchaseLimit: purchaseLimitVal !== undefined ? purchaseLimitVal : it.purchaseLimit,
        };
      })
    );
  };

  // Batch delete selected
  const handleBatchDelete = () => {
    if (selectedItemIds.size === 0) return;
    if (confirm(`Bạn có chắc chắn muốn xóa ${selectedItemIds.size} sản phẩm đã chọn khỏi chương trình?`)) {
      setItems((prev) => prev.filter((it) => !selectedItemIds.has(it.productId)));
      setSelectedItemIds(new Set());
    }
  };

  // Save campaign
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Vui lòng nhập tên chương trình khuyến mãi");
      return;
    }
    if (!startDate || !endDate) {
      alert("Vui lòng chọn thời gian bắt đầu và kết thúc");
      return;
    }
    if (new Date(startDate) >= new Date(endDate)) {
      alert("Thời gian kết thúc phải sau thời gian bắt đầu");
      return;
    }
    if (items.length === 0) {
      alert("Vui lòng thêm ít nhất 1 sản phẩm vào chương trình khuyến mãi");
      return;
    }

    const payload = {
      name: name.trim(),
      type: "DISCOUNT",
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      items: items.map((it) => ({
        productId: it.productId,
        itemType: "DISCOUNT",
        originalPrice: it.originalPrice,
        discountType: it.discountType,
        discountValue: it.discountValue,
        specialPrice: it.specialPrice,
        promoStock: it.promoStock,
        purchaseLimit: it.purchaseLimit,
        isActive: it.isActive,
      })),
    };

    await onSave(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Card: Basic Information */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 p-6 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Thông tin chương trình giảm giá
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-6 space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Tên chương trình <span className="text-rose-500">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Flash Sale 11.11, Xả kho đón Tết, Giảm giá cuối tuần..."
              className="rounded-xl h-10 text-xs"
              required
            />
            <p className="text-[11px] text-slate-400">
              Tên chương trình sẽ hiển thị trong hệ thống quản lý & hoá đơn bán lẻ
            </p>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Thời gian bắt đầu <span className="text-rose-500">*</span>
            </label>
            <Input
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl h-10 text-xs"
              required
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Thời gian kết thúc <span className="text-rose-500">*</span>
            </label>
            <Input
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl h-10 text-xs"
              required
            />
          </div>
        </div>
      </div>

      {/* Main Card: Products Table & Batch Setup (Matching Image 1) */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        {/* Top Control Header */}
        <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50 dark:bg-[#202025]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
              tổng cộng
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              {items.length}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
              sản phẩm
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBatchSetup((prev) => !prev)}
              className="rounded-xl h-9 text-xs font-semibold border-slate-200 dark:border-neutral-700 flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5 text-slate-500" />
              Thiết lập hàng loạt
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsProductModalOpen(true)}
              className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 text-xs font-semibold flex items-center gap-1.5 px-4 shadow-sm shadow-orange-500/20"
            >
              <Plus className="w-4 h-4" />
              Thêm sản phẩm
            </Button>
          </div>
        </div>

        {/* Batch Setup Box (Exact match Image 1) */}
        {showBatchSetup && (
          <div className="p-5 bg-slate-50/70 dark:bg-[#1f1f23] border-b border-slate-200/80 dark:border-neutral-800 transition-all">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
              <div>
                <h4 className="font-bold text-xs text-slate-900 dark:text-white">
                  Thiết lập hàng loạt
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  <span className="font-bold text-orange-600 dark:text-orange-400">
                    {selectedItemIds.size}
                  </span>{" "}
                  sản phẩm đã chọn
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleApplyBatchSetup}
                  disabled={selectedItemIds.size === 0}
                  className="rounded-xl h-8 text-xs font-semibold border-slate-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-slate-50"
                >
                  Cập nhật hàng loạt
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleBatchDelete}
                  disabled={selectedItemIds.size === 0}
                  className="rounded-xl h-8 text-xs font-semibold border-rose-200 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  Xóa
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {/* Discount batch */}
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                  Khuyến Mãi
                </label>
                <div className="relative">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={batchDiscountPercent}
                    onChange={(e) => setBatchDiscountPercent(e.target.value)}
                    placeholder="VD: 10"
                    className="h-9 pr-14 text-xs rounded-xl bg-white dark:bg-neutral-900"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400 pointer-events-none">
                    %GIẢM
                  </span>
                </div>
              </div>

              {/* Promo Stock */}
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                  Số lượng sản phẩm khuyến mãi
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={batchPromoStock}
                    onChange={(e) => setBatchPromoStock(e.target.value)}
                    className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white flex-1"
                  >
                    <option value="UNLIMITED">Không giới hạn</option>
                    <option value="CUSTOM">Nhập số lượng...</option>
                  </select>
                  {batchPromoStock === "CUSTOM" && (
                    <Input
                      type="number"
                      min={1}
                      value={batchCustomPromoStock}
                      onChange={(e) => setBatchCustomPromoStock(e.target.value)}
                      placeholder="SL..."
                      className="h-9 w-24 text-xs rounded-xl bg-white dark:bg-neutral-900"
                    />
                  )}
                </div>
              </div>

              {/* Purchase Limit */}
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-neutral-400 block mb-1">
                  Giới hạn mua tối đa của mỗi khách hàng
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={batchPurchaseLimit}
                    onChange={(e) => setBatchPurchaseLimit(e.target.value)}
                    className="h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white flex-1"
                  >
                    <option value="UNLIMITED">Không giới hạn</option>
                    <option value="CUSTOM">Nhập số lượng...</option>
                  </select>
                  {batchPurchaseLimit === "CUSTOM" && (
                    <Input
                      type="number"
                      min={1}
                      value={batchCustomPurchaseLimit}
                      onChange={(e) => setBatchCustomPurchaseLimit(e.target.value)}
                      placeholder="SL..."
                      className="h-9 w-24 text-xs rounded-xl bg-white dark:bg-neutral-900"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Table List (Matching Image 1 Table Layout) */}
        <div className="overflow-x-auto hover-scrollbars">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#1a1a1e] text-slate-600 dark:text-neutral-400 font-semibold">
                <th className="p-3 w-10 text-center">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-slate-400 hover:text-orange-600"
                  >
                    {items.length > 0 && selectedItemIds.size === items.length ? (
                      <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="p-3 min-w-[200px]">Tên sản phẩm</th>
                <th className="p-3 min-w-[100px]">Giá gốc</th>
                <th className="p-3 min-w-[140px]">Giá sau giảm</th>
                <th className="p-3 min-w-[160px]">Giảm giá</th>
                <th className="p-3 min-w-[90px] text-center">
                  <div className="flex items-center justify-center gap-1">
                    Kho hàng
                    <FastInfoTooltip content="Số lượng tồn kho thực tế hiện có của sản phẩm" />
                  </div>
                </th>
                <th className="p-3 min-w-[140px] text-center">
                  <div className="flex items-center justify-center gap-1">
                    Số lượng khuyến mãi
                    <FastInfoTooltip content="Số lượng hàng bán ra với giá ưu đãi này" />
                  </div>
                </th>
                <th className="p-3 min-w-[140px] text-center">
                  <div className="flex items-center justify-center gap-1">
                    Giới hạn đặt hàng
                    <FastInfoTooltip content="Số lượng tối đa một khách hàng được mua" />
                  </div>
                </th>
                <th className="p-3 min-w-[80px] text-center">Bật / Tắt</th>
                <th className="p-3 min-w-[70px] text-center">Thao tác</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-12 text-center text-slate-400 dark:text-neutral-500">
                    <Package className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">Chưa có sản phẩm nào trong chương trình</p>
                    <p className="text-xs mt-1">Bấm nút "Thêm sản phẩm" ở trên để chọn sản phẩm tham gia giảm giá</p>
                  </td>
                </tr>
              ) : (
                groupedItems.map((group) => {
                  const isGroupAllSelected = group.variants.every((v) =>
                    selectedItemIds.has(v.productId)
                  );

                  return (
                    <React.Fragment key={group.parentName}>
                      {/* Parent Group Header Row (Matching Image 1) */}
                      <tr className="bg-slate-50/80 dark:bg-[#18181c] font-semibold border-t border-slate-200 dark:border-neutral-800">
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSelectGroup(group.variants)}
                            className="text-slate-400 hover:text-orange-600"
                          >
                            {isGroupAllSelected ? (
                              <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td colSpan={5} className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 overflow-hidden shrink-0 flex items-center justify-center">
                              {group.imageUrl ? (
                                <img
                                  src={group.imageUrl}
                                  alt={group.parentName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Package className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {group.parentName}
                            </span>
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-white dark:bg-neutral-800 text-slate-500 px-2 py-0"
                            >
                              {group.variants.length} biến thể
                            </Badge>
                          </div>
                        </td>
                        <td colSpan={3} className="p-3 text-right">
                          <span className="text-[11px] text-slate-400 mr-2">
                            Áp dụng chung cho dòng:
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(group.variants)}
                            className="text-xs font-medium text-rose-500 hover:text-rose-700 hover:underline"
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>

                      {/* Variant Rows (Matching Image 1) */}
                      {group.variants.map((v) => {
                        const isChecked = selectedItemIds.has(v.productId);
                        const isOutOfStock = v.stockQuantity <= 0;

                        return (
                          <tr
                            key={v.productId}
                            className={`hover:bg-slate-50/50 dark:hover:bg-neutral-800/40 transition-colors ${
                              isChecked ? "bg-orange-50/30 dark:bg-orange-950/10" : ""
                            }`}
                          >
                            {/* Checkbox */}
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => toggleSelectOne(v.productId)}
                                className="text-slate-400 hover:text-orange-600"
                              >
                                {isChecked ? (
                                  <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-300 dark:text-neutral-600" />
                                )}
                              </button>
                            </td>

                            {/* Name & SKU */}
                            <td className="p-3">
                              <div className="pl-6">
                                <div className="font-medium text-slate-800 dark:text-neutral-200">
                                  {v.colorName || v.sizeName ? (
                                    <span>
                                      {v.colorName || ""} {v.sizeName ? `(${v.sizeName})` : ""}
                                    </span>
                                  ) : (
                                    <span>{v.name}</span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                  {v.sku}
                                </div>
                                {isOutOfStock && (
                                  <span className="text-[10px] font-bold text-rose-500 block mt-0.5">
                                    Bán hết
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Original Price */}
                            <td className="p-3 font-medium text-slate-600 dark:text-neutral-400">
                              ₫{v.originalPrice.toLocaleString("vi-VN")}
                            </td>

                            {/* Special Price Input (đ) */}
                            <td className="p-3">
                              <div className="relative w-32">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                  đ
                                </span>
                                <Input
                                  value={formatThousandDots(v.specialPrice)}
                                  onChange={(e) => handlePriceChange(v.productId, e.target.value)}
                                  className="h-8 pl-6 pr-2 text-xs font-semibold rounded-lg bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-700"
                                />
                              </div>
                            </td>

                            {/* Discount Percent Input (%GIẢM) */}
                            <td className="p-3">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold text-slate-400 uppercase">
                                  HOẶC
                                </span>
                                <div className="relative w-28">
                                  <Input
                                    type="text"
                                    value={v.discountValue}
                                    onChange={(e) =>
                                      handleDiscountPercentChange(v.productId, e.target.value)
                                    }
                                    className="h-8 pr-12 text-xs font-semibold rounded-lg bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-700"
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none">
                                    %GIẢM
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Stock Quantity */}
                            <td className="p-3 text-center">
                              <span
                                className={`font-semibold ${
                                  v.stockQuantity > 0
                                    ? "text-slate-700 dark:text-neutral-300"
                                    : "text-rose-500"
                                }`}
                              >
                                {v.stockQuantity}
                              </span>
                            </td>

                            {/* Promo Stock Selector */}
                            <td className="p-3 text-center">
                              <select
                                value={v.promoStock === null ? "UNLIMITED" : String(v.promoStock)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((it) =>
                                      it.productId === v.productId
                                        ? { ...it, promoStock: val === "UNLIMITED" ? null : Number(val) }
                                        : it
                                    )
                                  );
                                }}
                                className="h-8 px-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white"
                              >
                                <option value="UNLIMITED">Không giới hạn</option>
                                <option value="1">1</option>
                                <option value="2">2</option>
                                <option value="5">5</option>
                                <option value="10">10</option>
                                <option value="20">20</option>
                                <option value="50">50</option>
                              </select>
                            </td>

                            {/* Purchase Limit Selector */}
                            <td className="p-3 text-center">
                              <select
                                value={v.purchaseLimit === null ? "UNLIMITED" : String(v.purchaseLimit)}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((it) =>
                                      it.productId === v.productId
                                        ? { ...it, purchaseLimit: val === "UNLIMITED" ? null : Number(val) }
                                        : it
                                    )
                                  );
                                }}
                                className="h-8 px-2 text-xs rounded-lg border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white"
                              >
                                <option value="UNLIMITED">Không giới hạn</option>
                                <option value="1">1</option>
                                <option value="2">2</option>
                                <option value="3">3</option>
                                <option value="5">5</option>
                                <option value="10">10</option>
                              </select>
                            </td>

                            {/* Active Switch */}
                            <td className="p-3 text-center">
                              <Switch
                                checked={v.isActive}
                                onCheckedChange={() => handleToggleActive(v.productId)}
                                disabled={isOutOfStock}
                              />
                            </td>

                            {/* Action delete */}
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(v.productId)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Actions Bar (Matching Image 1) */}
        <div className="p-5 border-t border-slate-100 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#202025] flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-xl px-5 h-10 text-xs font-semibold"
          >
            Hủy
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || items.length === 0}
            className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl px-6 h-10 text-xs font-bold shadow-md shadow-orange-500/25"
          >
            {isSubmitting ? "Đang lưu..." : "Xác nhận"}
          </Button>
        </div>
      </div>

      {/* Product Selection Modal */}
      <ProductSelectionModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        onConfirm={handleAddProducts}
        products={availableProducts}
        alreadySelectedIds={items.map((it) => it.productId)}
        title="Chọn sản phẩm tham gia chương trình giảm giá"
      />
    </div>
  );
}
