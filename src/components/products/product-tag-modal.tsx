"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import {
  Printer,
  X,
  Tag,
  SlidersHorizontal,
  RotateCcw,
  Check,
  ShieldAlert,
  Factory,
  Globe,
  Package,
  AlertTriangle,
  Barcode as BarcodeIcon,
} from "lucide-react";
import { formatThousandDots } from "@/lib/utils";
import { getCountryIsoCode } from "@/lib/sku-engine";

export type ReprintProductItem = {
  id: string;
  name: string;
  brandName?: string | null;
  brandCode?: string | null;
  sku: string;
  barcode: string;
  colorName?: string | null;
  colorCode?: string | null;
  sizeName?: string | null;
  sizeCode?: string | null;
  unit: string;
  quantity?: number;
  costPrice: number;
  sellingPrice: number;
  barcodeNeedsReprint?: boolean;
  category?: { name: string };
  subcategory?: { name: string };
  manufacturer?: { id?: string; name: string; code: string; country?: string | null } | null;
};

export type ReprintBatchSource = {
  id: string;
  code: string;
  batchCode: string;
  status: string;
  manufacturerId?: string | null;
  manufacturerName: string;
  manufacturerCode?: string | null;
  country?: string | null;
  orderDate: string;
  receivedDate?: string | null;
  productId?: string | null;
  sku?: string | null;
  orderQuantity: number;
  qcPassedQuantity: number;
  items?: Array<{
    productId?: string | null;
    sku?: string | null;
    colorName?: string | null;
    sizeName?: string | null;
    orderQuantity: number;
    qcPassedQuantity?: number;
  }>;
  colorName?: string | null;
  sizeName?: string | null;
};

export type ReprintManufacturerOption = {
  id: string;
  code: string;
  name: string;
  country?: string | null;
};

export type ReprintAuditPayload = {
  source: "INVENTORY_REPRINT";
  labelType: "RETAIL_HANGTAG";
  labelSize: string;
  factoryOrderId?: string | null;
  poCode?: string | null;
  batchCode?: string | null;
  manufacturerName?: string | null;
  reason: string;
  items: Array<{
    productId: string;
    productName: string;
    sku: string;
    barcode: string;
    variantLabel?: string | null;
    printedQuantity: number;
  }>;
};

type ProductTagProps = {
  /** Single product or multiple variants of a product group */
  products: ReprintProductItem[];
  /** Display title for modal header (e.g., product group name) */
  groupTitle?: string;
  /** All company factory orders used to resolve real in-stock batches & manufacturers */
  factoryOrders?: ReprintBatchSource[];
  /** All company manufacturers (for filtering & fallback opening-stock assignment) */
  manufacturers?: ReprintManufacturerOption[];
  isOpen: boolean;
  onClose: () => void;
  onPrinted?: (productId: string) => void;
  onLogPrint?: (payload: ReprintAuditPayload) => Promise<void>;
};

export type TagConfig = {
  widthCm: number;
  heightCm: number;
  showQr: boolean;
  showBarcode: boolean;
  showSku: boolean;
  showPoCode: boolean;
  showName: boolean;
  showColor: boolean;
  showSize: boolean;
  showPrice: boolean;
  showMadeIn: boolean;
  showBrandSide: boolean;
  showCategorySide: boolean;
  showQcPass: boolean;
};

const DEFAULT_TAG_CONFIG: TagConfig = {
  widthCm: 3.5,
  heightCm: 6.0,
  showQr: true,
  showBarcode: true,
  showSku: true,
  showPoCode: true,
  showName: true,
  showColor: true,
  showSize: true,
  showPrice: true,
  showMadeIn: true,
  showBrandSide: true,
  showCategorySide: true,
  showQcPass: true,
};

type InStockTagEntry = {
  entryId: string;
  product: ReprintProductItem;
  batchId: string | null;
  batchCode: string;
  poCode: string | null;
  manufacturerKey: string;
  manufacturerName: string;
  manufacturerCode: string;
  country: string;
  receivedDate: string | null;
  receivedQty: number | null;
  availableStock: number;
  originSource: "RECEIVED_PO" | "PENDING_PO" | "OPENING_STOCK";
};

// Vector SVG EAN-8 Barcode Generator
function renderEan8Svg(barcode: string) {
  if (!barcode || barcode.length !== 8) return null;

  const L_PATTERNS = [
    "0001101", "0011001", "0010011", "0111101", "0100011",
    "0110001", "0101111", "0111011", "0110111", "0001011"
  ];
  const R_PATTERNS = [
    "1110010", "1100110", "1101100", "1000010", "1011100",
    "1001110", "1010000", "1000100", "1001000", "1110100"
  ];

  let bits = "101";
  for (let i = 0; i < 4; i++) {
    const d = parseInt(barcode[i], 10) || 0;
    bits += L_PATTERNS[d];
  }
  bits += "01010";
  for (let i = 4; i < 8; i++) {
    const d = parseInt(barcode[i], 10) || 0;
    bits += R_PATTERNS[d];
  }
  bits += "101";

  const moduleWidth = 2.0;
  const svgWidth = bits.length * moduleWidth;
  const totalHeight = 64;
  const dataBarHeight = 50;
  const guardBarHeight = 62;

  return (
    <svg
      viewBox={`0 0 ${svgWidth} ${totalHeight}`}
      preserveAspectRatio="none"
      className="w-full h-full"
      style={{ display: "block" }}
    >
      {bits.split("").map((bit, idx) => {
        if (bit === "0") return null;
        const isGuard = idx < 3 || (idx >= 31 && idx < 36) || idx >= 64;
        const h = isGuard ? guardBarHeight : dataBarHeight;
        return (
          <rect
            key={idx}
            x={idx * moduleWidth}
            y={0}
            width={moduleWidth}
            height={h}
            fill="#000000"
          />
        );
      })}
      <text
        x={17 * moduleWidth}
        y={60}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fontFamily="Arial, Helvetica, sans-serif"
        letterSpacing="0.8"
        fill="#000000"
      >
        {barcode.slice(0, 4)}
      </text>
      <text
        x={49 * moduleWidth}
        y={60}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fontFamily="Arial, Helvetica, sans-serif"
        letterSpacing="0.8"
        fill="#000000"
      >
        {barcode.slice(4, 8)}
      </text>
    </svg>
  );
}

function formatMadeIn(country?: string | null) {
  if (!country || !country.trim()) return "MADE IN VIETNAM";
  const raw = country.trim().toUpperCase();
  if (raw.startsWith("MADE IN")) return raw;

  const normalized = raw
    .replace(/VIỆT NAM|VIETNAM/g, "VIETNAM")
    .replace(/TRUNG QUỐC|CHINA/g, "CHINA")
    .replace(/HÀN QUỐC|KOREA/g, "KOREA")
    .replace(/NHẬT BẢN|JAPAN/g, "JAPAN")
    .replace(/THÁI LAN|THAILAND/g, "THAILAND")
    .replace(/MỸ|USA|UNITED STATES/g, "USA");

  return `MADE IN ${normalized}`;
}

export function ProductTagPrintModal({
  products,
  groupTitle,
  factoryOrders = [],
  manufacturers = [],
  isOpen,
  onClose,
  onPrinted,
  onLogPrint,
}: ProductTagProps) {
  const [mounted, setMounted] = useState(false);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Manufacturer filter & active preview selection
  const [selectedMfrKey, setSelectedMfrKey] = useState<string>("ALL");
  const [focusedEntryId, setFocusedEntryId] = useState<string>("");
  const [entryQuantities, setEntryQuantities] = useState<Record<string, number>>({});
  const [entryQtyStrs, setEntryQtyStrs] = useState<Record<string, string>>({});

  // Mandatory Reprint Audit Reason
  const [reprintReason, setReprintReason] = useState<string>("");
  const [reasonError, setReasonError] = useState<string>("");
  const [isLoggingPrint, setIsLoggingPrint] = useState(false);

  // Tag Customization State
  const [config, setConfig] = useState<TagConfig>(DEFAULT_TAG_CONFIG);
  const [showCustomizer, setShowCustomizer] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("product_tag_config");
      if (saved) {
        setConfig({ ...DEFAULT_TAG_CONFIG, ...JSON.parse(saved) });
      }
    } catch {
      // Ignore
    }
  }, []);

  const updateConfig = (key: keyof TagConfig, val: any) => {
    setConfig((prev) => {
      const updated = { ...prev, [key]: val };
      try {
        localStorage.setItem("product_tag_config", JSON.stringify(updated));
      } catch {
        // Ignore
      }
      return updated;
    });
  };

  const resetConfig = () => {
    setConfig(DEFAULT_TAG_CONFIG);
    try {
      localStorage.setItem("product_tag_config", JSON.stringify(DEFAULT_TAG_CONFIG));
    } catch {}
  };

  // Build list of ONLY IN-STOCK tag entries (variants with quantity > 0 paired with their real batches/manufacturers)
  const { inStockEntries, outOfStockCount } = useMemo(() => {
    const entries: InStockTagEntry[] = [];
    let oosCount = 0;

    for (const p of products) {
      const stock = p.quantity || 0;
      if (stock <= 0) {
        oosCount += 1;
        continue;
      }

      const pSkuLower = (p.sku || "").trim().toLowerCase();
      const matchesVariant = (it: {
        productId?: string | null;
        sku?: string | null;
        colorName?: string | null;
        sizeName?: string | null;
      }) => {
        if (it.productId) return it.productId === p.id;
        if (pSkuLower && it.sku && it.sku.trim().toLowerCase() === pSkuLower) {
          const cOk = !it.colorName || !p.colorName || it.colorName.trim().toLowerCase() === p.colorName.trim().toLowerCase();
          const sOk = !it.sizeName || !p.sizeName || it.sizeName.trim().toLowerCase() === p.sizeName.trim().toLowerCase();
          return cOk && sOk;
        }
        return false;
      };

      const matchingOrders = factoryOrders.filter((o) => {
        if (o.items && o.items.length > 0) {
          return o.items.some((it) => matchesVariant(it));
        }
        return matchesVariant(o);
      });

      const receivedOrders = matchingOrders.filter(
        (o) => o.status === "COMPLETED" || o.status === "PARTIAL_RETURN"
      );
      const pendingOrders = matchingOrders.filter(
        (o) => o.status !== "COMPLETED" && o.status !== "PARTIAL_RETURN"
      );

      const ordersToUse = receivedOrders.length > 0 ? receivedOrders : pendingOrders;
      const originType: "RECEIVED_PO" | "PENDING_PO" =
        receivedOrders.length > 0 ? "RECEIVED_PO" : "PENDING_PO";

      if (ordersToUse.length > 0) {
        for (const o of ordersToUse) {
          const matchedMfr =
            manufacturers.find(
              (m) =>
                (o.manufacturerId && m.id === o.manufacturerId) ||
                m.name.trim().toLowerCase() === (o.manufacturerName || "").trim().toLowerCase()
            ) || null;
          const mfrKey = matchedMfr?.id || o.manufacturerId || `NAME:${o.manufacturerName}`;
          const mfrCode = o.manufacturerCode || matchedMfr?.code || "";
          const country = o.country || matchedMfr?.country || p.manufacturer?.country || "Việt Nam";
          const matchedItem = o.items?.find((it) => matchesVariant(it));
          const recQty =
            originType === "RECEIVED_PO"
              ? matchedItem?.qcPassedQuantity ?? o.qcPassedQuantity ?? matchedItem?.orderQuantity ?? o.orderQuantity
              : matchedItem?.orderQuantity ?? o.orderQuantity;

          entries.push({
            entryId: `${p.id}__${o.id}`,
            product: p,
            batchId: o.id,
            batchCode: (o.batchCode || o.code || "").trim().toUpperCase(),
            poCode: o.code || null,
            manufacturerKey: mfrKey,
            manufacturerName: o.manufacturerName || matchedMfr?.name || "Chưa rõ NSX",
            manufacturerCode: mfrCode,
            country,
            receivedDate: o.receivedDate || o.orderDate || null,
            receivedQty: recQty,
            availableStock: stock,
            originSource: originType,
          });
        }
      } else {
        // Product has real stock > 0 (e.g., opening/legacy stock) without a linked PO yet
        const assignedMfr =
          p.manufacturer ||
          (manufacturers.length === 1 ? manufacturers[0] : null);
        const mfrKey = assignedMfr?.id || (assignedMfr ? `NAME:${assignedMfr.name}` : "UNASSIGNED");
        const mfrCode = assignedMfr?.code || "";
        const country = assignedMfr?.country || "Việt Nam";
        const defaultBatchCode = mfrCode
          ? `${getCountryIsoCode(country)}-${mfrCode.padStart(3, "0")}-00`
          : "TON-DAU-KY";

        entries.push({
          entryId: `${p.id}__OPENING`,
          product: p,
          batchId: null,
          batchCode: defaultBatchCode,
          poCode: null,
          manufacturerKey: mfrKey,
          manufacturerName: assignedMfr?.name || "Tồn đầu kỳ (Chưa gán NSX)",
          manufacturerCode: mfrCode,
          country,
          receivedDate: null,
          receivedQty: null,
          availableStock: stock,
          originSource: "OPENING_STOCK",
        });
      }
    }

    return { inStockEntries: entries, outOfStockCount: oosCount };
  }, [products, factoryOrders, manufacturers]);

  // Unique Manufacturer filter options derived from in-stock entries (+ company manufacturers if opening stock exists)
  const manufacturerFilters = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; code: string; country: string; count: number; isOpeningOption?: boolean }
    >();

    for (const e of inStockEntries) {
      const existing = map.get(e.manufacturerKey);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(e.manufacturerKey, {
          key: e.manufacturerKey,
          name: e.manufacturerName,
          code: e.manufacturerCode,
          country: e.country,
          count: 1,
        });
      }
    }

    // If there are opening-stock entries without an assigned manufacturer, allow choosing any company NSX as origin filter
    const hasUnassignedOpening = inStockEntries.some((e) => e.originSource === "OPENING_STOCK" && e.manufacturerKey === "UNASSIGNED");
    if (hasUnassignedOpening) {
      for (const m of manufacturers) {
        if (!map.has(m.id)) {
          map.set(m.id, {
            key: m.id,
            name: m.name,
            code: m.code,
            country: m.country || "Việt Nam",
            count: inStockEntries.filter((e) => e.originSource === "OPENING_STOCK" && e.manufacturerKey === "UNASSIGNED").length,
            isOpeningOption: true,
          });
        }
      }
    }

    return Array.from(map.values());
  }, [inStockEntries, manufacturers]);

  // Filtered in-stock entries based on selected Manufacturer
  const filteredEntries = useMemo(() => {
    if (selectedMfrKey === "ALL") return inStockEntries;

    const directMatches = inStockEntries.filter((e) => e.manufacturerKey === selectedMfrKey);
    if (directMatches.length > 0) return directMatches;

    // If selected manufacturer is applied to unassigned opening-stock items, bind that manufacturer's origin code dynamically
    const chosenMfr = manufacturers.find((m) => m.id === selectedMfrKey);
    if (chosenMfr) {
      return inStockEntries
        .filter((e) => e.originSource === "OPENING_STOCK" && e.manufacturerKey === "UNASSIGNED")
        .map((e) => {
          const country = chosenMfr.country || "Việt Nam";
          const code = chosenMfr.code || "000";
          return {
            ...e,
            manufacturerKey: chosenMfr.id,
            manufacturerName: chosenMfr.name,
            manufacturerCode: code,
            country,
            batchCode: `${getCountryIsoCode(country)}-${code.padStart(3, "0")}-00`,
          };
        });
    }

    return [];
  }, [inStockEntries, selectedMfrKey, manufacturers]);

  // Reset state whenever modal opens for a new product / group
  const productsSignature = products.map((p) => `${p.id}:${p.quantity || 0}`).join("|");
  useEffect(() => {
    if (!isOpen) return;
    setSelectedMfrKey("ALL");
    setReprintReason("");
    setReasonError("");

    const initQty: Record<string, number> = {};
    const initStr: Record<string, string> = {};
    inStockEntries.forEach((entry, idx) => {
      // Pre-select qty = 1 for the first entry (or all if single entry) so user can print immediately or adjust any card
      const defaultQ = idx === 0 ? 1 : 0;
      initQty[entry.entryId] = defaultQ;
      initStr[entry.entryId] = String(defaultQ);
    });
    setEntryQuantities(initQty);
    setEntryQtyStrs(initStr);
    setFocusedEntryId(inStockEntries[0]?.entryId || "");
  }, [isOpen, productsSignature, inStockEntries.length]);

  // Keep focusedEntryId valid when Manufacturer filter changes
  useEffect(() => {
    if (!isOpen) return;
    if (filteredEntries.length > 0 && !filteredEntries.some((e) => e.entryId === focusedEntryId)) {
      setFocusedEntryId(filteredEntries[0].entryId);
    }
  }, [isOpen, filteredEntries, focusedEntryId]);

  // Generate QR codes for every unique barcode in filteredEntries
  const barcodesKey = Array.from(new Set(filteredEntries.map((e) => e.product.barcode).filter(Boolean))).join(",");
  useEffect(() => {
    if (!isOpen || !barcodesKey) return;
    const uniqueBarcodes = barcodesKey.split(",").filter(Boolean);
    uniqueBarcodes.forEach((bc) => {
      QRCode.toDataURL(
        bc,
        {
          errorCorrectionLevel: "M",
          margin: 1,
          width: 300,
          color: { dark: "#000000", light: "#ffffff" },
        },
        (err, url) => {
          if (!err && url) {
            setQrMap((prev) => (prev[bc] === url ? prev : { ...prev, [bc]: url }));
          }
        }
      );
    });
  }, [isOpen, barcodesKey]);

  if (!isOpen || products.length === 0) return null;

  const focusedEntry =
    filteredEntries.find((e) => e.entryId === focusedEntryId) || filteredEntries[0] || null;

  const selectedToPrint = filteredEntries
    .map((entry) => ({
      entry,
      qty: Math.max(0, entryQuantities[entry.entryId] ?? 0),
    }))
    .filter((x) => x.qty > 0);

  const totalTagsToPrint = selectedToPrint.reduce((acc, x) => acc + x.qty, 0);
  const anyExceedsStock = selectedToPrint.some((x) => x.qty > x.entry.availableStock);

  const setQtyForEntry = (entryId: string, nextQty: number) => {
    const safe = Math.max(0, Math.floor(nextQty));
    setEntryQuantities((prev) => ({ ...prev, [entryId]: safe }));
    setEntryQtyStrs((prev) => ({ ...prev, [entryId]: String(safe) }));
  };

  const handlePrint = async () => {
    if (selectedToPrint.length === 0 || totalTagsToPrint <= 0) {
      setReasonError("Vui lòng nhập số lượng in (> 0) cho ít nhất 1 mẫu tem đang có sẵn tồn.");
      return;
    }
    if (!reprintReason.trim()) {
      setReasonError("Vui lòng chọn hoặc nhập lý do in lại tem dự phòng để lưu vào Nhật ký kiểm soát nội bộ.");
      return;
    }
    setReasonError("");

    if (onLogPrint) {
      setIsLoggingPrint(true);
      try {
        // Group audit log per distinct batch so every batch's reprint history is accurately tracked
        const byBatch = new Map<
          string,
          {
            factoryOrderId: string | null;
            poCode: string | null;
            batchCode: string;
            manufacturerName: string;
            items: ReprintAuditPayload["items"];
          }
        >();

        for (const { entry, qty } of selectedToPrint) {
          const groupKey = `${entry.batchId || "OPENING"}__${entry.batchCode}__${entry.manufacturerName}`;
          let bucket = byBatch.get(groupKey);
          if (!bucket) {
            bucket = {
              factoryOrderId: entry.batchId,
              poCode: entry.poCode,
              batchCode: entry.batchCode,
              manufacturerName: entry.manufacturerName,
              items: [],
            };
            byBatch.set(groupKey, bucket);
          }
          bucket.items.push({
            productId: entry.product.id,
            productName: entry.product.name,
            sku: entry.product.sku,
            barcode: entry.product.barcode,
            variantLabel: [entry.product.colorName, entry.product.sizeName].filter(Boolean).join(" • ") || null,
            printedQuantity: qty,
          });
        }

        for (const bucket of byBatch.values()) {
          await onLogPrint({
            source: "INVENTORY_REPRINT",
            labelType: "RETAIL_HANGTAG",
            labelSize: `${config.widthCm}x${config.heightCm}cm`,
            factoryOrderId: bucket.factoryOrderId,
            poCode: bucket.poCode,
            batchCode: bucket.batchCode,
            manufacturerName: bucket.manufacturerName,
            reason: reprintReason.trim(),
            items: bucket.items,
          });
        }
      } catch (err) {
        console.error("Failed to record reprint audit log:", err);
      } finally {
        setIsLoggingPrint(false);
      }
    }

    if (onPrinted) {
      for (const { entry } of selectedToPrint) {
        if (entry.product.barcodeNeedsReprint) {
          onPrinted(entry.product.id);
        }
      }
    }

    setTimeout(() => {
      window.print();
    }, 100);
  };

  // Single Physical Tag Renderer (for preview & print portal)
  const renderSingleTag = (entry: InStockTagEntry, key?: string | number) => {
    const product = entry.product;
    const madeInText = formatMadeIn(entry.country);
    const displayPoCode = entry.batchCode;
    const qrUrl = qrMap[product.barcode] || "";

    const effectiveBrandName = (product.brandName || "").trim();
    let effectiveBrandCode = (product.brandCode || "").trim();
    if (!effectiveBrandCode && effectiveBrandName) {
      const cleanChar = effectiveBrandName.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
      const firstLetter = cleanChar.charAt(0) || "B";
      effectiveBrandCode = `${firstLetter}01`;
    }
    const brandDisplayText = effectiveBrandName
      ? `${effectiveBrandName} ${effectiveBrandCode}`.trim().toUpperCase()
      : effectiveBrandCode;

    return (
      <div
        key={key}
        className="printable-clothing-tag bg-white border-2 border-slate-900 rounded-2xl shadow-xl flex flex-col justify-between overflow-hidden relative shrink-0"
        style={{
          width: `${config.widthCm}cm`,
          height: `${config.heightCm}cm`,
          padding: "1mm 1.5mm",
          boxSizing: "border-box",
          fontFamily: "Arial, sans-serif",
        }}
      >
        {/* 1. RIGHT SIDE MARGIN VERTICAL TEXT */}
        {config.showBrandSide && brandDisplayText && (
          <div
            className="absolute right-0.5 bottom-1.5 text-[5px] font-bold text-slate-800 uppercase tracking-tighter whitespace-nowrap select-none"
            style={{
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
              height: "140px",
              textAlign: "left",
            }}
          >
            {brandDisplayText} {brandDisplayText}
          </div>
        )}

        {/* 2. LEFT SIDE MARGIN VERTICAL TEXT */}
        {config.showCategorySide && (
          <div
            className="absolute left-0.5 bottom-12 text-[4.5px] font-bold text-slate-400 uppercase tracking-tighter whitespace-nowrap select-none"
            style={{
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
              height: "70px",
              textAlign: "left",
            }}
          >
            {product.subcategory?.name || product.category?.name || "HÀNG HOÁ"} /{" "}
            {product.subcategory?.name || product.category?.name || "HÀNG HOÁ"}
          </div>
        )}

        {/* 3. MAIN CONTENT INNER CONTAINER */}
        <div className="flex flex-col justify-between h-full pl-1.5 pr-1.5 py-0">
          {/* TOP HEADER */}
          {(config.showQcPass || config.showQr) && (
            <div className="flex items-center justify-between border-b border-slate-200 pb-0.5">
              <div className="flex items-center">
                {config.showQcPass && (
                  <span className="border border-slate-900 rounded-md px-1 py-0.5 text-[7px] font-bold text-slate-900 uppercase tracking-tight">
                    QC PASS
                  </span>
                )}
              </div>

              {config.showQr && qrUrl && (
                <img src={qrUrl} alt="QR Code" className="h-11 w-11 sm:h-12 sm:w-12 object-contain shrink-0" />
              )}
            </div>
          )}

          {/* MIDDLE PRODUCT DETAILS (3-Code Standard: 1. SKU + 2. Fixed Barcode + 3. PO/Batch) */}
          {(config.showSku || config.showPoCode || config.showName || config.showColor) && (
            <div className="my-0.5 space-y-[1px] text-slate-900">
              {(config.showSku || (config.showPoCode && displayPoCode)) && (
                <div className="flex items-baseline justify-between gap-1">
                  {config.showSku ? (
                    <div className="text-[10.5px] font-bold font-mono tracking-tight leading-none text-slate-900 shrink-0">
                      {product.sku}
                    </div>
                  ) : (
                    <span />
                  )}
                  {config.showPoCode && displayPoCode && (
                    <div className="text-[6.5px] font-mono font-bold tracking-tight leading-none text-slate-700 truncate">
                      PO: {displayPoCode}
                    </div>
                  )}
                </div>
              )}
              {config.showName && (
                <div className="text-[8.5px] font-semibold uppercase truncate leading-none text-slate-900">
                  {product.name}
                </div>
              )}
              {config.showColor && (
                <div className="text-[7.5px] text-slate-600 font-medium uppercase truncate leading-none pt-0.5">
                  {product.colorName ? product.colorName : "CHUẨN"}
                </div>
              )}
            </div>
          )}

          {/* BARCODE GRAPHIC SECTION */}
          {config.showBarcode && (
            <div className="my-0.5 w-full flex-1 min-h-[36px] flex items-stretch justify-stretch overflow-hidden">
              {renderEan8Svg(product.barcode)}
            </div>
          )}

          {/* BOTTOM SIZE & PRICE BOX */}
          {(config.showSize || config.showPrice || config.showMadeIn) && (
            <div className="border border-slate-900 rounded-lg p-0.5 bg-white text-center flex flex-col justify-between">
              {config.showSize && (
                <div className="text-[11px] font-bold text-slate-900 leading-none py-0.5">
                  {product.sizeName ? product.sizeName : "FREESIZE"}
                </div>
              )}

              {(config.showPrice || config.showMadeIn) && (
                <div className="flex items-center justify-between text-[7.5px] font-bold text-slate-900 pt-0.5 border-t border-slate-200 mt-0.5 px-0.5">
                  {config.showPrice ? (
                    <span className="text-emerald-700 font-bold text-[8.5px]">
                      {product.sellingPrice.toLocaleString("vi-VN")} VNĐ
                    </span>
                  ) : (
                    <span />
                  )}
                  {config.showMadeIn ? (
                    <span className="uppercase font-semibold text-[6.5px]">{madeInText}</span>
                  ) : (
                    <span />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const toggleItems: { key: keyof TagConfig; label: string }[] = [
    { key: "showQr", label: "Mã QR Code" },
    { key: "showBarcode", label: "Mã vạch EAN-8" },
    { key: "showSku", label: "Mã SKU sản phẩm" },
    { key: "showPoCode", label: "Mã Lô / PO (Xuất xứ)" },
    { key: "showName", label: "Tên sản phẩm" },
    { key: "showColor", label: "Màu sắc" },
    { key: "showSize", label: "Kích thước / Phân loại" },
    { key: "showPrice", label: "Giá bán sản phẩm" },
    { key: "showMadeIn", label: "Xuất xứ (Made In)" },
    { key: "showBrandSide", label: "Chữ thương hiệu lề phải" },
    { key: "showCategorySide", label: "Chữ chủng loại lề trái" },
    { key: "showQcPass", label: "Huy hiệu QC PASS" },
  ];

  const headerTitle = groupTitle || products[0]?.name || "Sản phẩm";

  return (
    <>
      {/* 1. ON-SCREEN MODAL OVERLAY */}
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5 print:hidden animate-in fade-in duration-150">
        <div className="bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-4xl w-full flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">
          {/* Header Modal */}
          <div className="flex items-center justify-between px-6 py-4 border-b dark:border-neutral-800 bg-white dark:bg-[#202024] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 rounded-xl shrink-0">
                <Tag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2 flex-wrap">
                  <span className="truncate">In lại tem dự phòng — {headerTitle}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 shrink-0">
                    Chỉ hiển thị hàng sẵn tồn • Lưu lịch sử
                  </span>
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Tìm thấy <strong className="text-slate-900 dark:text-white">{inStockEntries.length}</strong> mẫu tem đang có sẵn tồn kho
                  {outOfStockCount > 0 && (
                    <span className="text-rose-500 dark:text-rose-400"> • Đã ẩn {outOfStockCount} biến thể hết hàng (tồn = 0)</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowCustomizer(!showCustomizer)}
                className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                  showCustomizer
                    ? "bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white shadow-sm"
                    : "bg-neutral-50 dark:bg-[#242428] hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-neutral-700"
                }`}
                title="Cấu hình kích thước & trường hiển thị trên tem"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Cấu hình</span>
              </button>

              <button
                onClick={onClose}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {/* CUSTOMIZER PANEL */}
            {showCustomizer && (
              <div className="bg-slate-50/90 dark:bg-[#202024] border border-indigo-100 dark:border-neutral-700 rounded-2xl p-4 space-y-3 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between font-bold text-indigo-950 dark:text-indigo-300 border-b dark:border-neutral-700 pb-2">
                  <span className="flex items-center gap-1.5">
                    <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Tùy chỉnh thiết kế tem ({config.widthCm} × {config.heightCm} cm)
                  </span>
                  <button
                    type="button"
                    onClick={resetConfig}
                    className="text-[11px] text-slate-500 dark:text-neutral-400 hover:text-indigo-600 dark:hover:text-indigo-300 flex items-center gap-1 font-medium"
                  >
                    <RotateCcw className="h-3 w-3" /> Mặc định
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold text-slate-700 dark:text-neutral-200 block">Kích thước tem in (cm):</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { w: 3.5, h: 6.0, label: "3.5 x 6.0 cm" },
                      { w: 3.0, h: 5.0, label: "3.0 x 5.0 cm" },
                      { w: 4.0, h: 7.0, label: "4.0 x 7.0 cm" },
                      { w: 5.0, h: 8.0, label: "5.0 x 8.0 cm" },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          updateConfig("widthCm", preset.w);
                          updateConfig("heightCm", preset.h);
                        }}
                        className={`p-1.5 rounded-lg border text-[11px] font-medium transition-all text-center ${
                          config.widthCm === preset.w && config.heightCm === preset.h
                            ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-xs"
                            : "bg-white dark:bg-[#242428] text-slate-700 dark:text-neutral-200 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="flex items-center gap-1.5 flex-1">
                      <span className="text-slate-500 dark:text-neutral-400 font-medium">Rộng:</span>
                      <input
                        type="number"
                        step={0.1}
                        min={2}
                        max={15}
                        value={config.widthCm}
                        onChange={(e) => updateConfig("widthCm", parseFloat(e.target.value) || 3.5)}
                        className="w-16 h-7 px-2 border border-slate-200 dark:border-neutral-600 rounded-md text-center font-bold bg-white dark:bg-[#18181B] dark:text-white"
                      />
                      <span className="text-slate-500 dark:text-neutral-400">cm</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-1">
                      <span className="text-slate-500 dark:text-neutral-400 font-medium">Cao:</span>
                      <input
                        type="number"
                        step={0.1}
                        min={2}
                        max={20}
                        value={config.heightCm}
                        onChange={(e) => updateConfig("heightCm", parseFloat(e.target.value) || 6.0)}
                        className="w-16 h-7 px-2 border border-slate-200 dark:border-neutral-600 rounded-md text-center font-bold bg-white dark:bg-[#18181B] dark:text-white"
                      />
                      <span className="text-slate-500 dark:text-neutral-400">cm</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t dark:border-neutral-700">
                  <label className="font-bold text-slate-700 dark:text-neutral-200 block">Ẩn / Hiện các phần trên tem:</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {toggleItems.map((item) => {
                      const isChecked = !!config[item.key];
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => updateConfig(item.key, !isChecked)}
                          className={`flex items-center gap-1.5 p-1.5 rounded-lg border text-left text-[11px] font-medium transition-all ${
                            isChecked
                              ? "bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800/60 text-indigo-900 dark:text-indigo-300 font-bold"
                              : "bg-white dark:bg-[#242428] border-slate-200 dark:border-neutral-700 text-slate-400 dark:text-neutral-500 line-through"
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                              isChecked
                                ? "bg-indigo-600 border-indigo-600 text-white"
                                : "border-slate-300 dark:border-neutral-600 bg-white dark:bg-[#18181B]"
                            }`}
                          >
                            {isChecked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </div>
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* EMPTY / OUT-OF-STOCK SAFEGUARD */}
            {inStockEntries.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-rose-300 dark:border-rose-800/70 bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-2">
                <div className="inline-flex p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400">
                  <Package className="h-7 w-7" />
                </div>
                <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Không có sản phẩm / biến thể nào đang có sẵn tồn kho để in lại tem
                </h4>
                <p className="text-xs text-rose-700/80 dark:text-rose-300/80 max-w-md mx-auto leading-relaxed">
                  Chức năng <strong>In lại tem</strong> tại Tab Tồn kho chỉ áp dụng cho hàng đang có sẵn tồn thực tế (tồn kho &gt; 0) để tránh in khống tem nội bộ.
                  Vui lòng tạo đơn đặt hàng tại <strong>Tab Nhập hàng</strong> để xuất tem cho lô hàng mới.
                </p>
              </div>
            ) : (
              <>
                {/* 1. MANUFACTURER FILTER BAR */}
                <div className="bg-slate-50 dark:bg-[#202024] p-3.5 rounded-xl border border-slate-200 dark:border-neutral-700 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5">
                      <Factory className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      Lọc theo Nhà sản xuất (NSX):
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                      Đang hiển thị <strong className="text-slate-900 dark:text-white">{filteredEntries.length}</strong> mẫu tem sẵn tồn
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedMfrKey("ALL")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                        selectedMfrKey === "ALL"
                          ? "bg-slate-900 dark:bg-white text-white dark:text-black border-slate-900 dark:border-white shadow-xs font-bold"
                          : "bg-white dark:bg-[#18181B] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800"
                      }`}
                    >
                      Tất cả NSX ({inStockEntries.length})
                    </button>

                    {manufacturerFilters.map((mf) => {
                      const active = selectedMfrKey === mf.key;
                      const iso = getCountryIsoCode(mf.country);
                      return (
                        <button
                          key={mf.key}
                          type="button"
                          onClick={() => setSelectedMfrKey(mf.key)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                            active
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-xs font-bold"
                              : "bg-white dark:bg-[#18181B] text-slate-700 dark:text-neutral-200 border-slate-200 dark:border-neutral-700 hover:bg-slate-100 dark:hover:bg-neutral-800"
                          }`}
                        >
                          <span>{mf.name}</span>
                          {mf.code && (
                            <span
                              className={`font-mono text-[10px] px-1.5 py-0.2 rounded ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300"
                              }`}
                            >
                              {iso}-{mf.code}
                            </span>
                          )}
                          <span className={`text-[10px] ${active ? "text-indigo-100" : "text-slate-400"}`}>
                            ({mf.count})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. TWO-COLUMN LAYOUT: AVAILABLE IN-STOCK TAGS LIST + LIVE PREVIEW */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  {/* Left: In-stock tags list with individual print quantities */}
                  <div className="lg:col-span-7 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-neutral-200">
                        Chọn mẫu tem sẵn tồn & số lượng cần in lại:
                      </span>
                      {filteredEntries.length > 1 && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextQ: Record<string, number> = { ...entryQuantities };
                              const nextS: Record<string, string> = { ...entryQtyStrs };
                              filteredEntries.forEach((e) => {
                                nextQ[e.entryId] = 1;
                                nextS[e.entryId] = "1";
                              });
                              setEntryQuantities(nextQ);
                              setEntryQtyStrs(nextS);
                            }}
                            className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            Chọn tất cả (mỗi mẫu 1)
                          </button>
                          <span className="text-slate-300 dark:text-neutral-700">|</span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextQ: Record<string, number> = { ...entryQuantities };
                              const nextS: Record<string, string> = { ...entryQtyStrs };
                              filteredEntries.forEach((e) => {
                                nextQ[e.entryId] = 0;
                                nextS[e.entryId] = "0";
                              });
                              setEntryQuantities(nextQ);
                              setEntryQtyStrs(nextS);
                            }}
                            className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400 hover:underline"
                          >
                            Đặt về 0
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 max-h-[340px] overflow-y-auto hover-scrollbars pr-1">
                      {filteredEntries.map((entry) => {
                        const qty = entryQuantities[entry.entryId] ?? 0;
                        const isFocused = focusedEntry?.entryId === entry.entryId;
                        const isSelected = qty > 0;
                        const exceedsStock = qty > entry.availableStock;
                        const variantLabel = [entry.product.colorName, entry.product.sizeName]
                          .filter(Boolean)
                          .join(" • ");

                        return (
                          <div
                            key={entry.entryId}
                            onClick={() => setFocusedEntryId(entry.entryId)}
                            className={`p-3 rounded-xl border transition-all cursor-pointer ${
                              isFocused
                                ? "bg-indigo-50/70 dark:bg-indigo-950/35 border-indigo-400 dark:border-indigo-600 ring-1 ring-indigo-300/60 dark:ring-indigo-700/60"
                                : isSelected
                                ? "bg-white dark:bg-[#1E1E24] border-slate-300 dark:border-neutral-600"
                                : "bg-white/70 dark:bg-[#1A1A1E] border-slate-200 dark:border-neutral-800 hover:border-slate-300 dark:hover:border-neutral-700"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-mono font-bold text-xs text-indigo-700 dark:text-indigo-300">
                                    {entry.product.sku}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-100 dark:bg-[#26262B] border border-slate-200 dark:border-neutral-700 font-mono text-[10px] font-bold text-slate-700 dark:text-neutral-200">
                                    <BarcodeIcon className="h-3 w-3 text-indigo-500" />
                                    {entry.product.barcode}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded bg-indigo-100/80 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 font-mono text-[10px] font-bold text-indigo-800 dark:text-indigo-300">
                                    PO: {entry.batchCode}
                                  </span>
                                </div>

                                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                  <span>{variantLabel || entry.product.name}</span>
                                  <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-mono font-bold">
                                    Tồn sẵn: {entry.availableStock.toLocaleString("vi-VN")} {entry.product.unit}
                                  </span>
                                </div>

                                <div className="text-[11px] text-slate-500 dark:text-neutral-400 flex items-center gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-neutral-300">
                                    <Factory className="h-3 w-3 text-slate-400" />
                                    {entry.manufacturerName}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5">
                                    <Globe className="h-3 w-3 text-slate-400" />
                                    {entry.country} ({getCountryIsoCode(entry.country)})
                                  </span>
                                  {entry.receivedDate && (
                                    <span className="font-mono text-[10px]">
                                      • {entry.originSource === "RECEIVED_PO" ? "Nhập:" : "Đặt:"} {entry.receivedDate}
                                    </span>
                                  )}
                                  {entry.originSource === "OPENING_STOCK" && (
                                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                      • Tồn đầu kỳ
                                    </span>
                                  )}
                                </div>

                                {exceedsStock && (
                                  <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                    <AlertTriangle className="h-3 w-3 shrink-0" />
                                    Số lượng in ({qty}) đang vượt tồn kho sẵn có ({entry.availableStock})!
                                  </div>
                                )}
                              </div>

                              {/* Quantity Stepper */}
                              <div
                                className="flex flex-col items-end shrink-0 gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-neutral-500">
                                  SL in lại
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setQtyForEntry(entry.entryId, Math.max(0, qty - 1))}
                                    className="w-6 h-7 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#242428] text-slate-700 dark:text-neutral-200 font-bold text-xs hover:bg-slate-100 dark:hover:bg-neutral-700"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatThousandDots(entryQtyStrs[entry.entryId] ?? String(qty))}
                                    onChange={(e) => {
                                      const raw = e.target.value.replace(/\D/g, "");
                                      setEntryQtyStrs((prev) => ({ ...prev, [entry.entryId]: raw }));
                                      const parsed = parseInt(raw, 10);
                                      setEntryQuantities((prev) => ({
                                        ...prev,
                                        [entry.entryId]: isNaN(parsed) ? 0 : parsed,
                                      }));
                                    }}
                                    onBlur={() => {
                                      const parsed = parseInt(entryQtyStrs[entry.entryId] || "0", 10);
                                      const valid = isNaN(parsed) || parsed < 0 ? 0 : parsed;
                                      setQtyForEntry(entry.entryId, valid);
                                    }}
                                    className={`w-14 h-7 px-1.5 rounded-md border text-center font-mono font-bold text-xs bg-white dark:bg-[#18181B] ${
                                      exceedsStock
                                        ? "border-rose-400 text-rose-600 dark:text-rose-400"
                                        : isSelected
                                        ? "border-indigo-400 text-indigo-700 dark:text-indigo-300"
                                        : "border-slate-200 dark:border-neutral-700 text-slate-500 dark:text-neutral-400"
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setQtyForEntry(entry.entryId, qty + 1)}
                                    className="w-6 h-7 rounded-md border border-slate-200 dark:border-neutral-700 bg-slate-50 dark:bg-[#242428] text-slate-700 dark:text-neutral-200 font-bold text-xs hover:bg-slate-100 dark:hover:bg-neutral-700"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Focused Live Tag Preview */}
                  <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 bg-slate-100/80 dark:bg-[#121212] rounded-2xl border border-dashed border-slate-300 dark:border-neutral-700">
                    {focusedEntry ? (
                      <>
                        <div className="text-[11px] text-slate-500 dark:text-neutral-400 mb-2 font-mono text-center">
                          Xem trước tem ({config.widthCm} × {config.heightCm} cm)
                          <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">
                            {focusedEntry.product.sku} • PO: {focusedEntry.batchCode} • {focusedEntry.manufacturerName}
                          </div>
                        </div>
                        {renderSingleTag(focusedEntry, "preview-focused")}
                      </>
                    ) : (
                      <div className="text-xs text-slate-400 py-10">Chọn 1 mẫu tem để xem trước</div>
                    )}
                  </div>
                </div>

                {/* 3. MANDATORY REPRINT AUDIT REASON */}
                <div className="bg-amber-50/80 dark:bg-amber-950/30 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/60 text-xs space-y-2">
                  <label className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    Lý do in lại tem dự phòng * (Bắt buộc — Ghi nhận chi tiết vào Nhật ký kiểm soát nội bộ):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Tem bị rách / hỏng",
                      "Mã vạch mờ không quét được",
                      "Thất lạc tem trong kho",
                      "Hàng khách đổi trả mất tem",
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setReprintReason(preset);
                          setReasonError("");
                        }}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                          reprintReason === preset
                            ? "bg-amber-700 text-white border-amber-700 font-bold"
                            : "bg-white dark:bg-[#18181B] text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-100/70"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reprintReason}
                    onChange={(e) => {
                      setReprintReason(e.target.value);
                      if (e.target.value.trim()) setReasonError("");
                    }}
                    placeholder="Hoặc nhập chi tiết lý do in lại tem..."
                    className="w-full h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#18181B] text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  {reasonError && (
                    <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{reasonError}</div>
                  )}
                  {anyExceedsStock && (
                    <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Lưu ý: Số lượng bấm in lại đang lớn hơn tồn kho hiện có — hệ thống sẽ gắn cờ cảnh báo trong Nhật ký kiểm soát nội bộ.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Action Buttons Footer */}
          <div className="flex items-center justify-between gap-3 px-6 py-3.5 border-t dark:border-neutral-800 bg-white dark:bg-[#202024] shrink-0">
            <div className="text-xs text-slate-500 dark:text-neutral-400 font-medium">
              {inStockEntries.length > 0 ? (
                <>
                  Đã chọn <strong className="text-slate-900 dark:text-white">{selectedToPrint.length}</strong> mẫu tem • Tổng{" "}
                  <strong className="font-mono text-indigo-600 dark:text-indigo-400">{totalTagsToPrint.toLocaleString("vi-VN")}</strong> tem in lại
                </>
              ) : (
                <span>Không có hàng sẵn tồn</span>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" onClick={onClose} className="dark:text-neutral-300 dark:hover:bg-neutral-800">
                Huỷ
              </Button>
              <Button
                disabled={isLoggingPrint || totalTagsToPrint <= 0 || inStockEntries.length === 0}
                onClick={handlePrint}
                className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md font-semibold text-xs px-4 py-2 disabled:opacity-50"
              >
                <Printer className="h-4 w-4 mr-2" />{" "}
                {isLoggingPrint
                  ? "Đang ghi nhật ký..."
                  : `In lại ${totalTagsToPrint.toLocaleString("vi-VN")} tem (${config.widthCm} × ${config.heightCm} cm)`}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. DEDICATED PRINT PORTAL ATTACHED TO DOCUMENT BODY FOR PRINTING */}
      {mounted &&
        createPortal(
          <div id="printable-tag-portal" className="hidden print:block">
            {selectedToPrint.flatMap(({ entry, qty }) =>
              Array.from({ length: qty }).map((_, i) =>
                renderSingleTag(entry, `${entry.entryId}-${i}`)
              )
            )}
          </div>,
          document.body
        )}

      {/* Dynamic Print Style Rules */}
      <style jsx global>{`
        @media print {
          body > *:not(#printable-tag-portal) {
            display: none !important;
          }
          #printable-tag-portal {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${config.widthCm}cm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .printable-clothing-tag {
            display: flex !important;
            position: relative !important;
            page-break-after: always !important;
            break-after: page !important;
            width: ${config.widthCm}cm !important;
            height: ${config.heightCm}cm !important;
            margin: 0 !important;
            padding: 2mm !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            background-color: white !important;
          }
          @page {
            size: ${config.widthCm}cm ${config.heightCm}cm;
            margin: 0;
          }
        }
      `}</style>
    </>
  );
}
