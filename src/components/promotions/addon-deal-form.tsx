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
  Gift,
  Zap,
  ShoppingBag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ProductSelectionModal } from "./product-selection-modal";
import { formatThousandDots, parseThousandNumber } from "@/lib/utils";

export interface AddonDealItem {
  productId: string;
  name: string;
  sku: string;
  imageUrl?: string | null;
  originalPrice: number;
  specialPrice: number; // For add-on: deal price or 0đ for gift
  stockQuantity: number;
  itemType: "MAIN" | "ADDON";
  isActive: boolean;
  purchaseLimit?: number | null;
  colorName?: string | null;
  sizeName?: string | null;
}

interface AddonDealFormProps {
  initialData?: any;
  availableProducts: any[];
  onSave: (payload: any) => Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function AddonDealForm({
  initialData,
  availableProducts,
  onSave,
  onCancel,
  isSubmitting = false,
}: AddonDealFormProps) {
  // Deal Type: ADDON_DEAL (Mua kèm deal sốc) or FREE_GIFT (Mua để nhận quà)
  const [dealType, setDealType] = useState<"ADDON_DEAL" | "FREE_GIFT">(
    initialData?.subType === "FREE_GIFT" ? "FREE_GIFT" : "ADDON_DEAL"
  );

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

  // Add-on limit per main product
  const [addonLimit, setAddonLimit] = useState<number>(
    initialData?.addonLimit !== undefined ? initialData.addonLimit : 1
  );

  // Main Products
  const [mainProducts, setMainProducts] = useState<AddonDealItem[]>(() => {
    if (initialData?.items && Array.isArray(initialData.items)) {
      return initialData.items
        .filter((it: any) => it.itemType === "MAIN")
        .map((it: any) => {
          const prod = it.product || {};
          return {
            productId: it.productId,
            name: prod.name || it.name || "Sản phẩm",
            sku: prod.sku || it.sku || "",
            imageUrl: prod.imageUrl || it.imageUrl || null,
            originalPrice: Number(it.originalPrice || prod.sellingPrice || 0),
            specialPrice: Number(it.originalPrice || prod.sellingPrice || 0),
            stockQuantity: prod.stockQuantity ?? prod.quantity ?? 0,
            itemType: "MAIN",
            isActive: it.isActive !== undefined ? it.isActive : true,
            colorName: prod.colorName,
            sizeName: prod.sizeName,
          };
        });
    }
    return [];
  });

  // Add-on Products / Gifts
  const [addonProducts, setAddonProducts] = useState<AddonDealItem[]>(() => {
    if (initialData?.items && Array.isArray(initialData.items)) {
      return initialData.items
        .filter((it: any) => it.itemType === "ADDON")
        .map((it: any) => {
          const prod = it.product || {};
          return {
            productId: it.productId,
            name: prod.name || it.name || "Sản phẩm",
            sku: prod.sku || it.sku || "",
            imageUrl: prod.imageUrl || it.imageUrl || null,
            originalPrice: Number(it.originalPrice || prod.sellingPrice || 0),
            specialPrice: it.specialPrice !== undefined && it.specialPrice !== null ? Number(it.specialPrice) : 0,
            stockQuantity: prod.stockQuantity ?? prod.quantity ?? 0,
            itemType: "ADDON",
            isActive: it.isActive !== undefined ? it.isActive : true,
            purchaseLimit: it.purchaseLimit || 1,
            colorName: prod.colorName,
            sizeName: prod.sizeName,
          };
        });
    }
    return [];
  });

  // Modal selector targeting either "MAIN" or "ADDON"
  const [pickerTarget, setPickerTarget] = useState<"MAIN" | "ADDON" | null>(null);

  // Confirm products from picker
  const handleConfirmPicker = (selectedList: any[]) => {
    if (pickerTarget === "MAIN") {
      const existingIds = new Set(mainProducts.map((p) => p.productId));
      const additions: AddonDealItem[] = [];
      for (const p of selectedList) {
        if (!existingIds.has(p.id)) {
          additions.push({
            productId: p.id,
            name: p.name,
            sku: p.sku || "",
            imageUrl: p.imageUrl || null,
            originalPrice: p.sellingPrice || 0,
            specialPrice: p.sellingPrice || 0,
            stockQuantity: p.quantity ?? p.stockQuantity ?? 0,
            itemType: "MAIN",
            isActive: true,
            colorName: p.colorName,
            sizeName: p.sizeName,
          });
        }
      }
      setMainProducts((prev) => [...prev, ...additions]);
    } else if (pickerTarget === "ADDON") {
      const existingIds = new Set(addonProducts.map((p) => p.productId));
      const additions: AddonDealItem[] = [];
      for (const p of selectedList) {
        if (!existingIds.has(p.id)) {
          const orig = p.sellingPrice || 0;
          const defaultDealPrice = dealType === "FREE_GIFT" ? 0 : Math.round(orig * 0.5); // Default 50% discount or 0đ
          additions.push({
            productId: p.id,
            name: p.name,
            sku: p.sku || "",
            imageUrl: p.imageUrl || null,
            originalPrice: orig,
            specialPrice: defaultDealPrice,
            stockQuantity: p.quantity ?? p.stockQuantity ?? 0,
            itemType: "ADDON",
            isActive: true,
            purchaseLimit: 1,
            colorName: p.colorName,
            sizeName: p.sizeName,
          });
        }
      }
      setAddonProducts((prev) => [...prev, ...additions]);
    }
    setPickerTarget(null);
  };

  // Delete handlers
  const handleDeleteMain = (productId: string) => {
    setMainProducts((prev) => prev.filter((p) => p.productId !== productId));
  };

  const handleDeleteAddon = (productId: string) => {
    setAddonProducts((prev) => prev.filter((p) => p.productId !== productId));
  };

  // Change add-on special deal price
  const handleAddonPriceChange = (productId: string, rawVal: string) => {
    const num = parseThousandNumber(rawVal);
    setAddonProducts((prev) =>
      prev.map((it) =>
        it.productId === productId
          ? { ...it, specialPrice: Math.max(0, num) }
          : it
      )
    );
  };

  // Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Vui lòng nhập tên chương trình Deal Sốc");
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
    if (mainProducts.length === 0) {
      alert("Vui lòng chọn ít nhất 1 sản phẩm chính");
      return;
    }
    if (addonProducts.length === 0) {
      alert(
        dealType === "FREE_GIFT"
          ? "Vui lòng chọn ít nhất 1 sản phẩm quà tặng"
          : "Vui lòng chọn ít nhất 1 sản phẩm mua kèm với giá sốc"
      );
      return;
    }

    const payload = {
      name: name.trim(),
      type: "ADDON_DEAL",
      subType: dealType,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      addonLimit: Number(addonLimit) || 1,
      items: [
        ...mainProducts.map((p) => ({
          productId: p.productId,
          itemType: "MAIN",
          originalPrice: p.originalPrice,
          specialPrice: p.originalPrice,
          isActive: p.isActive,
        })),
        ...addonProducts.map((p) => ({
          productId: p.productId,
          itemType: "ADDON",
          originalPrice: p.originalPrice,
          specialPrice: dealType === "FREE_GIFT" ? 0 : p.specialPrice,
          purchaseLimit: p.purchaseLimit || 1,
          isActive: p.isActive,
        })),
      ],
    };

    await onSave(payload);
  };

  return (
    <div className="space-y-6">
      {/* Top Tabs (Deal Sốc vs Mua Để Nhận Quà) - Matching Image 4 */}
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-neutral-800 pb-3">
        <button
          type="button"
          onClick={() => setDealType("ADDON_DEAL")}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            dealType === "ADDON_DEAL"
              ? "bg-orange-600 text-white shadow-md shadow-orange-500/25"
              : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 hover:bg-slate-200"
          }`}
        >
          <Zap className="w-4 h-4" />
          Mua Kèm Deal Sốc
        </button>

        <button
          type="button"
          onClick={() => setDealType("FREE_GIFT")}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            dealType === "FREE_GIFT"
              ? "bg-orange-600 text-white shadow-md shadow-orange-500/25"
              : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 hover:bg-slate-200"
          }`}
        >
          <Gift className="w-4 h-4" />
          Mua Để Nhận Quà
        </button>
      </div>

      {/* Basic Info Card */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Thông tin cơ bản
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          <div className="md:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                Tên Deal Sốc <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400">{name.length}/50</span>
            </div>
            <Input
              value={name}
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                dealType === "FREE_GIFT"
                  ? "VD: Mua 1 tượng Hirono tặng 1 móc khoá cao cấp..."
                  : "VD: Mua tượng chính được mua kèm phụ kiện giảm 70%..."
              }
              className="rounded-xl h-10 text-xs"
              required
            />
            <p className="text-[11px] text-slate-400">
              Tên Deal Sốc sẽ hiển thị khi khách hàng xem sản phẩm chính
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

          <div className="md:col-span-6 space-y-1.5 pt-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
              Giới hạn số lượng mua kèm
            </label>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">
                Mua 1 sản phẩm chính tối đa được mua kèm:
              </span>
              <Input
                type="number"
                min={1}
                value={addonLimit}
                onChange={(e) => setAddonLimit(Number(e.target.value))}
                className="w-24 h-9 text-xs font-bold rounded-xl text-center"
              />
              <span className="text-xs text-slate-500">
                sản phẩm {dealType === "FREE_GIFT" ? "quà tặng" : "mua kèm"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: Sản Phẩm Chính (Matching Image 4) */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#202025]">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-orange-600" />
              1. Danh sách Sản Phẩm Chính ({mainProducts.length})
            </h4>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Khách hàng cần chọn mua các sản phẩm này để được mở khóa ưu đãi mua kèm
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => setPickerTarget("MAIN")}
            className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 text-xs font-semibold flex items-center gap-1.5 px-4 shadow-sm shadow-orange-500/20"
          >
            <Plus className="w-4 h-4" />
            Thêm sản phẩm chính
          </Button>
        </div>

        <div className="overflow-x-auto hover-scrollbars">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#1a1a1e] text-slate-600 dark:text-neutral-400 font-semibold">
                <th className="p-3 min-w-[280px]">Sản phẩm chính</th>
                <th className="p-3 min-w-[120px]">Giá bán hiện tại</th>
                <th className="p-3 min-w-[90px] text-center">Kho hàng</th>
                <th className="p-3 min-w-[90px] text-center">Bật / Tắt</th>
                <th className="p-3 min-w-[70px] text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {mainProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400 dark:text-neutral-500">
                    Chưa có sản phẩm chính nào. Bấm nút "Thêm sản phẩm chính" để bắt đầu.
                  </td>
                </tr>
              ) : (
                mainProducts.map((p) => (
                  <tr key={p.productId} className="hover:bg-slate-50/50 dark:hover:bg-neutral-800/40">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                            <span className="font-mono text-indigo-600">{p.sku}</span>
                            {p.colorName && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{p.colorName}</Badge>}
                            {p.sizeName && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{p.sizeName}</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 font-semibold text-slate-800 dark:text-neutral-200">
                      ₫{p.originalPrice.toLocaleString("vi-VN")}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`font-semibold ${p.stockQuantity > 0 ? "text-slate-700" : "text-rose-500"}`}>
                        {p.stockQuantity}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <Switch
                        checked={p.isActive}
                        onCheckedChange={() =>
                          setMainProducts((prev) =>
                            prev.map((it) =>
                              it.productId === p.productId ? { ...it, isActive: !it.isActive } : it
                            )
                          )
                        }
                      />
                    </td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteMain(p.productId)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: Sản Phẩm Mua Kèm / Quà Tặng (Matching Image 4) */}
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#202025]">
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {dealType === "FREE_GIFT" ? (
                <Gift className="w-4 h-4 text-orange-600" />
              ) : (
                <Zap className="w-4 h-4 text-orange-600" />
              )}
              2. Danh sách Sản Phẩm {dealType === "FREE_GIFT" ? "Quà Tặng (0đ)" : "Mua Kèm Giá Ưu Đãi"} ({addonProducts.length})
            </h4>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {dealType === "FREE_GIFT"
                ? "Sản phẩm quà tặng tặng kèm với giá 0đ khi đơn hàng có sản phẩm chính"
                : "Sản phẩm được mua với giá deal sốc khi mua kèm sản phẩm chính"}
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => setPickerTarget("ADDON")}
            className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 text-xs font-semibold flex items-center gap-1.5 px-4 shadow-sm shadow-orange-500/20"
          >
            <Plus className="w-4 h-4" />
            Thêm sản phẩm {dealType === "FREE_GIFT" ? "quà tặng" : "mua kèm"}
          </Button>
        </div>

        <div className="overflow-x-auto hover-scrollbars">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#1a1a1e] text-slate-600 dark:text-neutral-400 font-semibold">
                <th className="p-3 min-w-[280px]">Sản phẩm mua kèm</th>
                <th className="p-3 min-w-[120px]">Giá gốc</th>
                <th className="p-3 min-w-[150px]">
                  {dealType === "FREE_GIFT" ? "Giá quà tặng" : "Giá mua kèm ưu đãi"}
                </th>
                <th className="p-3 min-w-[90px] text-center">Kho hàng</th>
                <th className="p-3 min-w-[90px] text-center">Bật / Tắt</th>
                <th className="p-3 min-w-[70px] text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {addonProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 dark:text-neutral-500">
                    Chưa có sản phẩm {dealType === "FREE_GIFT" ? "quà tặng" : "mua kèm"} nào. Bấm nút "Thêm sản phẩm" ở trên để chọn.
                  </td>
                </tr>
              ) : (
                addonProducts.map((p) => (
                  <tr key={p.productId} className="hover:bg-slate-50/50 dark:hover:bg-neutral-800/40">
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {p.name}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                            <span className="font-mono text-indigo-600">{p.sku}</span>
                            {p.colorName && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{p.colorName}</Badge>}
                            {p.sizeName && <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4">{p.sizeName}</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="p-3 font-medium text-slate-500 line-through">
                      ₫{p.originalPrice.toLocaleString("vi-VN")}
                    </td>

                    <td className="p-3">
                      {dealType === "FREE_GIFT" ? (
                        <div className="flex items-center gap-1.5">
                          <Badge className="bg-emerald-600 text-white font-bold text-xs px-2.5 py-0.5">
                            0 đ (Miễn phí)
                          </Badge>
                        </div>
                      ) : (
                        <div className="relative w-32">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            đ
                          </span>
                          <Input
                            value={formatThousandDots(p.specialPrice)}
                            onChange={(e) => handleAddonPriceChange(p.productId, e.target.value)}
                            className="h-8 pl-6 pr-2 text-xs font-bold rounded-lg text-orange-600"
                          />
                        </div>
                      )}
                    </td>

                    <td className="p-3 text-center">
                      <span className={`font-semibold ${p.stockQuantity > 0 ? "text-slate-700" : "text-rose-500"}`}>
                        {p.stockQuantity}
                      </span>
                    </td>

                    <td className="p-3 text-center">
                      <Switch
                        checked={p.isActive}
                        onCheckedChange={() =>
                          setAddonProducts((prev) =>
                            prev.map((it) =>
                              it.productId === p.productId ? { ...it, isActive: !it.isActive } : it
                            )
                          )
                        }
                      />
                    </td>

                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteAddon(p.productId)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer actions */}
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
            disabled={isSubmitting || mainProducts.length === 0 || addonProducts.length === 0}
            className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl px-6 h-10 text-xs font-bold shadow-md shadow-orange-500/25"
          >
            {isSubmitting ? "Đang lưu..." : "Lưu Chương Trình Deal Sốc"}
          </Button>
        </div>
      </div>

      {/* Product Selection Modal */}
      <ProductSelectionModal
        isOpen={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        onConfirm={handleConfirmPicker}
        products={availableProducts}
        alreadySelectedIds={
          pickerTarget === "MAIN"
            ? mainProducts.map((p) => p.productId)
            : addonProducts.map((p) => p.productId)
        }
        title={
          pickerTarget === "MAIN"
            ? "Chọn Sản Phẩm Chính"
            : dealType === "FREE_GIFT"
            ? "Chọn Sản Phẩm Quà Tặng (0đ)"
            : "Chọn Sản Phẩm Mua Kèm Deal Sốc"
        }
      />
    </div>
  );
}
