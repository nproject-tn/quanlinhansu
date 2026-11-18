"use client";

import React, { useState, useMemo } from "react";
import {
  Package,
  Plus,
  Trash2,
  CheckSquare,
  Square,
  X,
  Calendar,
  AlertCircle,
  Smartphone,
  Layers,
  Sparkles,
  ShoppingBag,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ProductSelectionModal } from "./product-selection-modal";
import { formatThousandDots, parseThousandNumber } from "@/lib/utils";

export interface ComboTier {
  minQuantity: number;
  discountPercent?: number;
  discountAmount?: number;
  fixedPrice?: number;
}

export interface ComboProductItem {
  productId: string;
  name: string;
  sku: string;
  imageUrl?: string | null;
  originalPrice: number;
  stockQuantity: number;
  isActive: boolean;
  colorName?: string | null;
  sizeName?: string | null;
  categoryName?: string;
}

interface ComboCampaignFormProps {
  initialData?: any;
  availableProducts: any[];
  onSave: (payload: any) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function ComboCampaignForm({
  initialData,
  availableProducts,
  onSave,
  onCancel,
  isSubmitting = false,
}: ComboCampaignFormProps) {
  // 1. Basic Info
  const [name, setName] = useState(initialData?.name || "");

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

  // Combo Type: PERCENT | FIXED_AMOUNT | SPECIAL_PRICE
  const [comboType, setComboType] = useState<"PERCENT" | "FIXED_AMOUNT" | "SPECIAL_PRICE">(
    initialData?.subType || "PERCENT"
  );

  // Order Limit (default 10)
  const [orderLimit, setOrderLimit] = useState<number>(
    initialData?.orderLimit !== undefined ? initialData.orderLimit : 10
  );

  // Combo Tiers
  const [tiers, setTiers] = useState<ComboTier[]>(() => {
    if (initialData?.tiers && Array.isArray(initialData.tiers) && initialData.tiers.length > 0) {
      return initialData.tiers;
    }
    return [
      { minQuantity: 2, discountPercent: 10, discountAmount: 20000, fixedPrice: 199000 },
    ];
  });

  // Selected Products inside Combo
  const [items, setItems] = useState<ComboProductItem[]>(() => {
    if (initialData?.items && Array.isArray(initialData.items)) {
      return initialData.items.map((it: any) => {
        const prod = it.product || {};
        return {
          productId: it.productId,
          name: prod.name || it.name || "Sản phẩm",
          sku: prod.sku || it.sku || "",
          imageUrl: prod.imageUrl || it.imageUrl || null,
          originalPrice: Number(it.originalPrice || prod.sellingPrice || 0),
          stockQuantity: prod.stockQuantity ?? prod.quantity ?? 0,
          isActive: it.isActive !== undefined ? it.isActive : true,
          colorName: prod.colorName,
          sizeName: prod.sizeName,
          categoryName: prod.category?.name,
        };
      });
    }
    return [];
  });

  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);

  // Tier operations
  const handleAddTier = () => {
    const lastTier = tiers[tiers.length - 1];
    const nextQty = lastTier ? lastTier.minQuantity + 1 : 2;
    const nextPercent = lastTier ? (lastTier.discountPercent || 0) + 5 : 10;
    const nextAmount = lastTier ? (lastTier.discountAmount || 0) + 20000 : 20000;
    const nextPrice = lastTier ? (lastTier.fixedPrice || 0) * 1.5 : 299000;

    setTiers((prev) => [
      ...prev,
      {
        minQuantity: nextQty,
        discountPercent: nextPercent,
        discountAmount: nextAmount,
        fixedPrice: nextPrice,
      },
    ]);
  };

  const handleRemoveTier = (index: number) => {
    if (tiers.length <= 1) {
      alert("Combo cần ít nhất 1 mức ưu đãi");
      return;
    }
    setTiers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateTier = (index: number, field: keyof ComboTier, value: any) => {
    setTiers((prev) =>
      prev.map((t, idx) => (idx === index ? { ...t, [field]: value } : t))
    );
  };

  // Product Selection Modal
  const handleAddProducts = (selectedList: any[]) => {
    const existingIds = new Set(items.map((it) => it.productId));
    const newItems: ComboProductItem[] = [];

    for (const p of selectedList) {
      if (!existingIds.has(p.id)) {
        newItems.push({
          productId: p.id,
          name: p.name,
          sku: p.sku || "",
          imageUrl: p.imageUrl || null,
          originalPrice: p.sellingPrice || 0,
          stockQuantity: p.quantity ?? p.stockQuantity ?? 0,
          isActive: true,
          colorName: p.colorName,
          sizeName: p.sizeName,
          categoryName: p.category?.name,
        });
      }
    }
    setItems((prev) => [...prev, ...newItems]);
  };

  // Toggle selection
  const toggleSelectAll = () => {
    if (selectedProductIds.size === items.length) {
      setSelectedProductIds(new Set());
    } else {
      setSelectedProductIds(new Set(items.map((it) => it.productId)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Batch activate / deactivate / delete
  const handleBatchToggleActive = (active: boolean) => {
    setItems((prev) =>
      prev.map((it) =>
        selectedProductIds.has(it.productId) ? { ...it, isActive: active } : it
      )
    );
  };

  const handleBatchDelete = () => {
    if (selectedProductIds.size === 0) return;
    if (confirm(`Bạn có chắc chắn muốn xoá ${selectedProductIds.size} sản phẩm khỏi Combo?`)) {
      setItems((prev) => prev.filter((it) => !selectedProductIds.has(it.productId)));
      setSelectedProductIds(new Set());
    }
  };

  const handleDeleteItem = (productId: string) => {
    setItems((prev) => prev.filter((it) => it.productId !== productId));
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      next.delete(productId);
      return next;
    });
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Vui lòng nhập tên Combo Khuyến Mãi");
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
      alert("Vui lòng thêm ít nhất 1 sản phẩm vào Combo");
      return;
    }

    const payload = {
      name: name.trim(),
      type: "COMBO",
      subType: comboType,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      orderLimit: Number(orderLimit) || 10,
      tiers,
      items: items.map((it) => ({
        productId: it.productId,
        itemType: "COMBO_PRODUCT",
        originalPrice: it.originalPrice,
        isActive: it.isActive,
      })),
    };

    await onSave(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Section: Form + Phone Mockup (Matching Image 2) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form: Basic Information (Matching Image 2) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 p-6 shadow-sm space-y-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Thông tin cơ bản
          </h3>

          {/* Combo Name */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                Tên Combo Khuyến Mãi <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">
                {name.length}/25
              </span>
            </div>
            <Input
              value={name}
              maxLength={25}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập tên Combo (tối đa 25 ký tự)..."
              className="rounded-xl h-10 text-xs"
              required
            />
            <p className="text-[11px] text-slate-400">
              Tên của Combo Khuyến Mãi này sẽ không được hiển thị cho người mua
            </p>
          </div>

          {/* Time range */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Thời gian chạy Combo <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl h-10 text-xs"
                required
              />
              <Input
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl h-10 text-xs"
                required
              />
            </div>
          </div>

          {/* Combo Types Radio Options */}
          <div className="space-y-4 pt-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 block">
              Loại Combo
            </label>

            {/* Option 1: Giảm giá theo % */}
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="comboType"
                  checked={comboType === "PERCENT"}
                  onChange={() => setComboType("PERCENT")}
                  className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Giảm giá theo %
                </span>
              </label>

              {comboType === "PERCENT" && (
                <div className="ml-6 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#202025] space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 pb-1 border-b border-slate-200 dark:border-neutral-700">
                    <span>Mức ưu đãi</span>
                    <span>Thao tác</span>
                  </div>

                  {tiers.map((tier, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-400 w-4">
                            {idx + 1}
                          </span>
                          <span>Mua</span>
                          <Input
                            type="number"
                            min={2}
                            value={tier.minQuantity}
                            onChange={(e) =>
                              handleUpdateTier(idx, "minQuantity", Number(e.target.value))
                            }
                            className="w-16 h-8 text-xs font-bold rounded-lg text-center"
                          />
                          <span>sản phẩm để được giảm</span>
                          <div className="relative w-28">
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              value={tier.discountPercent ?? ""}
                              onChange={(e) =>
                                handleUpdateTier(
                                  idx,
                                  "discountPercent",
                                  Number(e.target.value)
                                )
                              }
                              className="w-full h-8 pr-12 text-xs font-bold rounded-lg"
                            />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none">
                              %GIẢM
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveTier(idx)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {idx > 0 && tiers[idx - 1]?.discountPercent && (
                        <p className="text-[10px] text-slate-400 ml-6">
                          Cần giảm nhiều hơn hoặc bằng {tiers[idx - 1].discountPercent}%
                        </p>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm mức ưu đãi
                  </button>
                </div>
              )}
            </div>

            {/* Option 2: Giảm giá theo số tiền */}
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="comboType"
                  checked={comboType === "FIXED_AMOUNT"}
                  onChange={() => setComboType("FIXED_AMOUNT")}
                  className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Giảm giá theo số tiền
                </span>
              </label>

              {comboType === "FIXED_AMOUNT" && (
                <div className="ml-6 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#202025] space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 pb-1 border-b border-slate-200 dark:border-neutral-700">
                    <span>Mức ưu đãi</span>
                    <span>Thao tác</span>
                  </div>

                  {tiers.map((tier, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-400 w-4">{idx + 1}</span>
                        <span>Mua</span>
                        <Input
                          type="number"
                          min={2}
                          value={tier.minQuantity}
                          onChange={(e) =>
                            handleUpdateTier(idx, "minQuantity", Number(e.target.value))
                          }
                          className="w-16 h-8 text-xs font-bold rounded-lg text-center"
                        />
                        <span>sản phẩm để được giảm</span>
                        <div className="relative w-32">
                          <Input
                            value={formatThousandDots(tier.discountAmount || 0)}
                            onChange={(e) =>
                              handleUpdateTier(
                                idx,
                                "discountAmount",
                                parseThousandNumber(e.target.value)
                              )
                            }
                            className="w-full h-8 pr-7 text-xs font-bold rounded-lg"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                            đ
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveTier(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm mức ưu đãi
                  </button>
                </div>
              )}
            </div>

            {/* Option 3: Giảm giá đặc biệt (Combo cố định) */}
            <div className="space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="radio"
                  name="comboType"
                  checked={comboType === "SPECIAL_PRICE"}
                  onChange={() => setComboType("SPECIAL_PRICE")}
                  className="w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Giảm giá đặc biệt (Đồng giá Combo)
                </span>
              </label>

              {comboType === "SPECIAL_PRICE" && (
                <div className="ml-6 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#202025] space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500 pb-1 border-b border-slate-200 dark:border-neutral-700">
                    <span>Mức ưu đãi</span>
                    <span>Thao tác</span>
                  </div>

                  {tiers.map((tier, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-400 w-4">{idx + 1}</span>
                        <span>Mua</span>
                        <Input
                          type="number"
                          min={2}
                          value={tier.minQuantity}
                          onChange={(e) =>
                            handleUpdateTier(idx, "minQuantity", Number(e.target.value))
                          }
                          className="w-16 h-8 text-xs font-bold rounded-lg text-center"
                        />
                        <span>sản phẩm với giá</span>
                        <div className="relative w-36">
                          <Input
                            value={formatThousandDots(tier.fixedPrice || 0)}
                            onChange={(e) =>
                              handleUpdateTier(
                                idx,
                                "fixedPrice",
                                parseThousandNumber(e.target.value)
                              )
                            }
                            className="w-full h-8 pr-7 text-xs font-bold rounded-lg"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                            đ
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveTier(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddTier}
                    className="text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1 pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm mức ưu đãi
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Order Limit Input */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-neutral-800">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Giới hạn đặt hàng
            </label>
            <Input
              type="number"
              min={1}
              value={orderLimit}
              onChange={(e) => setOrderLimit(Number(e.target.value))}
              placeholder="10"
              className="rounded-xl h-10 text-xs w-48 font-bold"
            />
            <p className="text-[11px] text-slate-400">
              Số lượng Combo Khuyến Mãi tối đa mà một người mua có thể đặt
            </p>
          </div>
        </div>

        {/* Right Phone Mockup Preview (Matching Image 2 Mockup) */}
        <div className="lg:col-span-4 bg-slate-100 dark:bg-[#121214] rounded-3xl p-4 border border-slate-200 dark:border-neutral-800 flex flex-col items-center">
          <div className="w-full max-w-[280px] bg-white dark:bg-[#18181B] rounded-[2.5rem] border-4 border-slate-800 shadow-xl overflow-hidden p-3 space-y-3">
            {/* Phone notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto" />

            {/* Mobile Preview Content */}
            <div className="space-y-3 text-left">
              <div className="text-[11px] font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                Promotion Details
              </div>

              {/* Bundle Deal Pill */}
              <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 flex items-center gap-2">
                <Tag className="w-4 h-4 text-orange-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold text-orange-700 dark:text-orange-300 truncate">
                    Bundle Deal
                  </div>
                  <div className="text-[10px] text-orange-600 dark:text-orange-400">
                    {comboType === "PERCENT"
                      ? `Mua ${tiers[0]?.minQuantity || 2} giảm ${tiers[0]?.discountPercent || 10}%`
                      : comboType === "FIXED_AMOUNT"
                      ? `Mua ${tiers[0]?.minQuantity || 2} giảm ${((tiers[0]?.discountAmount || 20000)).toLocaleString()}đ`
                      : `Mua ${tiers[0]?.minQuantity || 2} chỉ với ${(tiers[0]?.fixedPrice || 199000).toLocaleString()}đ`}
                  </div>
                </div>
              </div>

              {/* Voucher Preview */}
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 flex items-center justify-between text-[10px]">
                <div className="font-semibold text-slate-700 dark:text-neutral-200">
                  Áp dụng cho {items.length} SP
                </div>
                <Badge className="bg-orange-600 text-[9px] py-0 px-1.5 h-4 text-white">
                  Ưu đãi
                </Badge>
              </div>

              <div className="text-[10px] text-slate-400 text-center pt-2">
                Minh họa hiển thị khi khách hàng xem chi tiết sản phẩm trên điện thoại
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Products in Combo (Matching Image 3) */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        {/* Table Header */}
        <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50 dark:bg-[#202025]">
          <div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Sản Phẩm Trong Combo Khuyến Mãi ({items.length})
            </h4>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Các sản phẩm khách hàng có thể mua kết hợp để được hưởng chiết khấu Combo
            </p>
          </div>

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

        {/* Batch Operations Bar (Matching Image 3) */}
        {selectedProductIds.size > 0 && (
          <div className="px-5 py-3 bg-orange-50/70 dark:bg-orange-950/20 border-b border-orange-200/60 dark:border-orange-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="font-medium text-orange-900 dark:text-orange-200">
              Đã chọn:{" "}
              <span className="font-bold">{selectedProductIds.size}</span> sản phẩm
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBatchToggleActive(true)}
                className="rounded-xl h-8 text-xs font-semibold bg-white dark:bg-neutral-800 border-slate-300"
              >
                Bật hàng loạt
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBatchToggleActive(false)}
                className="rounded-xl h-8 text-xs font-semibold bg-white dark:bg-neutral-800 border-slate-300"
              >
                Tắt hàng loạt
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBatchDelete}
                className="rounded-xl h-8 text-xs font-semibold border-rose-200 text-rose-600 hover:bg-rose-50"
              >
                Xóa hàng loạt
              </Button>
            </div>
          </div>
        )}

        {/* Products Table (Matching Image 3) */}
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
                    {items.length > 0 && selectedProductIds.size === items.length ? (
                      <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="p-3 min-w-[280px]">Sản phẩm</th>
                <th className="p-3 min-w-[120px]">Giá gốc</th>
                <th className="p-3 min-w-[90px] text-center">Kho hàng</th>
                <th className="p-3 min-w-[90px] text-center">Bật / Tắt</th>
                <th className="p-3 min-w-[70px] text-center">Thao tác</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-slate-400 dark:text-neutral-500">
                    <Package className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">Chưa có sản phẩm nào trong Combo</p>
                    <p className="text-xs mt-1">Bấm nút "Thêm sản phẩm" ở trên để chọn sản phẩm tham gia Combo</p>
                  </td>
                </tr>
              ) : (
                items.map((it) => {
                  const isChecked = selectedProductIds.has(it.productId);
                  return (
                    <tr
                      key={it.productId}
                      className={`hover:bg-slate-50/50 dark:hover:bg-neutral-800/40 transition-colors ${
                        isChecked ? "bg-orange-50/30 dark:bg-orange-950/10" : ""
                      }`}
                    >
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleSelectOne(it.productId)}
                          className="text-slate-400 hover:text-orange-600"
                        >
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 dark:text-neutral-600" />
                          )}
                        </button>
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 overflow-hidden shrink-0 flex items-center justify-center">
                            {it.imageUrl ? (
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {it.name}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                              <span className="font-mono text-indigo-600 dark:text-indigo-400">
                                {it.sku}
                              </span>
                              {it.colorName && (
                                <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">
                                  {it.colorName}
                                </Badge>
                              )}
                              {it.sizeName && (
                                <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">
                                  {it.sizeName}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 font-semibold text-slate-800 dark:text-neutral-200">
                        ₫{it.originalPrice.toLocaleString("vi-VN")}
                      </td>

                      <td className="p-3 text-center">
                        <span
                          className={`font-semibold ${
                            it.stockQuantity > 0
                              ? "text-slate-700 dark:text-neutral-300"
                              : "text-rose-500"
                          }`}
                        >
                          {it.stockQuantity}
                        </span>
                      </td>

                      <td className="p-3 text-center">
                        <Switch
                          checked={it.isActive}
                          onCheckedChange={() =>
                            setItems((prev) =>
                              prev.map((item) =>
                                item.productId === it.productId
                                  ? { ...item, isActive: !item.isActive }
                                  : item
                              )
                            )
                          }
                        />
                      </td>

                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(it.productId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Save Actions */}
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
            {isSubmitting ? "Đang lưu..." : "Lưu Combo Khuyến Mãi"}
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
        title="Chọn sản phẩm vào Combo Khuyến Mãi"
      />
    </div>
  );
}
