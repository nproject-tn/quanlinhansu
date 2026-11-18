"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { Search, X, ChevronDown, Check, Sparkles, Package, Tag } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ProductSearchItem {
  id: string;
  name: string;
  sku: string;
  colorName?: string | null;
  sizeName?: string | null;
  classificationAttributes?: Array<{ groupName: string; optionName: string; code: string }> | null;
  costPrice?: number;
  sellingPrice?: number;
  imageUrl?: string | null;
}

function getItemTierLabels(item: ProductSearchItem) {
  const attrs = item.classificationAttributes && Array.isArray(item.classificationAttributes) ? item.classificationAttributes : [];
  const tier1ShortLabel = attrs[0]?.groupName?.trim() || "Màu";
  let tier2Label = "Size";
  if (attrs.length >= 3) {
    tier2Label = `${attrs[1]?.groupName?.trim() || "Phân loại 2"} • ${attrs[2]?.groupName?.trim() || "Phân loại 3"}`;
  } else if (attrs.length >= 2 && attrs[1]?.groupName?.trim()) {
    tier2Label = attrs[1].groupName.trim();
  }
  return { tier1ShortLabel, tier2Label };
}

export interface ProductSearchComboboxProps {
  products: ProductSearchItem[];
  selectedProductId?: string;
  selectedProduct?: ProductSearchItem | null;
  onSelect: (product: ProductSearchItem | null) => void;
  /** Tên sản phẩm chính trong cụm đang chọn (nếu có) để ưu tiên gợi ý các biến thể khác */
  preferredProductName?: string;
  /** Mã 5 ký tự đầu SKU của cụm đang chọn để gom nhóm biến thể */
  preferredSkuPrefix?: string;
  /** Danh sách ID biến thể đã được thêm vào đơn hàng để gắn cờ "Đã thêm" */
  alreadySelectedIds?: string[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/** Chuẩn hóa xâu tiếng Việt không dấu để tìm kiếm thông minh như Google */
function removeVietnameseTones(str: string): string {
  return (str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function ProductSearchCombobox({
  products,
  selectedProductId,
  selectedProduct,
  onSelect,
  preferredProductName,
  preferredSkuPrefix,
  alreadySelectedIds = [],
  placeholder = "Gõ tên, màu sắc hoặc mã SKU...",
  disabled = false,
  className,
}: ProductSearchComboboxProps) {
  // Tìm sản phẩm đang chọn từ props
  const currentSelected = useMemo(() => {
    if (selectedProduct) return selectedProduct;
    if (selectedProductId) return products.find((p) => p.id === selectedProductId) || null;
    return null;
  }, [selectedProduct, selectedProductId, products]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
    width: 320,
    maxHeight: 320,
    placement: "bottom" as "bottom" | "top",
  });

  const triggerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Format nhãn hiển thị khi đã chọn sản phẩm
  const formatLabel = useCallback((p: ProductSearchItem) => {
    const colorPart = p.colorName ? ` • ${p.colorName}` : "";
    const sizePart = p.sizeName ? ` (${p.sizeName})` : "";
    const skuPart = p.sku ? ` [SKU: ${p.sku}]` : "";
    return `${p.name}${colorPart}${sizePart}${skuPart}`;
  }, []);

  // Tính toán vị trí Menu Dropdown theo tọa độ Fixed
  const updateMenuPlacement = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;

    const rect = triggerRef.current.getBoundingClientRect();
    const viewportPadding = 12;
    const gap = 6;
    // Bảng tìm kiếm mở rộng tối thiểu 360px hoặc bằng kích thước ô
    const panelWidth = Math.min(Math.max(rect.width, 360), Math.max(window.innerWidth - viewportPadding * 2, 280));
    
    const spaceBelow = window.innerHeight - rect.bottom - viewportPadding - gap;
    const spaceAbove = rect.top - viewportPadding - gap;
    
    const placeBottom = spaceBelow >= 200 || spaceBelow >= spaceAbove;
    const maxHeight = Math.min(placeBottom ? spaceBelow : spaceAbove, 340);

    const top = placeBottom ? rect.bottom + gap : Math.max(rect.top - maxHeight - gap, viewportPadding);
    
    // Căn trái hoặc ép lề để không bao giờ tràn màn hình
    let left = rect.left;
    if (left + panelWidth > window.innerWidth - viewportPadding) {
      left = Math.max(viewportPadding, window.innerWidth - panelWidth - viewportPadding);
    }
    if (left < viewportPadding) {
      left = viewportPadding;
    }

    setMenuPosition({
      top,
      left,
      width: panelWidth,
      maxHeight,
      placement: placeBottom ? "bottom" : "top",
    });
  }, []);

  // Mở menu khi click vào ô tìm kiếm
  const handleOpenMenu = () => {
    if (disabled) return;
    setOpen(true);
    setQuery("");
    setActiveIndex(-1);
    updateMenuPlacement();
  };

  // Lọc sản phẩm theo query
  const cleanQuery = useMemo(() => removeVietnameseTones(query), [query]);

  // Kiểm tra xem sản phẩm có thuộc cùng dòng với sản phẩm đã chọn không
  const isSiblingOfCurrent = useCallback(
    (p: ProductSearchItem) => {
      if (preferredProductName && p.name.trim().toLowerCase() === preferredProductName.trim().toLowerCase()) {
        return true;
      }
      if (
        preferredSkuPrefix &&
        preferredSkuPrefix.length >= 3 &&
        p.sku.trim().toUpperCase().startsWith(preferredSkuPrefix.trim().toUpperCase())
      ) {
        return true;
      }
      return false;
    },
    [preferredProductName, preferredSkuPrefix]
  );

  // Phân loại danh sách sản phẩm theo mức độ ưu tiên
  const { siblingSuggestions, otherSuggestions, totalFilteredCount } = useMemo(() => {
    const filtered = products.filter((p) => {
      if (!cleanQuery) return true;
      const nameMatch = removeVietnameseTones(p.name).includes(cleanQuery);
      const skuMatch = removeVietnameseTones(p.sku).includes(cleanQuery);
      const colorMatch = p.colorName ? removeVietnameseTones(p.colorName).includes(cleanQuery) : false;
      const sizeMatch = p.sizeName ? removeVietnameseTones(p.sizeName).includes(cleanQuery) : false;
      return nameMatch || skuMatch || colorMatch || sizeMatch;
    });

    const siblings: ProductSearchItem[] = [];
    const others: ProductSearchItem[] = [];

    filtered.forEach((p) => {
      if (isSiblingOfCurrent(p)) {
        siblings.push(p);
      } else {
        others.push(p);
      }
    });

    // Ưu tiên biến thể chưa chọn lên đầu trong nhóm biến thể cùng dòng
    siblings.sort((a, b) => {
      const aSelected = alreadySelectedIds.includes(a.id);
      const bSelected = alreadySelectedIds.includes(b.id);
      if (aSelected && !bSelected) return 1;
      if (!aSelected && bSelected) return -1;
      return a.sku.localeCompare(b.sku);
    });

    return {
      siblingSuggestions: siblings,
      otherSuggestions: others,
      totalFilteredCount: filtered.length,
    };
  }, [products, cleanQuery, isSiblingOfCurrent, alreadySelectedIds]);

  // Danh sách phẳng để điều hướng bằng phím mũi tên
  const flattenedList = useMemo(() => {
    return [...siblingSuggestions, ...otherSuggestions];
  }, [siblingSuggestions, otherSuggestions]);

  // Click chọn 1 sản phẩm
  const handleSelectItem = (item: ProductSearchItem) => {
    onSelect(item);
    setOpen(false);
    setQuery("");
  };

  // Xóa lựa chọn hiện tại để tìm lại
  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(null);
    setQuery("");
    inputRef.current?.focus();
    setOpen(true);
    updateMenuPlacement();
  };

  // Xử lý phím (ArrowUp, ArrowDown, Enter, Esc)
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        handleOpenMenu();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev < flattenedList.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : flattenedList.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < flattenedList.length) {
        handleSelectItem(flattenedList[activeIndex]);
      } else if (flattenedList.length === 1) {
        handleSelectItem(flattenedList[0]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  // Cuộn item đang active vào tầm nhìn
  useEffect(() => {
    if (activeIndex >= 0 && menuRef.current) {
      const activeEl = menuRef.current.querySelector(`[data-index="${activeIndex}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }, [activeIndex]);

  // Click outside để đóng menu
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleWindowChange = () => updateMenuPlacement();

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleWindowChange, true);
    window.addEventListener("resize", handleWindowChange);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleWindowChange, true);
      window.removeEventListener("resize", handleWindowChange);
    };
  }, [open, updateMenuPlacement]);

  // Cập nhật vị trí khi mở
  useEffect(() => {
    if (open) {
      updateMenuPlacement();
      const raf = requestAnimationFrame(updateMenuPlacement);
      return () => cancelAnimationFrame(raf);
    }
  }, [open, updateMenuPlacement]);

  return (
    <div ref={triggerRef} className={cn("relative w-full", className)}>
      {/* Ô Nhập Tìm Kiếm Tích Hợp Hiển Thị Trực Quan */}
      <div
        onClick={() => {
          handleOpenMenu();
          inputRef.current?.focus();
        }}
        className={cn(
          "flex items-center gap-2 h-8 px-2.5 rounded-lg border transition-all cursor-text text-xs",
          "bg-white dark:bg-[#18181B] text-neutral-900 dark:text-neutral-100",
          open
            ? "border-neutral-900 dark:border-white ring-1 ring-neutral-900 dark:ring-white shadow-xs"
            : "border-neutral-200 dark:border-neutral-700/80 hover:border-neutral-400 dark:hover:border-neutral-500",
          disabled && "opacity-55 cursor-not-allowed pointer-events-none"
        )}
      >
        <Search className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0" />

        {/* Input gõ tìm kiếm thông minh */}
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={open ? query : currentSelected ? formatLabel(currentSelected) : ""}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            if (!open) setOpen(true);
          }}
          onFocus={handleOpenMenu}
          onKeyDown={handleKeyDown}
          placeholder={currentSelected ? formatLabel(currentSelected) : placeholder}
          className={cn(
            "flex-1 min-w-0 bg-transparent border-none outline-hidden p-0 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500",
            !open && currentSelected && "font-medium"
          )}
        />

        {/* Nút xóa nhanh lựa chọn */}
        {currentSelected && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="p-0.5 rounded-sm text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors shrink-0"
            title="Xóa để tìm sản phẩm khác"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Mũi tên chỉ báo */}
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 transition-transform shrink-0",
            open && "rotate-180 text-neutral-900 dark:text-white"
          )}
        />
      </div>

      {/* Menu Gợi Ý Dạng Bảng Thả Xuống (Render qua React Portal) */}
      {mounted &&
        open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: `${menuPosition.top}px`,
              left: `${menuPosition.left}px`,
              width: `${menuPosition.width}px`,
              maxHeight: `${menuPosition.maxHeight}px`,
            }}
            className={cn(
              "z-[99999] overflow-hidden rounded-xl shadow-2xl border transition-all animate-in fade-in-0 zoom-in-95 duration-100 ease-out",
              "bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/90 text-neutral-900 dark:text-neutral-100 backdrop-blur-xl"
            )}
          >
            {/* Header thông báo tìm kiếm */}
            <div className="px-3 py-1.5 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#202025]/70 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span className="flex items-center gap-1">
                <Search className="h-3 w-3" />
                {cleanQuery ? (
                  <span>
                    Kết quả tìm kiếm cho: <strong className="text-neutral-900 dark:text-white font-mono">"{query}"</strong>
                  </span>
                ) : (
                  <span>Chọn sản phẩm từ danh mục ({products.length} biến thể)</span>
                )}
              </span>
              <span className="font-mono text-[10px] text-neutral-400">
                {totalFilteredCount} kết quả
              </span>
            </div>

            {/* Danh sách cuộn các gợi ý */}
            <div
              className="overflow-y-auto table-scrollbar hover-scrollbars p-1 divide-y divide-neutral-100/50 dark:divide-neutral-800/50"
              style={{ maxHeight: `${menuPosition.maxHeight - 36}px` }}
            >
              {totalFilteredCount === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-neutral-400 dark:text-neutral-500">
                  <Package className="h-6 w-6 mx-auto mb-2 text-neutral-300 dark:text-neutral-600" />
                  <p>Không tìm thấy sản phẩm nào khớp với <strong>"{query}"</strong></p>
                  <p className="text-[10px] mt-1 text-neutral-400">Thử tìm theo tên, màu sắc hoặc mã SKU khác.</p>
                </div>
              ) : (
                <>
                  {/* PHẦN 1: GỢI Ý CÁC BIẾN THỂ CÙNG DÒNG VỚI SẢN PHẨM ĐÃ CHỌN */}
                  {siblingSuggestions.length > 0 && (
                    <div className="pb-1.5 mb-1">
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1 select-none">
                        <Sparkles className="h-3 w-3" />
                        <span>Biến thể cùng sản phẩm ({preferredProductName || siblingSuggestions[0]?.name})</span>
                      </div>
                      <div className="space-y-0.5">
                        {siblingSuggestions.map((item) => {
                          const flatIdx = flattenedList.findIndex((x) => x.id === item.id);
                          const isCurrent = item.id === currentSelected?.id;
                          const isAlreadyInPo = alreadySelectedIds.includes(item.id);
                          const isHighlighted = flatIdx === activeIndex;

                          return (
                            <button
                              key={`sib-${item.id}`}
                              data-index={flatIdx}
                              type="button"
                              onClick={() => handleSelectItem(item)}
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              className={cn(
                                "w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2",
                                isHighlighted
                                  ? "bg-neutral-100 dark:bg-[#26262C] text-neutral-900 dark:text-white"
                                  : "hover:bg-neutral-50 dark:hover:bg-white/5",
                                isCurrent && "bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold"
                              )}
                            >
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                  <span>{item.name}</span>
                                  {isAlreadyInPo && !isCurrent && (
                                    <span className="text-[9px] px-1 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 font-normal">
                                      Đã thêm
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                    {item.sku}
                                  </span>
                                  {item.colorName && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-100/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400">
                                      {getItemTierLabels(item).tier1ShortLabel}: {item.colorName}
                                    </span>
                                  )}
                                  {item.sizeName && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-100/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400 font-mono">
                                      {getItemTierLabels(item).tier2Label}: {item.sizeName}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                {item.costPrice && item.costPrice > 0 ? (
                                  <span className="font-mono text-[11px] font-bold text-neutral-900 dark:text-white block">
                                    {item.costPrice.toLocaleString("vi-VN")} ₫
                                  </span>
                                ) : null}
                                {isCurrent && (
                                  <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                    <Check className="h-3 w-3 mr-0.5" /> Đang chọn
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* PHẦN 2: TẤT CẢ SẢN PHẨM KHÁC */}
                  {otherSuggestions.length > 0 && (
                    <div className="pt-1">
                      {siblingSuggestions.length > 0 && (
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center gap-1 select-none">
                          <Tag className="h-3 w-3" />
                          <span>Tất cả sản phẩm khác</span>
                        </div>
                      )}
                      <div className="space-y-0.5">
                        {otherSuggestions.map((item) => {
                          const flatIdx = flattenedList.findIndex((x) => x.id === item.id);
                          const isCurrent = item.id === currentSelected?.id;
                          const isAlreadyInPo = alreadySelectedIds.includes(item.id);
                          const isHighlighted = flatIdx === activeIndex;

                          return (
                            <button
                              key={`oth-${item.id}`}
                              data-index={flatIdx}
                              type="button"
                              onClick={() => handleSelectItem(item)}
                              onMouseEnter={() => setActiveIndex(flatIdx)}
                              className={cn(
                                "w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2",
                                isHighlighted
                                  ? "bg-neutral-100 dark:bg-[#26262C] text-neutral-900 dark:text-white"
                                  : "hover:bg-neutral-50 dark:hover:bg-white/5",
                                isCurrent && "bg-neutral-100/90 dark:bg-[#26262C] text-neutral-900 dark:text-white font-semibold"
                              )}
                            >
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                  <span>{item.name}</span>
                                  {isAlreadyInPo && !isCurrent && (
                                    <span className="text-[9px] px-1 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500 font-normal">
                                      Đã thêm
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                    {item.sku}
                                  </span>
                                  {item.colorName && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-100/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400">
                                      {getItemTierLabels(item).tier1ShortLabel}: {item.colorName}
                                    </span>
                                  )}
                                  {item.sizeName && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-neutral-100/80 dark:bg-neutral-800/80 text-neutral-600 dark:text-neutral-400 font-mono">
                                      {getItemTierLabels(item).tier2Label}: {item.sizeName}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                {item.costPrice && item.costPrice > 0 ? (
                                  <span className="font-mono text-[11px] font-bold text-neutral-900 dark:text-white block">
                                    {item.costPrice.toLocaleString("vi-VN")} ₫
                                  </span>
                                ) : null}
                                {isCurrent && (
                                  <span className="inline-flex items-center text-neutral-800 dark:text-neutral-200 text-[10px] font-bold">
                                    <Check className="h-3 w-3 mr-0.5" /> Đang chọn
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
