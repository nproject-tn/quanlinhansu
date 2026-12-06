"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Printer, AlertTriangle, Barcode, Tag, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatThousandDots, parseThousandDots } from "@/lib/utils";
import { getCountryIsoCode } from "@/lib/sku-engine";

export type BatchLabelStyle = "BATCH_STICKER" | "RETAIL_3CODE";

export type BatchLabelConfig = {
  style: BatchLabelStyle;
  widthMm: number;
  heightMm: number;
  showBatchCode: boolean;
  showRetailBarcode: boolean;
  showOrderDate: boolean;
  showReceivedDate: boolean;
  showManufacturer: boolean;
  showPrice: boolean;
  showMadeIn: boolean;
  showSkuText: boolean;
  printQuantity: number;
};

export type ProductCatalogLookup = {
  id: string;
  sku: string;
  barcode: string;
  sellingPrice: number;
  brandName?: string | null;
  brandCode?: string | null;
  colorName?: string | null;
  sizeName?: string | null;
};

export type FactoryOrderForLabel = {
  id: string;
  code: string;
  batchCode: string;
  orderDate: string;
  expectedDate: string;
  receivedDate?: string | null;
  manufacturerName: string;
  manufacturer?: { code?: string | null; country?: string | null } | null;
  productId?: string | null;
  productName: string;
  sku?: string | null;
  colorName?: string | null;
  sizeName?: string | null;
  orderQuantity: number;
  items?: {
    id: string;
    productId?: string | null;
    productName: string;
    sku?: string | null;
    colorName?: string | null;
    sizeName?: string | null;
    orderQuantity: number;
    product?: {
      id: string;
      sku: string;
      barcode: string;
      sellingPrice: number;
    } | null;
  }[];
};

export type BatchPrintAuditPayload = {
  source: "IMPORT_PO";
  labelType: BatchLabelStyle;
  labelSize: string;
  factoryOrderId: string;
  poCode: string;
  batchCode: string;
  manufacturerName: string;
  reason?: string;
  items: Array<{
    productId?: string | null;
    productName: string;
    sku: string;
    barcode?: string | null;
    variantLabel?: string | null;
    orderQuantity: number;
    printedQuantity: number;
  }>;
};

type Props = {
  po: FactoryOrderForLabel | null;
  products?: ProductCatalogLookup[];
  previousPrintedCount?: number;
  onLogPrint?: (payload: BatchPrintAuditPayload) => Promise<void>;
  isOpen: boolean;
  onClose: () => void;
};

// Code 128B Vector SVG Barcode Generator (Scales dynamically to fit parent container)
function renderBatchBarcodeSvg(text: string) {
  if (!text) return null;

  const CODE128B_PATTERNS = [
    "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
    "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
    "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
    "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
    "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
    "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
    "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
    "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
    "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
    "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
    "114131", "311141", "411131", "211412", "211214", "211232"
  ];

  const START_CODE_B = 104;
  const STOP_CODE = "2331112";

  const values: number[] = [START_CODE_B];
  let checksum = START_CODE_B;

  for (let i = 0; i < text.length; i++) {
    const codeVal = text.charCodeAt(i) - 32;
    const val = codeVal >= 0 && codeVal <= 95 ? codeVal : 31;
    values.push(val);
    checksum += val * (i + 1);
  }

  const checksumVal = checksum % 103;
  values.push(checksumVal);

  const bars: { isBar: boolean; width: number }[] = [];
  const addPattern = (patternStr: string) => {
    for (let i = 0; i < patternStr.length; i++) {
      bars.push({
        isBar: i % 2 === 0,
        width: parseInt(patternStr[i], 10),
      });
    }
  };

  values.forEach((v) => addPattern(CODE128B_PATTERNS[v]));
  addPattern(STOP_CODE);

  const totalWidthUnits = bars.reduce((acc, b) => acc + b.width, 0);
  let currentX = 0;
  const svgWidth = totalWidthUnits * 1.5;
  const svgHeight = 44;

  return (
    <svg
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      preserveAspectRatio="none"
      className="w-full h-full"
      style={{ display: "block" }}
    >
      {bars.map((b, idx) => {
        const barWidth = b.width * 1.5;
        const x = currentX;
        currentX += barWidth;
        if (!b.isBar) return null;
        return (
          <rect
            key={idx}
            x={x}
            y={0}
            width={barWidth}
            height={svgHeight}
            fill="#000000"
          />
        );
      })}
    </svg>
  );
}

// Vector SVG EAN-8 Fixed Retail Barcode Generator
function renderEan8Svg(barcode: string) {
  if (!barcode || !/^\d{8}$/.test(barcode)) return null;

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
    bits += L_PATTERNS[parseInt(barcode[i], 10) || 0];
  }
  bits += "01010";
  for (let i = 4; i < 8; i++) {
    bits += R_PATTERNS[parseInt(barcode[i], 10) || 0];
  }
  bits += "101";

  const moduleWidth = 2.0;
  const svgWidth = bits.length * moduleWidth;
  const totalHeight = 62;
  const dataBarHeight = 48;
  const guardBarHeight = 58;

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
        return (
          <rect
            key={idx}
            x={idx * moduleWidth}
            y={0}
            width={moduleWidth}
            height={isGuard ? guardBarHeight : dataBarHeight}
            fill="#000000"
          />
        );
      })}
      <text
        x={17 * moduleWidth}
        y={59}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fontFamily="Arial, Helvetica, sans-serif"
        letterSpacing="0.8"
        fill="#000000"
      >
        {barcode.slice(0, 4)}
      </text>
      <text
        x={49 * moduleWidth}
        y={59}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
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

export function BatchLabelPrintModal({
  po,
  products = [],
  previousPrintedCount = 0,
  onLogPrint,
  isOpen,
  onClose,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [printReason, setPrintReason] = useState("");
  const [isLoggingPrint, setIsLoggingPrint] = useState(false);
  const [reasonError, setReasonError] = useState("");
  const [config, setConfig] = useState<BatchLabelConfig>({
    style: "BATCH_STICKER",
    widthMm: 35,
    heightMm: 25,
    showBatchCode: true,
    showRetailBarcode: true,
    showOrderDate: false,
    showReceivedDate: false,
    showManufacturer: false,
    showPrice: true,
    showMadeIn: true,
    showSkuText: true,
    printQuantity: 1,
  });

  const [widthStr, setWidthStr] = useState<string>("35");
  const [heightStr, setHeightStr] = useState<string>("25");

  // Editable custom print quantities per SKU item
  const [customQuantities, setCustomQuantities] = useState<Record<string, number>>({});
  const [quantityInputStrs, setQuantityInputStrs] = useState<Record<string, string>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setWidthStr(String(config.widthMm));
  }, [config.widthMm]);

  useEffect(() => {
    setHeightStr(String(config.heightMm));
  }, [config.heightMm]);

  // Sync initial print quantities when PO or modal opens
  useEffect(() => {
    if (po && isOpen) {
      const qtyMap: Record<string, number> = {};
      const strMap: Record<string, string> = {};

      if (po.items && po.items.length > 0) {
        po.items.forEach((item) => {
          const q = item.orderQuantity || 1;
          qtyMap[item.id] = q;
          strMap[item.id] = String(q);
        });
      } else {
        const q = po.orderQuantity || 1;
        qtyMap["item-single"] = q;
        strMap["item-single"] = String(q);
      }

      setCustomQuantities(qtyMap);
      setQuantityInputStrs(strMap);
      setPrintReason("");
      setReasonError("");
    }
  }, [po, isOpen]);

  if (!po || !isOpen) return null;

  const findProductMeta = (
    productId?: string | null,
    sku?: string | null,
    colorName?: string | null,
    sizeName?: string | null
  ) => {
    if (productId) {
      const byId = products.find((p) => p.id === productId);
      if (byId) return byId;
    }
    if (sku) {
      const clean = sku.trim().toLowerCase();
      const bySkuAndVariant = products.find(
        (p) =>
          p.sku.trim().toLowerCase() === clean &&
          (!colorName || !p.colorName || p.colorName.trim().toLowerCase() === colorName.trim().toLowerCase()) &&
          (!sizeName || !p.sizeName || p.sizeName.trim().toLowerCase() === sizeName.trim().toLowerCase())
      );
      if (bySkuAndVariant) return bySkuAndVariant;
      const bySku = products.find((p) => p.sku.trim().toLowerCase() === clean);
      if (bySku) return bySku;
    }
    return null;
  };

  // Prepare aggregated label items list with resolved retail EAN-8 barcodes & prices
  const labelItems = (po.items && po.items.length > 0)
    ? po.items.map((item) => {
        const catalogProd = findProductMeta(item.productId, item.sku, item.colorName, item.sizeName);
        const retailBarcode = item.product?.barcode || catalogProd?.barcode || "";
        const sellingPrice = item.product?.sellingPrice ?? catalogProd?.sellingPrice ?? 0;
        return {
          id: item.id,
          productId: item.productId || catalogProd?.id || null,
          productName: item.productName || po.productName,
          sku: item.sku || po.sku || "SKU-AUTO",
          retailBarcode,
          sellingPrice,
          colorName: item.colorName,
          sizeName: item.sizeName,
          orderQuantity: customQuantities[item.id] ?? item.orderQuantity ?? 1,
          defaultOrderQuantity: item.orderQuantity ?? 1,
          batchCode: po.batchCode,
          manufacturerName: po.manufacturerName,
          country: po.manufacturer?.country || null,
          orderDate: po.orderDate,
          receivedDate: po.receivedDate,
        };
      })
    : (() => {
        const catalogProd = findProductMeta(po.productId, po.sku, po.colorName, po.sizeName);
        return [
          {
            id: "item-single",
            productId: po.productId || catalogProd?.id || null,
            productName: po.productName,
            sku: po.sku || "SKU-AUTO",
            retailBarcode: catalogProd?.barcode || "",
            sellingPrice: catalogProd?.sellingPrice ?? 0,
            colorName: po.colorName,
            sizeName: po.sizeName,
            orderQuantity: customQuantities["item-single"] ?? po.orderQuantity ?? 1,
            defaultOrderQuantity: po.orderQuantity ?? 1,
            batchCode: po.batchCode,
            manufacturerName: po.manufacturerName,
            country: po.manufacturer?.country || null,
            orderDate: po.orderDate,
            receivedDate: po.receivedDate,
          },
        ];
      })();

  const totalLabelsToPrint = labelItems.reduce((acc, i) => acc + (i.orderQuantity || 0), 0);
  const projectedCumulative = previousPrintedCount + totalLabelsToPrint;
  const requiresReason = previousPrintedCount > 0 || projectedCumulative > (po.orderQuantity || 0);

  const hasExtraInfo = config.showManufacturer || config.showOrderDate || config.showReceivedDate || config.showRetailBarcode;
  const isSmallTag = config.widthMm < 35 || config.heightMm < 25;
  const showOvercrowdingWarning = config.style === "BATCH_STICKER" && isSmallTag && hasExtraInfo;

  const switchStyle = (nextStyle: BatchLabelStyle) => {
    if (nextStyle === "RETAIL_3CODE") {
      setConfig((prev) => ({ ...prev, style: nextStyle, widthMm: 35, heightMm: 50 }));
    } else {
      setConfig((prev) => ({ ...prev, style: nextStyle, widthMm: 35, heightMm: 25 }));
    }
  };

  const handlePrint = async () => {
    if (totalLabelsToPrint <= 0) return;
    if (requiresReason && !printReason.trim()) {
      setReasonError("Vui lòng chọn hoặc nhập lý do in thêm / vượt số lượng đặt để lưu lịch sử kiểm soát nội bộ.");
      return;
    }
    setReasonError("");

    if (onLogPrint) {
      setIsLoggingPrint(true);
      try {
        await onLogPrint({
          source: "IMPORT_PO",
          labelType: config.style,
          labelSize: `${config.widthMm}x${config.heightMm}mm`,
          factoryOrderId: po.id,
          poCode: po.code,
          batchCode: po.batchCode,
          manufacturerName: po.manufacturerName,
          reason: printReason.trim() || undefined,
          items: labelItems.map((it) => ({
            productId: it.productId || findProductMeta(null, it.sku, it.colorName, it.sizeName)?.id || null,
            productName: it.productName,
            sku: it.sku,
            barcode: it.retailBarcode || null,
            variantLabel: [it.colorName, it.sizeName].filter(Boolean).join(" • ") || null,
            orderQuantity: it.defaultOrderQuantity,
            printedQuantity: it.orderQuantity,
          })),
        });
      } catch (err) {
        console.error("Failed to record batch print audit log:", err);
      } finally {
        setIsLoggingPrint(false);
      }
    }

    setTimeout(() => {
      window.print();
    }, 100);
  };

  const renderSingleTag = (item: (typeof labelItems)[0], keyIndex: string | number) => {
    // Encode unique Barcode + BatchCode in Code 128B (falls back to SKU + BatchCode) so sub-variants sharing 1 SKU remain 100% distinguishable when scanned!
    const uniqueScanIdentifier = item.retailBarcode || item.sku || "";
    const fullBatchCodeStr = `${uniqueScanIdentifier ? uniqueScanIdentifier + "-" : ""}${item.batchCode}`;
    const countryIso = item.country ? getCountryIsoCode(item.country) : "";
    const madeInText = formatMadeIn(item.country);
    const paddingMm = config.widthMm <= 30 || config.heightMm <= 20 ? "1mm" : "1.5mm";

    // MODE 2: RETAIL 3-CODE STICKER (SKU + FIXED EAN-8 BARCODE + PO/BATCH CODE)
    if (config.style === "RETAIL_3CODE") {
      const hasValidEan8 = /^\d{8}$/.test(item.retailBarcode || "");
      return (
        <div
          key={keyIndex}
          className="printable-batch-tag-item bg-white text-slate-950 font-sans border border-slate-950 rounded-md flex flex-col justify-between overflow-hidden select-none box-border text-left shadow-sm shrink-0"
          style={{
            width: `${config.widthMm}mm`,
            height: `${config.heightMm}mm`,
            padding: paddingMm,
          }}
        >
          {/* Top Header: 1. SKU + 3. PO/Batch Code */}
          <div className="border-b border-slate-900 pb-0.5 space-y-[1px] shrink-0">
            <div className="flex items-baseline justify-between gap-1">
              <span className="font-mono font-black text-[10px] tracking-tight text-slate-950 leading-none">
                {item.sku}
              </span>
              <span className="font-mono font-bold text-[6.5px] text-slate-700 leading-none truncate">
                PO: {item.batchCode}
              </span>
            </div>
            <div className="text-[7.5px] font-bold uppercase truncate text-slate-900 leading-tight">
              {item.productName}
            </div>
            {(item.colorName || item.sizeName) && (
              <div className="text-[6.5px] font-semibold uppercase truncate text-slate-600 leading-none">
                {item.colorName || ""} {item.sizeName ? `• ${item.sizeName}` : ""}
              </div>
            )}
          </div>

          {/* Center: 2. Fixed Retail EAN-8 Barcode SVG (fallback to Batch Code 128 if unlinked) */}
          <div className="my-0.5 flex-1 min-h-[26px] w-full flex flex-col items-center justify-center overflow-hidden">
            {hasValidEan8 ? (
              <div className="w-full h-full flex items-stretch justify-stretch">
                {renderEan8Svg(item.retailBarcode)}
              </div>
            ) : (
              <>
                <div className="w-full flex-1 min-h-[14px] flex items-center justify-center">
                  {renderBatchBarcodeSvg(fullBatchCodeStr)}
                </div>
                <div className="font-mono font-bold text-[7px] text-slate-900 leading-none mt-0.5">
                  {fullBatchCodeStr}
                </div>
              </>
            )}
          </div>

          {/* Bottom Box: Price & Origin */}
          {(config.showPrice || config.showMadeIn) && (
            <div className="border-t border-slate-900 pt-0.5 flex items-center justify-between gap-1 shrink-0 leading-none">
              {config.showPrice && item.sellingPrice > 0 ? (
                <span className="font-mono font-black text-[8px] text-slate-950">
                  {item.sellingPrice.toLocaleString("vi-VN")}đ
                </span>
              ) : (
                <span className="font-mono text-[6.5px] font-bold text-slate-600">
                  {item.sizeName || "CHUẨN"}
                </span>
              )}
              {config.showMadeIn && (
                <span className="text-[6px] font-bold uppercase text-slate-700 truncate">
                  {madeInText}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    // MODE 1: BATCH MANAGEMENT STICKER (PASTED DIRECTLY ON PRODUCT — CODE 128B SKU-BATCHCODE)
    const titleFontSize = config.widthMm <= 30 || config.heightMm <= 20 ? "7px" : config.widthMm >= 45 ? "9.5px" : "8px";
    const codeFontSize = config.widthMm <= 30 || config.heightMm <= 20 ? "6.5px" : config.widthMm >= 45 ? "9.5px" : "8px";

    return (
      <div
        key={keyIndex}
        className="printable-batch-tag-item bg-white text-slate-950 font-sans border border-slate-950 flex flex-col justify-between overflow-hidden select-none box-border text-center shadow-sm shrink-0"
        style={{
          width: `${config.widthMm}mm`,
          height: `${config.heightMm}mm`,
          padding: paddingMm,
        }}
      >
        {/* Label Header */}
        <div className="border-b border-slate-900 pb-0.5 mb-0.5 leading-none shrink-0 text-center">
          <span
            className="font-semibold text-slate-900 uppercase tracking-tight truncate block max-w-full"
            style={{ fontSize: titleFontSize }}
          >
            {item.productName} {item.colorName ? `• ${item.colorName}` : ""} {item.sizeName ? `(${item.sizeName})` : ""}
          </span>
        </div>

        {/* Dynamic Vector SVG Code 128B Batch Barcode Area */}
        <div className="my-auto flex flex-col items-center justify-center flex-1 py-0.5 min-h-0 overflow-hidden">
          <div className="w-full flex-1 min-h-[14px] flex items-center justify-center px-0.5">
            {renderBatchBarcodeSvg(fullBatchCodeStr)}
          </div>
          <div
            className="font-mono font-bold tracking-tight text-center mt-0.5 text-slate-950 whitespace-nowrap leading-none shrink-0"
            style={{ fontSize: codeFontSize }}
          >
            {fullBatchCodeStr}
          </div>
        </div>

        {/* Optional Footer Meta Info */}
        {hasExtraInfo && (
          <div className="text-[6.5px] leading-tight space-y-[1px] border-t border-slate-950/80 pt-0.5 shrink-0 text-left">
            {config.showRetailBarcode && (
              <div className="flex items-center justify-between font-mono font-bold text-slate-900">
                <span>SKU: {item.sku}</span>
                {countryIso && <span>{countryIso}</span>}
              </div>
            )}
            {config.showManufacturer && (
              <div className="truncate font-semibold text-slate-900">
                NSX: {item.manufacturerName}{countryIso ? ` (${countryIso})` : ""}
              </div>
            )}
            {(config.showOrderDate || config.showReceivedDate) && (
              <div className="flex items-center justify-between font-mono font-bold text-[6.5px]">
                {config.showOrderDate && <span>OD: {item.orderDate}</span>}
                {config.showReceivedDate && <span>RC: {item.receivedDate || "Chờ QC"}</span>}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* AGGREGATED PRINT PREVIEW MODAL */}
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:hidden">
        {/* Full-viewport edge-to-edge dark blur backdrop cover */}
        <div
          className="fixed inset-0 w-full h-full min-h-screen bg-black/75 backdrop-blur-md"
          onClick={onClose}
        />

        {/* Modal Content Container */}
        <div className="relative z-10 bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-4xl w-full flex flex-col max-h-[92vh] overflow-hidden border border-slate-200">
          {/* Header Bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-neutral-800 bg-white dark:bg-[#202024] text-slate-900 dark:text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black shadow-md">
                <Printer className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                  <span>Xuất tem dán trực tiếp lên sản phẩm — Lô</span>
                  <span className="font-mono px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 text-xs">
                    {po.batchCode}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  PO: <strong className="font-mono text-slate-700 dark:text-neutral-200">{po.code}</strong> •{" "}
                  <strong className="text-slate-900 dark:text-white">{labelItems.length}</strong> biến thể •{" "}
                  <strong className="text-slate-900 dark:text-white">{totalLabelsToPrint.toLocaleString()}</strong> tem dán sản phẩm
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                disabled={isLoggingPrint}
                onClick={handlePrint}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold px-5 text-xs h-9 shadow-md flex items-center gap-2"
              >
                <Printer className="h-4 w-4" /> {isLoggingPrint ? "Đang ghi nhật ký..." : `In Ngay (${totalLabelsToPrint.toLocaleString()} tem)`}
              </Button>
              <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Label Mode Switcher Bar */}
          <div className="bg-white dark:bg-[#18181B] px-6 py-2.5 border-b border-slate-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#242428] border border-slate-200 dark:border-neutral-700">
              <button
                type="button"
                onClick={() => switchStyle("BATCH_STICKER")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  config.style === "BATCH_STICKER"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-black shadow-xs"
                    : "text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Tem Mã Lô dán SP (Code 128)
              </button>
              <button
                type="button"
                onClick={() => switchStyle("RETAIL_3CODE")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  config.style === "RETAIL_3CODE"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-black shadow-xs"
                    : "text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                Tem Bán Lẻ 3 Mã (SKU + EAN-8 + Lô)
              </button>
            </div>

            <span className="text-[11px] text-slate-500 dark:text-neutral-400">
              {config.style === "BATCH_STICKER"
                ? "Dán trực tiếp lên sản phẩm để quét kiểm kho & quản lý lô hàng"
                : "Dán/treo trực tiếp lên sản phẩm tích hợp sẵn Barcode bán lẻ + Mã Lô"}
            </span>
          </div>

          {/* Controls & Custom Tag Size Bar */}
          <div className="bg-slate-50/80 dark:bg-[#1C1C20] px-6 py-3 border-b border-slate-200/80 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-700 dark:text-neutral-200">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-600 dark:text-neutral-300">Kích thước:</span>

              {(config.style === "BATCH_STICKER"
                ? [
                    { w: 35, h: 25, label: "35×25mm (Chuẩn)" },
                    { w: 40, h: 30, label: "40×30mm" },
                    { w: 50, h: 30, label: "50×30mm" },
                  ]
                : [
                    { w: 35, h: 50, label: "35×50mm (Chuẩn)" },
                    { w: 35, h: 60, label: "35×60mm" },
                    { w: 50, h: 35, label: "50×35mm (Ngang)" },
                  ]
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, widthMm: preset.w, heightMm: preset.h }))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    config.widthMm === preset.w && config.heightMm === preset.h
                      ? "bg-slate-900 text-white dark:bg-white dark:text-black shadow-xs font-bold"
                      : "bg-white dark:bg-[#242428] border border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              {/* Custom Size Input Box */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#242428] border border-slate-200 dark:border-neutral-700 rounded-lg px-2.5 py-1 shadow-xs ml-1">
                <span className="text-[11px] text-slate-500 dark:text-neutral-400 font-medium">Tùy chỉnh:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={widthStr}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "" || /^\d+$/.test(raw)) {
                      setWidthStr(raw);
                      if (raw !== "") {
                        const val = parseInt(raw, 10);
                        if (!isNaN(val)) setConfig((prev) => ({ ...prev, widthMm: val }));
                      }
                    }
                  }}
                  onBlur={() => {
                    const val = parseInt(widthStr, 10);
                    if (isNaN(val) || val < 15) {
                      setWidthStr("35");
                      setConfig((prev) => ({ ...prev, widthMm: 35 }));
                    }
                  }}
                  className="w-11 h-6 text-center font-mono font-bold text-xs border border-slate-200 dark:border-neutral-600 rounded bg-slate-50 dark:bg-[#18181B] dark:text-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  title="Chiều rộng (mm)"
                />
                <span className="text-slate-400 dark:text-neutral-500 font-mono text-xs">×</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={heightStr}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "" || /^\d+$/.test(raw)) {
                      setHeightStr(raw);
                      if (raw !== "") {
                        const val = parseInt(raw, 10);
                        if (!isNaN(val)) setConfig((prev) => ({ ...prev, heightMm: val }));
                      }
                    }
                  }}
                  onBlur={() => {
                    const val = parseInt(heightStr, 10);
                    if (isNaN(val) || val < 15) {
                      const defH = config.style === "RETAIL_3CODE" ? 50 : 25;
                      setHeightStr(String(defH));
                      setConfig((prev) => ({ ...prev, heightMm: defH }));
                    }
                  }}
                  className="w-11 h-6 text-center font-mono font-bold text-xs border border-slate-200 dark:border-neutral-600 rounded bg-slate-50 dark:bg-[#18181B] dark:text-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  title="Chiều cao (mm)"
                />
                <span className="text-[11px] text-slate-400 dark:text-neutral-500 font-mono">mm</span>
              </div>
            </div>

            {/* Optional Field Checkboxes */}
            <div className="flex items-center flex-wrap gap-3 text-[11px]">
              {config.style === "BATCH_STICKER" ? (
                <>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showRetailBarcode}
                      onChange={(e) => setConfig((prev) => ({ ...prev, showRetailBarcode: e.target.checked }))}
                      className="rounded text-slate-900 focus:ring-slate-900 dark:bg-[#242428]"
                    />
                    <span>Hiện SKU & Quốc gia</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showManufacturer}
                      onChange={(e) => setConfig((prev) => ({ ...prev, showManufacturer: e.target.checked }))}
                      className="rounded text-slate-900 focus:ring-slate-900 dark:bg-[#242428]"
                    />
                    <span>Hiện NSX</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showOrderDate}
                      onChange={(e) => setConfig((prev) => ({ ...prev, showOrderDate: e.target.checked }))}
                      className="rounded text-slate-900 focus:ring-slate-900 dark:bg-[#242428]"
                    />
                    <span>Ngày đặt (OD)</span>
                  </label>
                </>
              ) : (
                <>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showPrice}
                      onChange={(e) => setConfig((prev) => ({ ...prev, showPrice: e.target.checked }))}
                      className="rounded text-slate-900 focus:ring-slate-900 dark:bg-[#242428]"
                    />
                    <span>Hiện Giá bán</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.showMadeIn}
                      onChange={(e) => setConfig((prev) => ({ ...prev, showMadeIn: e.target.checked }))}
                      className="rounded text-slate-900 focus:ring-slate-900 dark:bg-[#242428]"
                    />
                    <span>Xuất xứ (Made In)</span>
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Aggregated Preview Body */}
          <div className="p-6 space-y-4 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-[#121212]">
            {/* Anti-Fraud Print Control & Audit Notice */}
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                requiresReason
                  ? "bg-amber-50/90 dark:bg-amber-950/35 border-amber-300 dark:border-amber-800/70 text-amber-950 dark:text-amber-200"
                  : "bg-slate-100/80 dark:bg-[#1C1C20] border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-300"
              }`}
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  {requiresReason ? (
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  ) : (
                    <Printer className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  )}
                  Kiểm soát in tem nội bộ:
                  {previousPrintedCount > 0 ? (
                    <span className="text-amber-800 dark:text-amber-300">
                      Lô {po.batchCode} đã từng in {previousPrintedCount.toLocaleString()} tem (Lần này +{totalLabelsToPrint.toLocaleString()} → Tổng {projectedCumulative.toLocaleString()} / {po.orderQuantity.toLocaleString()} đặt)
                    </span>
                  ) : (
                    <span>
                      Hệ thống tự động ghi nhận người bấm in, thời gian và số lượng chi tiết từng SKU.
                    </span>
                  )}
                </span>
              </div>

              {requiresReason && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {["Tem in lỗi / kẹt giấy máy in", "In bù tem bị rách / bong tróc", "Đặt bổ sung cùng lô", "In lại cho bộ phận kho"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setPrintReason(preset);
                          setReasonError("");
                        }}
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                          printReason === preset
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
                    value={printReason}
                    onChange={(e) => {
                      setPrintReason(e.target.value);
                      if (e.target.value.trim()) setReasonError("");
                    }}
                    placeholder="Bắt buộc nhập lý do in thêm / in vượt số lượng đặt của lô..."
                    className="w-full h-8 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#18181B] text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  {reasonError && (
                    <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{reasonError}</div>
                  )}
                </div>
              )}
            </div>

            {showOvercrowdingWarning && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-3 shadow-xs">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h5 className="font-bold text-amber-900 dark:text-amber-300">Cảnh báo: Kích thước tem ({config.widthMm}×{config.heightMm}mm) khá nhỏ cho nhiều dòng phụ</h5>
                  <p className="text-amber-800 dark:text-amber-200 text-[11px] leading-relaxed">
                    Nên tăng kích thước lên <strong>40×30mm</strong> hoặc tắt bớt trường phụ để máy quét đọc mã vạch mượt nhất.
                  </p>
                </div>
              </div>
            )}

            {/* List of aggregated label items */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {labelItems.map((item, idx) => {
                const uniqueScanIdentifier = item.retailBarcode || item.sku || "";
                const fullBatchCodeStr = `${uniqueScanIdentifier ? uniqueScanIdentifier + "-" : ""}${item.batchCode}`;

                return (
                  <div
                    key={item.id || idx}
                    className="bg-white dark:bg-[#1C1C20] border border-slate-200/80 dark:border-neutral-700 rounded-2xl p-4 flex flex-col justify-between space-y-4 hover:border-slate-300 dark:hover:border-neutral-600 transition-all shadow-sm"
                  >
                    {/* Item Header Info */}
                    <div className="flex items-start justify-between border-b border-slate-100 dark:border-neutral-800 pb-3 gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold border border-indigo-200 dark:border-indigo-800/60">
                            {fullBatchCodeStr}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#26262B] text-slate-700 dark:text-neutral-200 font-mono text-[11px] font-semibold border border-slate-200 dark:border-neutral-700">
                            SKU: {item.sku}
                          </span>
                          {item.retailBarcode && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#26262B] text-slate-700 dark:text-neutral-200 font-mono text-[11px] font-semibold border border-slate-200 dark:border-neutral-700">
                              <Barcode className="h-3 w-3 text-slate-500" />
                              {item.retailBarcode}
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-sm mt-1.5 truncate">{item.productName}</h4>
                        {(item.colorName || item.sizeName) && (
                          <div className="text-xs text-slate-500 dark:text-neutral-400 font-medium mt-0.5">
                            {item.colorName || ""} {item.sizeName ? `• ${item.sizeName}` : ""}
                          </div>
                        )}
                      </div>

                      {/* Highlighted & Editable Total Print Quantity Input Box */}
                      <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 px-3 py-1.5 rounded-xl text-center shrink-0 shadow-xs flex flex-col items-center justify-center">
                        <span className="text-[10px] text-amber-800 dark:text-amber-400 uppercase tracking-wider block font-bold">Số lượng tem</span>
                        <div className="flex items-center justify-center gap-1 mt-0.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formatThousandDots(quantityInputStrs[item.id] ?? String(item.orderQuantity))}
                            onChange={(e) => {
                              const raw = parseThousandDots(e.target.value);
                              setQuantityInputStrs((prev) => ({ ...prev, [item.id]: raw }));
                              if (raw !== "") {
                                const val = parseInt(raw, 10);
                                if (!isNaN(val)) {
                                  setCustomQuantities((prev) => ({ ...prev, [item.id]: val }));
                                }
                              }
                            }}
                            onBlur={() => {
                              const currentStr = quantityInputStrs[item.id];
                              const val = parseInt(currentStr || "", 10);
                              if (isNaN(val) || val <= 0) {
                                const fallback = item.defaultOrderQuantity || 1;
                                setQuantityInputStrs((prev) => ({ ...prev, [item.id]: String(fallback) }));
                                setCustomQuantities((prev) => ({ ...prev, [item.id]: fallback }));
                              }
                            }}
                            className="w-20 h-7 text-center font-mono font-black text-base text-amber-950 dark:text-amber-200 bg-white dark:bg-[#18181B] border border-amber-300/80 dark:border-amber-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-xs"
                            title="Nhấp để thay đổi số lượng tem cần in"
                          />
                          <span className="text-[11px] text-amber-800 dark:text-amber-400 font-bold">tem</span>
                        </div>
                      </div>
                    </div>

                    {/* Physical Tag Card Visual Preview */}
                    <div className="flex items-center justify-center bg-slate-100/70 dark:bg-[#121212] p-4 rounded-xl border border-slate-200/60 dark:border-neutral-800 overflow-hidden min-h-[120px]">
                      {renderSingleTag(item, `preview-${idx}`)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 dark:border-neutral-800 bg-white dark:bg-[#202024] shrink-0">
            <div className="text-xs text-slate-500 dark:text-neutral-400 font-medium">
              Tem <strong className="text-slate-900 dark:text-white">{config.widthMm}×{config.heightMm}mm</strong> • Lô <strong className="font-mono text-indigo-600 dark:text-indigo-300">{po.batchCode}</strong> • Tổng <strong className="text-slate-900 dark:text-white">{totalLabelsToPrint.toLocaleString()}</strong> tem dán sản phẩm
            </div>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={onClose} className="border-slate-200 dark:border-neutral-700 text-slate-700 dark:text-neutral-200 dark:bg-[#242428] hover:bg-slate-100 dark:hover:bg-neutral-800">
                Đóng
              </Button>
              <Button
                type="button"
                disabled={isLoggingPrint}
                onClick={handlePrint}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold px-6 shadow-md"
              >
                <Printer className="h-4 w-4 mr-2" /> {isLoggingPrint ? "Đang ghi nhật ký..." : `In Tất Cả (${totalLabelsToPrint.toLocaleString()} Tem)`}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* PORTAL FOR PHYSICAL THERMAL PRINTING */}
      {mounted &&
        createPortal(
          <div id="printable-batch-portal" className="hidden print:block">
            {labelItems.flatMap((item) =>
              Array.from({ length: item.orderQuantity }).map((_, i) =>
                renderSingleTag(item, `print-${item.id}-${i}`)
              )
            )}
          </div>,
          document.body
        )}

      {/* DYNAMIC PRINT CSS STYLES FOR THERMAL PRINTER */}
      <style jsx global>{`
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(#printable-batch-portal) {
            display: none !important;
          }
          #printable-batch-portal {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${config.widthMm}mm !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .printable-batch-tag-item {
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            page-break-after: always !important;
            break-after: page !important;
            width: ${config.widthMm}mm !important;
            height: ${config.heightMm}mm !important;
            margin: 0 !important;
            padding: 1.5mm !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            background-color: white !important;
          }
          @page {
            size: ${config.widthMm}mm ${config.heightMm}mm;
            margin: 0;
          }
        }
      `}</style>
    </>
  );
}
