"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  X,
  Check,
  Package,
  Layers,
  CheckSquare,
  Square,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface ProductSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (selectedProducts: any[]) => void;
  products: any[];
  alreadySelectedIds?: string[];
  title?: string;
}

export function ProductSelectionModal({
  isOpen,
  onClose,
  onConfirm,
  products = [],
  alreadySelectedIds = [],
  title = "Chọn sản phẩm tham gia khuyến mãi",
}: ProductSelectionModalProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Reset / initialize selection when modal opens
  React.useEffect(() => {
    if (isOpen) {
      setSelectedIds(new Set(alreadySelectedIds));
      setSearch("");
      setSelectedCategory("ALL");
    }
  }, [isOpen, alreadySelectedIds]);

  // Extract unique categories for filter
  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      if (p.category?.id && p.category?.name) {
        map.set(p.category.id, p.category.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [products]);

  // Filter products by search & category
  const filteredProducts = useMemo(() => {
    const s = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !s ||
        (p.name && p.name.toLowerCase().includes(s)) ||
        (p.sku && p.sku.toLowerCase().includes(s)) ||
        (p.barcode && p.barcode.toLowerCase().includes(s));
      const matchCat =
        selectedCategory === "ALL" || p.category?.id === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, search, selectedCategory]);

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const isAllFilteredSelected = useMemo(() => {
    if (filteredProducts.length === 0) return false;
    return filteredProducts.every((p) => selectedIds.has(p.id));
  }, [filteredProducts, selectedIds]);

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (isAllFilteredSelected) {
        for (const p of filteredProducts) {
          next.delete(p.id);
        }
      } else {
        for (const p of filteredProducts) {
          next.add(p.id);
        }
      }
      return next;
    });
  };

  const handleConfirm = () => {
    const selectedList = products.filter((p) => selectedIds.has(p.id));
    onConfirm(selectedList);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#18181B] rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between bg-slate-50/50 dark:bg-[#202025]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                Chọn sản phẩm hoặc biến thể để thêm vào chương trình ưu đãi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-neutral-800 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-4 border-b border-slate-100 dark:border-neutral-800 grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-[#18181B]">
          <div className="sm:col-span-8 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên sản phẩm, mã SKU, mã vạch..."
              className="pl-9 pr-3 h-10 text-xs rounded-xl"
              autoFocus
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full h-10 px-3 text-xs rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-slate-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="ALL">Tất cả danh mục ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action bar above table */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-[#202025] border-b border-slate-100 dark:border-neutral-800 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={toggleSelectAllFiltered}
            className="flex items-center gap-2 font-medium text-slate-700 dark:text-neutral-200 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
          >
            {isAllFilteredSelected ? (
              <CheckSquare className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>Chọn tất cả hiển thị ({filteredProducts.length})</span>
          </button>
          <div className="text-slate-500 dark:text-neutral-400">
            Đã chọn:{" "}
            <span className="font-bold text-orange-600 dark:text-orange-400">
              {selectedIds.size}
            </span>{" "}
            sản phẩm
          </div>
        </div>

        {/* Products List Table */}
        <div className="flex-1 overflow-y-auto max-h-[50vh] divide-y divide-slate-100 dark:divide-neutral-800">
          {filteredProducts.length === 0 ? (
            <div className="p-12 text-center text-slate-400 dark:text-neutral-500">
              <Package className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm">Không tìm thấy sản phẩm nào phù hợp</p>
            </div>
          ) : (
            filteredProducts.map((p) => {
              const isChecked = selectedIds.has(p.id);
              const stock = p.quantity !== undefined ? p.quantity : (p.stockQuantity ?? 0);
              const price = p.sellingPrice ?? 0;

              return (
                <div
                  key={p.id}
                  onClick={() => toggleSelectOne(p.id)}
                  className={`flex items-center gap-4 px-5 py-3 cursor-pointer transition-colors ${
                    isChecked
                      ? "bg-orange-50/50 dark:bg-orange-950/20"
                      : "hover:bg-slate-50 dark:hover:bg-neutral-800/50"
                  }`}
                >
                  <button
                    type="button"
                    className="text-slate-400 hover:text-orange-600 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectOne(p.id);
                    }}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300 dark:text-neutral-600" />
                    )}
                  </button>

                  {/* Thumbnail */}
                  <div className="w-12 h-12 rounded-lg bg-slate-100 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 overflow-hidden flex items-center justify-center shrink-0">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-slate-300 dark:text-neutral-600" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                      {p.name}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-neutral-400 flex-wrap">
                      <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                        {p.sku || "Chưa có SKU"}
                      </span>
                      {p.colorName && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 px-1.5 h-4 bg-slate-50 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
                        >
                          {p.colorName}
                        </Badge>
                      )}
                      {p.sizeName && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0 px-1.5 h-4 bg-slate-50 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
                        >
                          {p.sizeName}
                        </Badge>
                      )}
                      {p.category?.name && (
                        <span className="text-[11px] text-slate-400">
                          • {p.category.name}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Price & Stock */}
                  <div className="text-right shrink-0">
                    <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                      {price.toLocaleString("vi-VN")} đ
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                      Kho:{" "}
                      <span
                        className={
                          stock > 0
                            ? "font-semibold text-emerald-600 dark:text-emerald-400"
                            : "font-semibold text-rose-500"
                        }
                      >
                        {stock}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-neutral-800 bg-slate-50/50 dark:bg-[#202025] flex items-center justify-between">
          <div className="text-xs text-slate-600 dark:text-neutral-300">
            Đã chọn{" "}
            <span className="font-bold text-orange-600 dark:text-orange-400">
              {selectedIds.size}
            </span>{" "}
            sản phẩm
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="rounded-xl h-9 text-xs"
            >
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirm}
              className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 text-xs font-semibold px-5 shadow-sm shadow-orange-500/20"
            >
              Xác nhận thêm ({selectedIds.size})
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

