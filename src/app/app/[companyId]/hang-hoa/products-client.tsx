"use client";

import React, { useState, useMemo, Fragment, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/components/notifications/notification-center";
import { useConfirmDialog } from "@/components/confirm/confirm-dialog-provider";
import {
  Package,
  Plus,
  PlusCircle,
  Receipt,
  Coins,
  Search,
  Download,
  Barcode,
  Factory,
  Building2,
  Tag,
  Trash2,
  Edit,
  X,
  Check,
  Printer,
  Sparkles,
  FileSpreadsheet,
  Upload,
  Image as ImageIcon,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  ClipboardCheck,
  Truck,
  Eye,
  Info,
  Sliders,
  CheckCircle2,
  Layers,
  SearchCode,
  ShieldCheck,
  AlertCircle,
  Clock,
  ArrowRight,
  QrCode,
  FileText,
  Calendar,
  Pencil,
  AlertTriangle,
  Warehouse,
  FileCheck,
  Camera,
  Boxes,
  Calculator,
  Globe,
  RefreshCw,
} from "lucide-react";
import { cn, formatThousandDots, parseThousandDots, parseThousandNumber } from "@/lib/utils";
import { FastInfoTooltip } from "@/components/ui/fast-info-tooltip";
import { ProductSearchCombobox } from "@/components/products/product-search-combobox";
import { ProductTagPrintModal, type ReprintAuditPayload } from "@/components/products/product-tag-modal";
import { BatchLabelPrintModal, type BatchPrintAuditPayload } from "@/components/products/batch-label-modal";
import { PrintHistoryModal, type PrintLogEntry, type PrintLogsSummary } from "@/components/products/print-history-modal";
import { ProductImageCell } from "@/components/products/product-image-cell";
import { ProductImageEditorModal, type ImageEditorMode } from "@/components/products/product-image-editor-modal";
import { PromotionsManager } from "@/components/promotions/promotions-manager";
import type { CostType, PricingStrategy, CostBreakdown } from "@/lib/pricing-engine";
import {
  generateSku,
  generateDynamicSku,
  generateAdidasSkus,
  generateAdidasSku,
  generateFixedRetailBarcode,
  formatClusterSkuDisplay,
  generateOriginBatchCode,
  getCountryIsoCode,
  isAdidasStyleSku,
  isSubVariantGroupName,
  isValidRetailBarcode,
  getClassificationOptionCode,
  generateEan8Barcode,
  getColorCode,
  getSizeCode,
  stringToUniqueLetter,
  generateRandomNumericCode,
  getRandomCapitalLetter,
  getUniqueItemCode,
  generateCollectionCode,
} from "@/lib/sku-engine";

type Category = {
  id: string;
  name: string;
  codeLetter: string;
  subcategories?: Subcategory[];
};

type Subcategory = {
  id: string;
  name: string;
  codeLetter: string;
  categoryId: string;
};

type Manufacturer = {
  id: string;
  code: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  contactPerson?: string | null;
  country?: string | null;
  taxId?: string | null;
};

type FactoryOrderItem = {
  id: string;
  productId?: string;
  productName: string;
  sku: string;
  colorName?: string | null;
  sizeName?: string | null;
  orderQuantity: number;
  qcPassedQuantity?: number;
  qcFailedQuantity?: number;
  unitCost?: number;
  totalCost?: number;
  suggestedPrice?: number;
};

type FactoryOrder = {
  id: string;
  code: string; // PO / Batch Code e.g. BATCH-20260807-001
  batchCode: string;
  manufacturerId?: string;
  manufacturerName: string;
  manufacturer?: { id: string; code: string; name: string; country?: string | null } | null;
  productId?: string;
  productName: string;
  sku?: string;
  colorName?: string | null;
  sizeName?: string | null;
  orderQuantity: number;
  qcPassedQuantity: number;
  qcFailedQuantity: number;
  costType?: "MANUFACTURED" | "PURCHASED";
  costBreakdown?: any;
  targetMargin?: number;
  unitCost?: number;
  shippingCost?: number;
  otherCost?: number;
  totalCost?: number;
  suggestedPrice?: number;
  orderDate: string;
  expectedDate: string;
  receivedDate?: string;
  qcNotes?: string;
  failReasonNotes?: string; // Ghi chú lỗi chi tiết cho NSX
  status: "PENDING" | "IN_PRODUCTION" | "QC_INSPECTION" | "COMPLETED" | "PARTIAL_RETURN";
  batchLabelsPrinted?: boolean;
  items?: FactoryOrderItem[];
};

type ProductCollection = {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  _count?: { products: number };
};

type Product = {
  id: string;
  name: string;
  brandName?: string | null;
  brandCode?: string | null;
  collectionId?: string | null;
  collectionName?: string | null;
  collectionCode?: string | null;
  collection?: { id: string; name: string; code: string } | null;
  itemCode: string;
  colorName?: string | null;
  colorCode?: string | null;
  sizeName?: string | null;
  sizeCode?: string | null;
  classificationAttributes?: Array<{ groupName: string; optionName: string; code: string }> | null;
  sku: string;
  barcode: string;
  unit: string;
  costPrice: number;
  sellingPrice: number;
  suggestedPrice?: number | null;
  costType?: "MANUFACTURED" | "PURCHASED";
  costBreakdown?: any;
  targetMargin?: number | null;
  pricingStrategy?: "MARGIN" | "MARKUP" | null;
  channelPrices?: Record<string, number> | null;
  quantity?: number;
  imageUrl?: string | null;
  description?: string | null;
  isArchived: boolean;
  barcodeNeedsReprint?: boolean;
  category: { id: string; name: string; codeLetter: string };
  subcategory: { id: string; name: string; codeLetter: string };
  manufacturer?: { id: string; name: string; code: string; country?: string | null; phone?: string | null; address?: string | null } | null;
};

type ProductsData = {
  products: Product[];
  categories: Category[];
  manufacturers: Manufacturer[];
  collections?: ProductCollection[];
};

type BatchLabelConfig = {
  widthMm: number; // default 35 (3.5cm)
  heightMm: number; // default 25 (2.5cm)
  showSku: boolean;
  showBatchCode: boolean;
  showOrderDate: boolean;
  showReceivedDate: boolean;
  showManufacturer: boolean;
  printQuantity: number;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to load");
  return res.json();
};

const DEFAULT_FACTORY_ORDERS: FactoryOrder[] = [
  {
    id: "po-1",
    code: "PO-2026-001",
    batchCode: "Y34",
    manufacturerName: "Xưởng may Thanh Nam",
    productName: "Áo Thun Dakblancy Red",
    sku: "AB016904",
    orderQuantity: 500,
    qcPassedQuantity: 492,
    qcFailedQuantity: 8,
    orderDate: "2026-07-20",
    expectedDate: "2026-08-05",
    receivedDate: "2026-08-06",
    qcNotes: "Kiểm tra đường may kẹp nách, nhãn mác đính đúng vị trí",
    failReasonNotes: "8 áo bị lỗi chỉ khâu nách và dơ vết hồ nhuộm. Đã gửi trả xưởng may lại.",
    status: "PARTIAL_RETURN",
    batchLabelsPrinted: true,
    items: [
      { id: "item-1-1", productName: "Dakblancy RED", sku: "AA010302", colorName: "Đỏ", sizeName: "S", orderQuantity: 150, qcPassedQuantity: 148, qcFailedQuantity: 2 },
      { id: "item-1-2", productName: "Dakblancy RED", sku: "AA010102", colorName: "Trắng", sizeName: "S", orderQuantity: 150, qcPassedQuantity: 147, qcFailedQuantity: 3 },
      { id: "item-1-3", productName: "Dakblancy RED", sku: "AA010202", colorName: "Đen", sizeName: "S", orderQuantity: 200, qcPassedQuantity: 197, qcFailedQuantity: 3 },
    ],
  },
  {
    id: "po-2",
    code: "PO-2026-002",
    batchCode: "B01",
    manufacturerName: "Xưởng dệt Kim Long",
    productName: "Jacket Dak Denim (2 biến thể)",
    sku: "AB016904",
    orderQuantity: 300,
    qcPassedQuantity: 0,
    qcFailedQuantity: 0,
    orderDate: "2026-07-28",
    expectedDate: "2026-08-04", // Overdue example
    qcNotes: "May bo gấu và kéo khóa kim loại đồng màu",
    status: "IN_PRODUCTION",
    batchLabelsPrinted: true,
    items: [
      { id: "item-2-1", productName: "Jacket Dak", sku: "AB016904", colorName: "Denim Xanh", sizeName: "L", orderQuantity: 150, qcPassedQuantity: 0, qcFailedQuantity: 0 },
      { id: "item-2-2", productName: "Jacket Dak", sku: "AB016903", colorName: "Denim Xanh", sizeName: "M", orderQuantity: 150, qcPassedQuantity: 0, qcFailedQuantity: 0 },
    ],
  },
  {
    id: "po-3",
    code: "PO-2026-003",
    batchCode: "C03",
    manufacturerName: "Xưởng may Phong Phú",
    productName: "Quần Jean Slfit Black",
    sku: "AC020401",
    orderQuantity: 200,
    qcPassedQuantity: 200,
    qcFailedQuantity: 0,
    orderDate: "2026-07-10",
    expectedDate: "2026-07-25",
    receivedDate: "2026-07-24",
    qcNotes: "Vải đùn co giãn 4 chiều, đóng nút kim loại chắc chắn",
    status: "COMPLETED",
    batchLabelsPrinted: true,
    items: [
      { id: "item-3-1", productName: "Quần Jean Slfit Black", sku: "AC020401", colorName: "Đen", sizeName: "L", orderQuantity: 200, qcPassedQuantity: 200, qcFailedQuantity: 0 },
    ],
  },
];

export function ProductsClient({
  companyId,
  userRole,
  canEdit,
}: {
  companyId: string;
  userRole: string;
  canEdit: boolean;
}) {
  const { notify } = useNotifications();
  const { confirm } = useConfirmDialog();

  const { data, mutate, isLoading } = useSWR<ProductsData>(`/api/products`, fetcher);

  const initialProducts = data?.products ?? [];
  const categories = data?.categories ?? [];
  const manufacturers = data?.manufacturers ?? [];
  const collections = data?.collections ?? [];

  // Local state for stock quantities override (for live updates on QC completion)
  const [localStockOverrides, setLocalStockOverrides] = useState<Record<string, number>>({});

  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = searchParams.get("tab") as "import" | "products" | "inventory" | "promotions" | null;

  // 4 Sub-tabs Navigation: "import" (Nhập hàng) | "products" (Sản phẩm) | "inventory" (Tồn kho) | "promotions" (Khuyến mãi)
  const [activeSubTab, setActiveSubTab] = useState<"import" | "products" | "inventory" | "promotions">(
    tabParam && ["import", "products", "inventory", "promotions"].includes(tabParam) ? tabParam : "products"
  );

  useEffect(() => {
    if (tabParam && ["import", "products", "inventory", "promotions"].includes(tabParam)) {
      setActiveSubTab(tabParam);
    }
  }, [tabParam]);

  const handleSubTabChange = (tab: "import" | "products" | "inventory" | "promotions") => {
    setActiveSubTab(tab);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  // Tab 1: Nhập hàng (Đặt hàng xưởng & QC) Data loaded from Database API
  const { data: poData, mutate: mutatePos, isLoading: isPoLoading } = useSWR<{ orders: FactoryOrder[] }>(
    `/api/factory-orders`,
    fetcher
  );

  const factoryOrders = useMemo(() => poData?.orders ?? [], [poData]);

  // Lịch sử in tem & kiểm soát chống gian lận nội bộ (Tab Nhập hàng & In lại từ Tab Tồn kho)
  const {
    data: printLogsData,
    mutate: mutatePrintLogs,
    isLoading: isPrintLogsLoading,
  } = useSWR<{
    logs: PrintLogEntry[];
    summary: PrintLogsSummary;
    printedByPo: Record<string, { totalPrinted: number; printCount: number; lastPrintedAt: string; lastPrintedBy: string }>;
    printedBySku: Record<string, { totalPrinted: number; reprintCount: number; reprintQty: number }>;
  }>(`/api/products/print-logs`, fetcher);

  const printLogs = useMemo(() => printLogsData?.logs ?? [], [printLogsData]);
  const printLogsSummary = printLogsData?.summary;
  const printedByPo = useMemo(() => printLogsData?.printedByPo ?? {}, [printLogsData]);
  const [showPrintHistoryModal, setShowPrintHistoryModal] = useState(false);

  const handleRecordLabelPrint = useCallback(
    async (payload: BatchPrintAuditPayload | ReprintAuditPayload) => {
      try {
        const res = await fetch("/api/products/print-logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          mutatePrintLogs();
          if (payload.factoryOrderId) {
            mutatePos();
          }
          if (data?.summary?.isExcessivePrint) {
            notify({
              tone: "warning",
              title: "Đã ghi nhận lượt in vào Nhật ký Kiểm soát",
              body: `Đã lưu chi tiết ${data.summary.totalPrinted} tem (${payload.batchCode || payload.items[0]?.sku || ""}) kèm cảnh báo vượt định mức / in lại.`,
            });
          }
        }
      } catch (err) {
        console.error("Error recording print log:", err);
      }
    },
    [mutatePrintLogs, mutatePos, notify]
  );

  // Cấu hình Chi phí cố định hàng tháng (mặt bằng, nhân sự, điện nước, kho bãi)
  const { data: fixedCostsData } = useSWR<{
    config?: any;
    totalMonthlyFixedCost?: number;
    unitFixedCost?: number;
  }>(`/api/finance/fixed-costs`, fetcher);
  const unitFixedCost = fixedCostsData?.unitFixedCost || 0;

  // Cấu hình Thuế & Phí sàn các kênh bán (cập nhật trực tiếp từ tab Thuế & Phí Sàn)
  const { data: feeConfigsData } = useSWR<{ configs?: any[] }>(`/api/channel-fee-configs`, fetcher);
  const channelFeeSummary = useMemo(() => {
    const cfgs = feeConfigsData?.configs || [];
    const posCfg = cfgs.find((f: any) => f.channel === "POS_STORE");
    const shopeeCfg =
      cfgs.find((f: any) => f.channel === "SHOPEE" && f.subType === "STANDARD") ||
      cfgs.find((f: any) => f.channel === "SHOPEE");
    const tiktokCfg =
      cfgs.find((f: any) => f.channel === "TIKTOK_SHOP" && f.subType === "STANDARD") ||
      cfgs.find((f: any) => f.channel === "TIKTOK_SHOP");

    const posTaxRate = posCfg
      ? (posCfg.vatRate ?? 0.01) +
        (posCfg.personalTaxRate ?? 0.005) +
        (posCfg.transactionFeeRate || 0) +
        (posCfg.fixedFeeRate || 0)
      : 0.015;
    const shopeeRate = shopeeCfg
      ? (shopeeCfg.vatRate ?? 0.01) +
        (shopeeCfg.personalTaxRate ?? 0.005) +
        (shopeeCfg.transactionFeeRate ?? 0.06) +
        (shopeeCfg.fixedFeeRate ?? 0.16)
      : 0.235;
    const shopeeFixedAdd = shopeeCfg
      ? (shopeeCfg.infrastructureFee ?? 3000) + (shopeeCfg.hasPiShip ? (shopeeCfg.piShipFee ?? 2700) : 0)
      : 5700;
    const tiktokRate = tiktokCfg
      ? (tiktokCfg.vatRate ?? 0.01) +
        (tiktokCfg.personalTaxRate ?? 0.005) +
        (tiktokCfg.transactionFeeRate ?? 0.05) +
        (tiktokCfg.fixedFeeRate ?? 0.1)
      : 0.165;
    const tiktokFixedAdd = tiktokCfg
      ? (tiktokCfg.infrastructureFee ?? 3000) + (tiktokCfg.hasPiShip ? (tiktokCfg.piShipFee ?? 1620) : 0)
      : 3000;

    return {
      posTaxRate,
      posTaxPercent: Math.round(posTaxRate * 1000) / 10,
      shopeeRate,
      shopeePercent: Math.round(shopeeRate * 1000) / 10,
      shopeeFixedAdd,
      tiktokRate,
      tiktokPercent: Math.round(tiktokRate * 1000) / 10,
      tiktokFixedAdd,
    };
  }, [feeConfigsData]);


  // Exact matcher for PO line items vs Product variants (distinguishes sub-variants sharing 1 single 6-char SKU!)
  const doesPoItemMatchProduct = useCallback(
    (
      item: {
        productId?: string | null;
        sku?: string | null;
        productName?: string | null;
        colorName?: string | null;
        sizeName?: string | null;
      },
      p: {
        id: string;
        sku: string;
        name: string;
        colorName?: string | null;
        sizeName?: string | null;
      }
    ): boolean => {
      if (item.productId) {
        return item.productId === p.id;
      }
      if (item.sku && p.sku && item.sku.trim().toLowerCase() === p.sku.trim().toLowerCase()) {
        const colorMatch =
          !item.colorName || !p.colorName || item.colorName.trim().toLowerCase() === p.colorName.trim().toLowerCase();
        const sizeMatch =
          !item.sizeName || !p.sizeName || item.sizeName.trim().toLowerCase() === p.sizeName.trim().toLowerCase();
        return colorMatch && sizeMatch;
      }
      if (item.productName && p.name) {
        const nameMatch = item.productName.trim().toLowerCase() === p.name.trim().toLowerCase();
        const colorMatch =
          !item.colorName || !p.colorName || item.colorName.trim().toLowerCase() === p.colorName.trim().toLowerCase();
        const sizeMatch =
          !item.sizeName || !p.sizeName || item.sizeName.trim().toLowerCase() === p.sizeName.trim().toLowerCase();
        return nameMatch && colorMatch && sizeMatch;
      }
      return false;
    },
    []
  );

  const products = useMemo(() => {
    return initialProducts.map((p) => {
      let qcPassedTotal = 0;
      for (const o of factoryOrders) {
        if (o.status === "COMPLETED" || o.status === "PARTIAL_RETURN") {
          if (o.items && o.items.length > 0) {
            for (const item of o.items) {
              if (doesPoItemMatchProduct(item, p)) {
                qcPassedTotal += item.qcPassedQuantity || 0;
              }
            }
          } else {
            if (doesPoItemMatchProduct(o, p)) {
              qcPassedTotal += o.qcPassedQuantity || 0;
            }
          }
        }
      }

      const manualOverride = localStockOverrides[p.id] || 0;

      return {
        ...p,
        quantity: (p.quantity || 0) + qcPassedTotal + manualOverride,
      };
    });
  }, [initialProducts, factoryOrders, localStockOverrides, doesPoItemMatchProduct]);

  const [poSearch, setPoSearch] = useState("");
  const [poStatusFilter, setPoStatusFilter] = useState<string>("ALL");

  // Modals for Tab Nhập hàng
  const [showAddPoModal, setShowAddPoModal] = useState(false);
  const [showQcModal, setShowQcModal] = useState(false);
  const [selectedPo, setSelectedPo] = useState<FactoryOrder | null>(null);

  // Batch Detail Modal State
  const [showBatchDetailModal, setShowBatchDetailModal] = useState(false);
  const [selectedPoForDetail, setSelectedPoForDetail] = useState<FactoryOrder | null>(null);

  const openBatchDetailModal = (po: FactoryOrder) => {
    setSelectedPoForDetail(po);
    setShowBatchDetailModal(true);
  };

  const handleDeleteBatchOrder = async (po: FactoryOrder) => {
    const isCompleted = po.status === "COMPLETED" || (po.qcPassedQuantity !== undefined && po.qcPassedQuantity > 0);

    const isOk = await confirm({
      title: isCompleted
        ? `⚠️ Cảnh báo: Xóa phiếu đã nhập kho ${po.batchCode}?`
        : `Xóa phiếu đặt NSX ${po.batchCode}?`,
      description: isCompleted
        ? `Phiếu đặt lô hàng ${po.batchCode} đã được nhập kho (${(po.qcPassedQuantity || po.orderQuantity).toLocaleString()} sản phẩm). Nếu bạn xóa phiếu đặt này, hệ thống sẽ tự động XÓA / TRỪ TOÀN BỘ TỒN KHO tương ứng của các sản phẩm trong lô hàng khỏi kho dữ liệu. Bạn có chắc chắn muốn tiếp tục không?`
        : `Bạn có chắc chắn muốn xóa phiếu đặt NSX này không? Dữ liệu lô hàng sẽ bị loại bỏ khỏi danh sách.`,
      confirmLabel: isCompleted ? "Xóa phiếu & Trừ tồn kho" : "Xóa lô hàng",
      cancelLabel: "Hủy",
      tone: "destructive",
    });

    if (isOk) {
      try {
        const res = await fetch(`/api/factory-orders/${po.id}`, { method: "DELETE" });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Lỗi xoá phiếu đặt");
        }
        await mutatePos();
        setShowBatchDetailModal(false);
        setSelectedPoForDetail(null);
        notify({
          tone: "success",
          title: "Đã xóa lô hàng thành công",
          body: isCompleted
            ? `Đã xóa phiếu đặt ${po.batchCode} và trừ tồn kho tương ứng.`
            : `Đã xóa phiếu đặt NSX ${po.batchCode}`,
        });
      } catch (e: any) {
        notify({ tone: "error", title: "Lỗi", body: e.message });
      }
    }
  };

  // Batch Label Print Modal State (Tem Lô Hàng 3.5cm x 2.5cm)
  const [showBatchLabelModal, setShowBatchLabelModal] = useState(false);
  const [selectedPoForBatchLabel, setSelectedPoForBatchLabel] = useState<FactoryOrder | null>(null);
  const [batchLabelConfig, setBatchLabelConfig] = useState<BatchLabelConfig>({
    widthMm: 35,
    heightMm: 25,
    showSku: true,
    showBatchCode: true,
    showOrderDate: true,
    showReceivedDate: true,
    showManufacturer: true,
    printQuantity: 10,
  });

  // NSX Defect Ticket Return Modal State
  const [showReturnDefectModal, setShowReturnDefectModal] = useState(false);
  const [selectedReturnPo, setSelectedReturnPo] = useState<FactoryOrder | null>(null);

  // New PO Form State (Multi-item Support)
  type PoItemInput = {
    id: string;
    productId: string;
    productName: string;
    sku: string;
    colorName: string;
    sizeName: string;
    orderQuantity: number;
    unitCost?: number;
    lineTotalCost?: number;
  };

  const [poMfrName, setPoMfrName] = useState("");
  const [poOrderDate, setPoOrderDate] = useState(todayStr);
  const [poExpectedDate, setPoExpectedDate] = useState("");
  const [poNotes, setPoNotes] = useState("");

  // Cấu thành Chi phí & Định giá Đơn đặt NSX theo Cụm Sản phẩm
  type CustomCostItem = {
    id: string;
    name: string;
    amount: number;
  };

  const [poTargetMargin, setPoTargetMargin] = useState<string>("30");

  // Chi phí tùy chỉnh và giá gộp theo từng cụm sản phẩm (5 ký tự đầu)
  const [poClusterCosts, setPoClusterCosts] = useState<Record<string, CustomCostItem[]>>({});
  const [poClusterMargins, setPoClusterMargins] = useState<Record<string, string>>({});
  const [poClusterBatchInputs, setPoClusterBatchInputs] = useState<Record<string, string>>({});
  const [hoveredTableCluster, setHoveredTableCluster] = useState<string | null>(null);

  const [poItems, setPoItems] = useState<PoItemInput[]>([
    { id: "item-init-1", productId: "", productName: "", sku: "", colorName: "", sizeName: "", orderQuantity: 100, unitCost: 0, lineTotalCost: 0 }
  ]);

  const getClusterKey = useCallback((sku: string, id: string, productId?: string) => {
    const clean = (sku || "").trim().toUpperCase();
    const matchedProd =
      (productId ? products.find((p) => p.id === productId) : undefined) ||
      (clean ? products.find((p) => p.sku.trim().toUpperCase() === clean) : undefined);
    if (matchedProd) {
      return `PROD_${matchedProd.category.id}_${matchedProd.subcategory.id}_${matchedProd.itemCode || matchedProd.sku.slice(0, 6)}`;
    }
    if (clean.length >= 5) return clean.slice(0, 5);
    if (clean.length > 0) return clean;
    return `TEMP_${id}`;
  }, [products]);

  const addPoItemRow = useCallback(() => {
    setPoItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}-${prev.length}`, productId: "", productName: "", sku: "", colorName: "", sizeName: "", orderQuantity: 100, unitCost: 0, lineTotalCost: 0 }
    ]);
  }, []);

  const addVariantToCluster = useCallback((clusterKey: string, sampleSku: string, productName: string) => {
    const prefix = isAdidasStyleSku(sampleSku)
      ? ""
      : sampleSku && sampleSku.length >= 5
      ? sampleSku.slice(0, 5).toUpperCase()
      : clusterKey.startsWith("TEMP_") || clusterKey.startsWith("PROD_")
      ? ""
      : clusterKey;
    setPoItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${prev.length}`,
        productId: "",
        productName: productName || "",
        sku: prefix,
        colorName: "",
        sizeName: "",
        orderQuantity: 100,
        unitCost: 0,
        lineTotalCost: 0,
      }
    ]);
  }, []);

  const removePoItemRow = useCallback((id: string) => {
    setPoItems((prev) => (prev.length > 1 ? prev.filter((i) => i.id !== id) : prev));
  }, []);

  const removeCluster = useCallback((clusterKey: string) => {
    setPoItems((prev) => {
      const remaining = prev.filter((i) => getClusterKey(i.sku, i.id, i.productId) !== clusterKey);
      if (remaining.length === 0) {
        return [{ id: `item-${Date.now()}`, productId: "", productName: "", sku: "", colorName: "", sizeName: "", orderQuantity: 100, unitCost: 0, lineTotalCost: 0 }];
      }
      return remaining;
    });
  }, [getClusterKey]);

  const updatePoItemRow = useCallback((id: string, field: keyof PoItemInput, val: any) => {
    setPoItems((prev) => {
      return prev.map((item) => {
        if (item.id !== id) return item;
        if (field === "productId") {
          const prod = products.find((p) => p.id === val);
          if (prod) {
            const unit = prod.costPrice > 0 ? prod.costPrice : (item.unitCost || 0);
            const qty = Number(item.orderQuantity) || 100;
            return {
              ...item,
              productId: val,
              productName: prod.name,
              sku: prod.sku,
              colorName: prod.colorName || "",
              sizeName: prod.sizeName || "",
              unitCost: unit,
              lineTotalCost: unit * qty,
            };
          }
        }
        if (field === "orderQuantity") {
          const qty = Number(val) || 0;
          let unit = item.unitCost || 0;
          let lineTotal = item.lineTotalCost || 0;
          if (unit > 0) {
            lineTotal = Math.round(unit * qty);
          } else if (lineTotal > 0 && qty > 0) {
            unit = Math.round(lineTotal / qty);
          }
          return { ...item, orderQuantity: qty, unitCost: unit, lineTotalCost: lineTotal };
        }
        if (field === "lineTotalCost") {
          const lineTotal = parseFloat(val) || 0;
          const qty = Number(item.orderQuantity) || 0;
          const unit = qty > 0 ? Math.round(lineTotal / qty) : 0;
          return { ...item, lineTotalCost: lineTotal, unitCost: unit };
        }
        if (field === "unitCost") {
          const unit = parseFloat(val) || 0;
          const qty = Number(item.orderQuantity) || 0;
          const lineTotal = Math.round(unit * qty);
          return { ...item, unitCost: unit, lineTotalCost: lineTotal };
        }
        return { ...item, [field]: val };
      });
    });
  }, [products]);

  // Thêm chi phí tùy chỉnh cho cụm
  const addCustomCostToCluster = useCallback((clusterKey: string) => {
    setPoClusterCosts((prev) => {
      const existing = prev[clusterKey] || [];
      return {
        ...prev,
        [clusterKey]: [
          ...existing,
          { id: `cost-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: "", amount: 0 }
        ]
      };
    });
  }, []);

  const updateCustomCost = useCallback((clusterKey: string, costId: string, field: "name" | "amount", val: any) => {
    setPoClusterCosts((prev) => {
      const existing = prev[clusterKey] || [];
      return {
        ...prev,
        [clusterKey]: existing.map((c) => (c.id === costId ? { ...c, [field]: val } : c))
      };
    });
  }, []);

  const removeCustomCost = useCallback((clusterKey: string, costId: string) => {
    setPoClusterCosts((prev) => {
      const existing = prev[clusterKey] || [];
      return {
        ...prev,
        [clusterKey]: existing.filter((c) => c.id !== costId)
      };
    });
  }, []);

  // Phân bổ đều giá gộp nguyên chiếc cho toàn bộ cụm sản phẩm
  const applyClusterBatchTotalCost = useCallback((clusterKey: string, valStr: string) => {
    setPoClusterBatchInputs((prev) => ({ ...prev, [clusterKey]: valStr }));
    const totalAmount = parseFloat(valStr) || 0;
    setPoItems((prev) => {
      const clusterItems = prev.filter((i) => getClusterKey(i.sku, i.id, i.productId) === clusterKey);
      const clusterTotalQty = clusterItems.reduce((acc, i) => acc + (Number(i.orderQuantity) || 0), 0);
      if (totalAmount >= 0 && clusterTotalQty > 0) {
        const avgUnit = Math.round(totalAmount / clusterTotalQty);
        return prev.map((item) => {
          if (getClusterKey(item.sku, item.id, item.productId) !== clusterKey) return item;
          const qty = Number(item.orderQuantity) || 0;
          return {
            ...item,
            unitCost: avgUnit,
            lineTotalCost: Math.round(avgUnit * qty),
          };
        });
      }
      return prev;
    });
  }, [getClusterKey]);

  // Gom nhóm danh sách sản phẩm theo dòng sản phẩm / cụm SKU
  const poClusters = useMemo(() => {
    const clusterMap: Record<string, {
      key: string;
      prefix: string;
      isTemp: boolean;
      productName: string;
      sampleSku: string;
      items: PoItemInput[];
    }> = {};

    for (const item of poItems) {
      const key = getClusterKey(item.sku, item.id, item.productId);
      if (!clusterMap[key]) {
        const isTemp = key.startsWith("TEMP_");
        const matchedProd =
          (item.productId ? products.find((p) => p.id === item.productId) : undefined) ||
          (item.sku ? products.find((p) => p.sku.trim().toUpperCase() === item.sku.trim().toUpperCase()) : undefined);
        const displayPrefix = isTemp
          ? ""
          : matchedProd
          ? matchedProd.itemCode || matchedProd.sku
          : key.startsWith("PROD_")
          ? item.sku || ""
          : key;
        clusterMap[key] = {
          key,
          prefix: displayPrefix,
          isTemp,
          productName: item.productName || "",
          sampleSku: item.sku || "",
          items: [],
        };
      }
      if (!clusterMap[key].productName && item.productName) {
        clusterMap[key].productName = item.productName;
      }
      if (!clusterMap[key].sampleSku && item.sku) {
        clusterMap[key].sampleSku = item.sku;
      }
      clusterMap[key].items.push(item);
    }

    return Object.values(clusterMap).map((cl) => {
      const customCosts = poClusterCosts[cl.key] || [];
      const totalCustomCosts = customCosts.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
      const totalQty = cl.items.reduce((acc, i) => acc + (Number(i.orderQuantity) || 0), 0);
      
      const totalDirectItemsCost = cl.items.reduce((acc, i) => {
        const lineTotal = Number(i.lineTotalCost);
        const qty = Number(i.orderQuantity) || 0;
        if (lineTotal > 0) return acc + lineTotal;
        return acc + (qty * (Number(i.unitCost) || 0));
      }, 0);

      const totalClusterCost = totalDirectItemsCost + totalCustomCosts;
      const unitCostAvg = totalQty > 0 ? Math.round(totalClusterCost / totalQty) : 0;

      const marginRate = (parseFloat(poClusterMargins[cl.key] || poTargetMargin || "30") || 30) / 100;

      // Giá bán gợi ý Cửa hàng (POS) & Web (+ chi phí cố định phân bổ + thuế POS/Web)
      const posWebCostWithFixed = unitCostAvg + unitFixedCost;
      const posDenom = 1 - (channelFeeSummary.posTaxRate + marginRate);
      const suggestedPosPrice = posDenom > 0.05
        ? Math.ceil((posWebCostWithFixed / posDenom) / 1000) * 1000
        : unitCostAvg * 1.5;

      // Giá bán gợi ý Sàn TMĐT (Shopee: bù phí sàn & thuế)
      const shopeeDenom = 1 - (channelFeeSummary.shopeeRate + marginRate);
      const suggestedShopeePrice = shopeeDenom > 0.05
        ? Math.ceil(((unitCostAvg + channelFeeSummary.shopeeFixedAdd) / shopeeDenom) / 1000) * 1000
        : Math.round(suggestedPosPrice * 1.25);

      return {
        ...cl,
        totalQty,
        totalDirectItemsCost,
        customCosts,
        totalCustomCosts,
        totalClusterCost,
        unitCostAvg,
        marginRate,
        suggestedPosPrice,
        suggestedShopeePrice,
      };
    });
  }, [poItems, poClusterCosts, poClusterMargins, poTargetMargin, unitFixedCost, channelFeeSummary, getClusterKey, products]);

  // Tổng hợp toàn bộ đơn đặt hàng NSX
  const poOverallSummary = useMemo(() => {
    const totalQty = poClusters.reduce((acc, c) => acc + c.totalQty, 0);
    const totalCost = poClusters.reduce((acc, c) => acc + c.totalClusterCost, 0);
    const unitCostAvg = totalQty > 0 ? Math.round(totalCost / totalQty) : 0;
    return {
      totalQty,
      totalCost,
      unitCostAvg,
      clusterCount: poClusters.length,
    };
  }, [poClusters]);

  // QC Inspection Item State
  type QcItemState = {
    itemId: string;
    productName: string;
    sku?: string | null;
    colorName?: string | null;
    sizeName?: string | null;
    orderQuantity: number;
    passedQty: number;
    failedQty: number;
  };

  const [qcItemStates, setQcItemStates] = useState<QcItemState[]>([]);
  const [qcFailReasonNotes, setQcFailReasonNotes] = useState("");
  const [qcNotes, setQcNotes] = useState("");

  // Tab 3: Tồn kho State & Barcode Lookup
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryStockFilter, setInventoryStockFilter] = useState<"ALL" | "LOW_STOCK" | "OUT_OF_STOCK" | "IN_STOCK">("ALL");
  const [selectedInventoryProduct, setSelectedInventoryProduct] = useState<Product | null>(null);
  const [showInventoryLookupDrawer, setShowInventoryLookupDrawer] = useState(false);

  // Backup Reprint state (Tab 3 Tồn kho — shows only in-stock tags + Manufacturer filter)
  const [reprintTarget, setReprintTarget] = useState<{ title: string; products: Product[] } | null>(null);

  const reprintBatchSources = useMemo(() => {
    return factoryOrders.map((o) => {
      const mfr =
        o.manufacturer ||
        manufacturers.find((m) => (o.manufacturerId && m.id === o.manufacturerId) || m.name === o.manufacturerName) ||
        null;
      return {
        id: o.id,
        code: o.code,
        batchCode: o.batchCode,
        status: o.status,
        manufacturerId: o.manufacturerId || mfr?.id || null,
        manufacturerName: o.manufacturerName,
        manufacturerCode: mfr?.code || null,
        country: mfr?.country || null,
        orderDate: o.orderDate,
        receivedDate: o.receivedDate || null,
        productId: o.productId || null,
        sku: o.sku || null,
        colorName: o.colorName || null,
        sizeName: o.sizeName || null,
        orderQuantity: o.orderQuantity,
        qcPassedQuantity: o.qcPassedQuantity,
        items: o.items?.map((it) => ({
          productId: it.productId || null,
          sku: it.sku || null,
          colorName: it.colorName || null,
          sizeName: it.sizeName || null,
          orderQuantity: it.orderQuantity,
          qcPassedQuantity: it.qcPassedQuantity,
        })),
      };
    });
  }, [factoryOrders, manufacturers]);

  // Check Overdue Orders
  const overdueOrders = useMemo(() => {
    return factoryOrders.filter(
      (o) => o.status !== "COMPLETED" && o.status !== "PARTIAL_RETURN" && o.expectedDate && o.expectedDate < todayStr
    );
  }, [factoryOrders, todayStr]);

  // Handle Create New Factory Purchase Order (Multi-Item Order Support & Cluster Pricing)
  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poMfrName.trim()) {
      return notify({ tone: "error", title: "Thiếu thông tin", body: "Vui lòng chọn Nhà sản xuất (NSX)." });
    }

    const validItems = poItems.filter((i) => (i.productName.trim() || i.sku.trim()) && i.orderQuantity > 0);
    if (validItems.length === 0) {
      return notify({ tone: "error", title: "Chưa có sản phẩm", body: "Vui lòng thêm ít nhất 1 sản phẩm/biến thể và nhập số lượng đặt." });
    }

    const totalQty = poOverallSummary.totalQty;
    const mainItem = validItems[0];
    const summaryTitle = validItems.length > 1
      ? `${mainItem.productName || mainItem.sku} (+${validItems.length - 1} biến thể khác)`
      : `${mainItem.productName || mainItem.sku}${mainItem.colorName ? ` • ${mainItem.colorName}` : ""}${mainItem.sizeName ? ` (${mainItem.sizeName})` : ""}`;

    const orderNum = factoryOrders.length + 1;
    const selectedMfr = manufacturers.find((m) => m.name === poMfrName);
    const batchCode = generateOriginBatchCode(
      selectedMfr?.country,
      selectedMfr?.code,
      factoryOrders.map((o) => o.batchCode)
    );
    const code = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(orderNum).padStart(3, "0")}`;

    try {
      const res = await fetch("/api/factory-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          batchCode,
          manufacturerId: selectedMfr?.id || undefined,
          manufacturerName: poMfrName,
          productName: summaryTitle,
          sku: mainItem.sku || undefined,
          productId: mainItem.productId || undefined,
          orderQuantity: totalQty,
          orderDate: poOrderDate || todayStr,
          expectedDate: poExpectedDate || new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
          qcNotes: poNotes,
          status: "IN_PRODUCTION",
          costType: "CUSTOM_HYBRID",
          costBreakdown: {
            clusters: poClusters.map((cl) => ({
              key: cl.key,
              prefix: cl.prefix,
              productName: cl.productName,
              customCosts: cl.customCosts,
              totalCustomCosts: cl.totalCustomCosts,
              totalClusterCost: cl.totalClusterCost,
              unitCostAvg: cl.unitCostAvg,
              targetMargin: cl.marginRate,
              suggestedPosPrice: cl.suggestedPosPrice,
              suggestedShopeePrice: cl.suggestedShopeePrice,
            })),
          },
          targetMargin: (parseFloat(poTargetMargin) || 30) / 100,
          unitCost: poOverallSummary.unitCostAvg,
          totalCost: poOverallSummary.totalCost,
          suggestedPrice: poClusters[0]?.suggestedPosPrice || 0,
          items: validItems.map((item) => {
            const cl = poClusters.find((c) => c.key === getClusterKey(item.sku, item.id, item.productId));
            const clusterSharePerUnit = cl && cl.totalQty > 0 ? Math.round(cl.totalCustomCosts / cl.totalQty) : 0;
            const directUnit = Number(item.unitCost) || 0;
            const finalUnitCost = directUnit > 0 ? (directUnit + clusterSharePerUnit) : (cl?.unitCostAvg || 0);

            const clMargin = cl?.marginRate || 0.3;
            const denom = 1 - (channelFeeSummary.posTaxRate + clMargin);
            const itemSuggPrice = denom > 0.05
              ? Math.ceil(((finalUnitCost + unitFixedCost) / denom) / 1000) * 1000
              : (cl?.suggestedPosPrice || finalUnitCost * 1.5);
            const shopeeDenom = 1 - (channelFeeSummary.shopeeRate + clMargin);
            const itemShopeePrice = shopeeDenom > 0.05
              ? Math.ceil(((finalUnitCost + channelFeeSummary.shopeeFixedAdd) / shopeeDenom) / 1000) * 1000
              : Math.round(itemSuggPrice * 1.25);

            return {
              productId: item.productId || undefined,
              productName: item.productName || item.sku,
              sku: item.sku || "",
              colorName: item.colorName || undefined,
              sizeName: item.sizeName || undefined,
              orderQuantity: item.orderQuantity,
              qcPassedQuantity: 0,
              qcFailedQuantity: 0,
              unitCost: finalUnitCost,
              totalCost: finalUnitCost * item.orderQuantity,
              suggestedPrice: itemSuggPrice,
              channelPrices: {
                POS_STORE: itemSuggPrice,
                WEBSITE: itemSuggPrice,
                SHOPEE: itemShopeePrice,
              },
            };
          }),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Lỗi tạo đơn đặt NSX");
      }

      const resData = await res.json();
      const createdPo = resData.order;
      const alerts = Array.isArray(resData.priceAlerts) ? resData.priceAlerts : [];
      await mutatePos();
      await mutate();

      if (alerts.length > 0) {
        setPoPriceVarianceAlerts(alerts);
        if (createdPo) setPendingPoForLabelPrint(createdPo);
        notify({
          tone: "warning",
          title: `⚠️ Cảnh báo biến động giá nhập (${alerts.length} biến thể)`,
          body: `Giá nhập thực tế trên phiếu ${code} (Lô ${batchCode}) chênh lệch lớn so với giá nhập cơ sở ban đầu. Bạn có thể kiểm tra giá mới và bấm In Tem Dán Lô ngay.`,
        });
      } else {
        notify({
          tone: "success",
          title: `Đã tạo phiếu đặt NSX • Mã Lô: ${batchCode}`,
          body: `Phiếu ${code} (${validItems.length} mặt hàng - Tổng ${totalQty} cái) đã tạo cho ${poMfrName}. Mở sẵn bảng in tem dán trực tiếp lên sản phẩm!`,
        });
        if (createdPo) {
          openBatchLabelModal(createdPo);
        }
      }
      setShowAddPoModal(false);

      // Reset Form
      setPoItems([{ id: "item-init-1", productId: "", productName: "", sku: "", colorName: "", sizeName: "", orderQuantity: 100, unitCost: 0, lineTotalCost: 0 }]);
      setPoClusterCosts({});
      setPoClusterMargins({});
      setPoClusterBatchInputs({});
      setPoTargetMargin("30");

      // Prompt to print Batch Labels immediately (only if no critical price alert modal is open, or after user reviews it)
      if (alerts.length === 0) {
        setSelectedPoForBatchLabel(createdPo);
        setBatchLabelConfig((prev) => ({ ...prev, printQuantity: totalQty }));
        setShowBatchLabelModal(true);
      }

      // Reset Form
      setPoMfrName("");
      setPoExpectedDate("");
      setPoNotes("");
    } catch (e: any) {
      notify({ tone: "error", title: "Lỗi", body: e.message });
    }
  };

  // Quick Apply Suggested Selling Price (supports distinct per-variant costPrice -> suggestedPrice!)
  const handleQuickApplySuggestedPrice = async (group: any, fallbackPrice: number) => {
    try {
      const variantPricingPayload = (group.variants || []).map((v: Product) => {
        const vCost = v.costPrice || 0;
        const vMargin = v.targetMargin || 0.3;
        const vEst = computeEstimatedChannelPricing(vCost, vMargin);
        const vSuggestedPos =
          (vCost > 0 ? vEst.suggestedPosPrice : 0) ||
          (v.suggestedPrice && v.suggestedPrice > 0 ? v.suggestedPrice : 0) ||
          fallbackPrice;
        const vBd =
          v.costBreakdown && typeof v.costBreakdown === "object"
            ? { ...(v.costBreakdown as any), hasCostVarianceAlert: false }
            : undefined;
        return {
          id: v.id,
          sellingPrice: vSuggestedPos,
          suggestedPrice: vSuggestedPos,
          channelPrices: vEst.channelPrices || v.channelPrices,
          ...(vBd ? { costBreakdown: vBd } : {}),
        };
      });

      const sampleBreakdown = group.variants[0]?.costBreakdown;
      const cleanedBreakdown =
        sampleBreakdown && typeof sampleBreakdown === "object"
          ? { ...sampleBreakdown, hasCostVarianceAlert: false }
          : undefined;

      const res = await fetch("/api/products/batch-update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: group.category.id,
          subcategoryId: group.subcategory.id,
          itemCode: group.itemCode,
          colorCode: group.colorCode || undefined,
          sellingPrice: fallbackPrice,
          ...(cleanedBreakdown ? { costBreakdown: cleanedBreakdown } : {}),
          variantPricing: variantPricingPayload,
        }),
      });
      if (!res.ok) throw new Error("Cập nhật giá thất bại");
      const prices = variantPricingPayload.map((vp: any) => vp.sellingPrice).filter((p: number) => p > 0);
      const minApplied = prices.length > 0 ? Math.min(...prices) : fallbackPrice;
      const maxApplied = prices.length > 0 ? Math.max(...prices) : fallbackPrice;
      const appliedText =
        minApplied === maxApplied
          ? `${minApplied.toLocaleString("vi-VN")} ₫`
          : `${minApplied.toLocaleString("vi-VN")} - ${maxApplied.toLocaleString("vi-VN")} ₫`;
      notify({
        tone: "success",
        title: "Đã cập nhật giá bán",
        body: `Đã áp dụng giá bán ${appliedText} cho dòng sản phẩm "${group.name}"`,
      });
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    }
  };

  const handleQuickApplyVariantSuggestedPrice = async (variant: Product, price: number) => {
    try {
      const cleanedBreakdown =
        variant.costBreakdown && typeof variant.costBreakdown === "object"
          ? { ...variant.costBreakdown, hasCostVarianceAlert: false }
          : undefined;

      const res = await fetch(`/api/products/${variant.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sellingPrice: price,
          ...(cleanedBreakdown ? { costBreakdown: cleanedBreakdown } : {}),
        }),
      });
      if (!res.ok) throw new Error("Cập nhật giá thất bại");
      notify({
        tone: "success",
        title: "Đã cập nhật giá bán",
        body: `Đã áp dụng giá bán ${price.toLocaleString("vi-VN")} ₫ cho biến thể "${variant.sku}"`,
      });
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    }
  };

  // Open QC Inspection Modal (Supports Item/Variant-level QC)
  const openQcModal = (po: FactoryOrder) => {
    setSelectedPo(po);
    setShowQcModal(true);
  };

  useEffect(() => {
    if (showQcModal && selectedPo) {
      const isNewInspection = selectedPo.status === "QC_INSPECTION" || selectedPo.status === "IN_PRODUCTION";

      if (selectedPo.items && selectedPo.items.length > 0) {
        const itemsInit = selectedPo.items.map((item) => {
          const hasQcRecord = !isNewInspection && (item.qcPassedQuantity !== undefined || item.qcFailedQuantity !== undefined);
          const passed = hasQcRecord
            ? (item.qcPassedQuantity ?? item.orderQuantity)
            : item.orderQuantity;
          const failed = hasQcRecord
            ? (item.qcFailedQuantity ?? Math.max(0, item.orderQuantity - passed))
            : 0;
          return {
            itemId: item.id,
            productName: item.productName,
            sku: item.sku,
            colorName: item.colorName,
            sizeName: item.sizeName,
            orderQuantity: item.orderQuantity,
            passedQty: passed,
            failedQty: failed,
          };
        });
        setQcItemStates(itemsInit);
      } else {
        const hasQcRecord = !isNewInspection && (selectedPo.qcPassedQuantity !== undefined || selectedPo.qcFailedQuantity !== undefined);
        const passed = hasQcRecord
          ? (selectedPo.qcPassedQuantity ?? selectedPo.orderQuantity)
          : selectedPo.orderQuantity;
        const failed = hasQcRecord
          ? (selectedPo.qcFailedQuantity ?? Math.max(0, selectedPo.orderQuantity - passed))
          : 0;
        setQcItemStates([
          {
            itemId: "item-single",
            productName: selectedPo.productName,
            sku: selectedPo.sku || "SKU-AUTO",
            colorName: selectedPo.colorName,
            sizeName: selectedPo.sizeName,
            orderQuantity: selectedPo.orderQuantity,
            passedQty: passed,
            failedQty: failed,
          },
        ]);
      }
      setQcFailReasonNotes(selectedPo.failReasonNotes || "");
      setQcNotes(selectedPo.qcNotes || "");
    }
  }, [showQcModal, selectedPo]);

  const updateQcItemQty = (itemId: string, type: "passed" | "failed", valueStr: string) => {
    const val = Math.max(0, Number(valueStr) || 0);
    setQcItemStates((prev) =>
      prev.map((item) => {
        if (item.itemId !== itemId) return item;
        if (type === "passed") {
          const newPassed = Math.min(item.orderQuantity, val);
          const newFailed = Math.max(0, item.orderQuantity - newPassed);
          return { ...item, passedQty: newPassed, failedQty: newFailed };
        } else {
          const newFailed = Math.min(item.orderQuantity, val);
          const newPassed = Math.max(0, item.orderQuantity - newFailed);
          return { ...item, passedQty: newPassed, failedQty: newFailed };
        }
      })
    );
  };

  // Open Batch Label Printing Modal
  const openBatchLabelModal = (po: FactoryOrder) => {
    setSelectedPoForBatchLabel(po);
    setBatchLabelConfig((prev) => ({ ...prev, printQuantity: po.orderQuantity }));
    setShowBatchLabelModal(true);
  };

  // Open Return Defect Ticket Modal
  const openReturnDefectModal = (po: FactoryOrder) => {
    setSelectedReturnPo(po);
    setShowReturnDefectModal(true);
  };

  // Save QC Inspection Result & Auto Update Inventory
  const handleSaveQc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo) return;

    const totalPassed = qcItemStates.reduce((acc, i) => acc + (Number(i.passedQty) || 0), 0);
    const totalFailed = qcItemStates.reduce((acc, i) => acc + (Number(i.failedQty) || 0), 0);

    const isAllPass = totalFailed === 0;
    const newStatus: FactoryOrder["status"] = totalFailed > 0 ? "PARTIAL_RETURN" : "COMPLETED";

    const updatedItems = (selectedPo.items || []).map((item) => {
      const match = qcItemStates.find((st) => st.itemId === item.id);
      if (match) {
        return {
          ...item,
          qcPassedQuantity: match.passedQty,
          qcFailedQuantity: match.failedQty,
        };
      }
      return item;
    });

    const updatedPo: FactoryOrder = {
      ...selectedPo,
      qcPassedQuantity: totalPassed,
      qcFailedQuantity: totalFailed,
      status: newStatus,
      receivedDate: todayStr,
      qcNotes: qcNotes,
      failReasonNotes: qcFailReasonNotes,
      items: updatedItems.length > 0 ? updatedItems : selectedPo.items,
    };

    const failedBatchCode = `${selectedPo.batchCode}-F`;
    const failedItems = qcItemStates
      .filter((st) => st.failedQty > 0)
      .map((st) => ({
        productId: (selectedPo.items || []).find((it) => it.id === st.itemId)?.productId,
        productName: st.productName,
        sku: st.sku,
        colorName: st.colorName,
        sizeName: st.sizeName,
        orderQuantity: st.failedQty,
        qcPassedQuantity: 0,
        qcFailedQuantity: st.failedQty,
      }));

    const failedPoPayload = !isAllPass
      ? {
          code: `PO-F-${selectedPo.code}`,
          batchCode: failedBatchCode,
          manufacturerId: selectedPo.manufacturerId,
          manufacturerName: selectedPo.manufacturerName,
          productName: selectedPo.productName,
          sku: selectedPo.sku,
          colorName: selectedPo.colorName,
          sizeName: selectedPo.sizeName,
          orderQuantity: totalFailed,
          qcPassedQuantity: 0,
          qcFailedQuantity: totalFailed,
          orderDate: selectedPo.orderDate,
          expectedDate: selectedPo.expectedDate,
          qcNotes: qcNotes,
          failReasonNotes: qcFailReasonNotes || "Hàng lỗi trả NSX sửa hoặc thay mới",
          items: failedItems,
        }
      : undefined;

    try {
      const res = await fetch(`/api/factory-orders/${selectedPo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qcPassedQuantity: totalPassed,
          qcFailedQuantity: totalFailed,
          status: newStatus,
          receivedDate: todayStr,
          qcNotes: qcNotes,
          failReasonNotes: qcFailReasonNotes,
          items: updatedItems,
          failedPo: failedPoPayload,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Lỗi lưu kết quả QC");
      }

      const resData = await res.json();
      const serverUpdatedPo = resData.order;
      const createdFailedPo = resData.failedPo;
      await mutatePos();

      // TH1: ALL PRODUCTS PASS 100% QC
      if (isAllPass) {
        notify({
          tone: "success",
          title: "🎉 QC thành công 100% & Đã Nhập Kho!",
          body: `Toàn bộ ${totalPassed.toLocaleString()} sản phẩm lô ${selectedPo.batchCode} đã đạt QC và cộng trực tiếp vào kho!`,
        });

        setShowQcModal(false);
        setSelectedPo(null);

        // Auto open print label modal for completed sale labels
        openBatchLabelModal(serverUpdatedPo || selectedPo);
      } 
      // TH2: PARTIAL QC PASS / DEFECTIVE ITEMS EXIST (totalFailed > 0)
      else {
        notify({
          tone: "warning",
          title: `⚠️ Đã tách lô lỗi ${failedBatchCode} trả NSX!`,
          body: `Đã nhập kho ${totalPassed.toLocaleString()} sản phẩm đạt QC và tự động tạo phiếu lô lỗi ${failedBatchCode} (${totalFailed.toLocaleString()} cái) để in tem trả NSX!`,
        });

        setShowQcModal(false);
        setSelectedPo(null);

        // Auto open print label modal for defective batch to print defect tags!
        openBatchLabelModal(createdFailedPo || serverUpdatedPo || selectedPo);
      }
    } catch (e: any) {
      notify({ tone: "error", title: "Lỗi", body: e.message });
    }
  };

  // Quick switch from Inventory tab to Factory Order tab with pre-filled product name
  const handleOrderMoreFromFactory = (prodName: string, skuStr?: string, mfrNameStr?: string, prodIdStr?: string) => {
    if (mfrNameStr) setPoMfrName(mfrNameStr);
    setPoItems([
      {
        id: `item-${Date.now()}`,
        productId: prodIdStr || "",
        productName: prodName,
        sku: skuStr || "",
        colorName: "",
        sizeName: "",
        orderQuantity: 100,
        unitCost: 0,
      }
    ]);
    setActiveSubTab("import");
    setShowAddPoModal(true);
  };

  // Filtered Factory Orders
  const filteredFactoryOrders = useMemo(() => {
    return factoryOrders.filter((o) => {
      const matchSearch =
        o.code.toLowerCase().includes(poSearch.toLowerCase()) ||
        o.batchCode.toLowerCase().includes(poSearch.toLowerCase()) ||
        o.manufacturerName.toLowerCase().includes(poSearch.toLowerCase()) ||
        o.productName.toLowerCase().includes(poSearch.toLowerCase()) ||
        (o.sku && o.sku.toLowerCase().includes(poSearch.toLowerCase()));

      let matchStatus = true;
      if (poStatusFilter === "OVERDUE") {
        matchStatus = o.status !== "COMPLETED" && o.status !== "PARTIAL_RETURN" && !!o.expectedDate && o.expectedDate < todayStr;
      } else if (poStatusFilter !== "ALL") {
        matchStatus = o.status === poStatusFilter;
      }
      return matchSearch && matchStatus;
    });
  }, [factoryOrders, poSearch, poStatusFilter, todayStr]);

  // Filtered Inventory Products (supports scanning fixed EAN-8 Barcode, 6-char SKU, Batch Code "CN-893-01", or combined product batch sticker "PG9105-CN-893-01")
  const batchMatchedSkusForSearch = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return new Set<string>();
    const skuSet = new Set<string>();
    for (const o of factoryOrders) {
      const bCode = (o.batchCode || "").trim().toLowerCase();
      const poCode = (o.code || "").trim().toLowerCase();
      if ((bCode && (bCode.includes(q) || q.includes(bCode))) || (poCode && poCode.includes(q))) {
        if (o.sku) skuSet.add(o.sku.trim().toLowerCase());
        if (o.items) {
          for (const it of o.items) {
            if (it.sku) skuSet.add(it.sku.trim().toLowerCase());
          }
        }
      }
    }
    return skuSet;
  }, [inventorySearch, factoryOrders]);

  const filteredInventoryProducts = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    // If user scanned a combined batch sticker like "28779094-CN-893-01" or "CX1185-CN-893-01", extract the leading token
    const scannedLeadingToken = q.includes("-") ? q.split("-")[0].trim() : "";

    return products.filter((p) => {
      const pSku = p.sku.toLowerCase();
      const pBarcode = (p.barcode || "").toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        pSku.includes(q) ||
        (scannedLeadingToken.length >= 4 && (pSku === scannedLeadingToken || pBarcode === scannedLeadingToken)) ||
        batchMatchedSkusForSearch.has(pSku) ||
        (pBarcode && pBarcode.includes(q)) ||
        (p.collectionName && p.collectionName.toLowerCase().includes(q)) ||
        (p.collectionCode && p.collectionCode.toLowerCase().includes(q));

      const qty = p.quantity || 0;
      let matchStock = true;
      if (inventoryStockFilter === "LOW_STOCK") matchStock = qty <= 5 && qty > 0;
      if (inventoryStockFilter === "OUT_OF_STOCK") matchStock = qty === 0;
      if (inventoryStockFilter === "IN_STOCK") matchStock = qty > 5;

      return matchSearch && matchStock;
    });
  }, [products, inventorySearch, inventoryStockFilter, batchMatchedSkusForSearch]);

  type InventoryGroupType = {
    key: string;
    name: string;
    category: Product["category"];
    subcategory: Product["subcategory"];
    collectionId?: string | null;
    collectionName?: string | null;
    collectionCode?: string | null;
    itemCode: string;
    colorName?: string | null;
    colorCode?: string | null;
    tier1Label: string;
    tier1ShortLabel: string;
    tier2Label: string;
    baseSku: string;
    imageUrl?: string | null;
    totalQuantity: number;
    totalIncomingQuantity: number;
    minPrice: number;
    maxPrice: number;
    hasLowStock: boolean;
    hasOutOfStock: boolean;
    colors: string[];
    sizes: string[];
    variants: (Product & { incomingQuantity: number })[];
  };

  // Helper to resolve dynamic classification tier labels from a product or list of variants
  const getProductTierLabels = useCallback((p?: Product | null, variantsList?: Product[]) => {
    const sourceProd =
      (p?.classificationAttributes && Array.isArray(p.classificationAttributes) && p.classificationAttributes.length > 0 ? p : null) ||
      variantsList?.find((v) => v.classificationAttributes && Array.isArray(v.classificationAttributes) && v.classificationAttributes.length > 0) ||
      p;

    const attrs =
      sourceProd?.classificationAttributes && Array.isArray(sourceProd.classificationAttributes)
        ? sourceProd.classificationAttributes
        : [];

    const rawTier1 = attrs[0]?.groupName?.trim() || "";
    const tier1Label = rawTier1 || "Màu sắc";
    const tier1ShortLabel = rawTier1 || "Màu";

    let tier2Label = "Size";
    if (attrs.length >= 3) {
      const g2 = attrs[1]?.groupName?.trim() || "Phân loại 2";
      const g3 = attrs[2]?.groupName?.trim() || "Phân loại 3";
      tier2Label = `${g2} • ${g3}`;
    } else if (attrs.length >= 2 && attrs[1]?.groupName?.trim()) {
      tier2Label = attrs[1].groupName.trim();
    }

    return { tier1Label, tier1ShortLabel, tier2Label };
  }, []);

  const getIncomingQtyForSku = useCallback(
    (productId: string, sku: string, name: string, colorName?: string | null, sizeName?: string | null) => {
      let count = 0;
      const targetProd = { id: productId, sku, name, colorName, sizeName };
      for (const o of factoryOrders) {
        if (o.status !== "COMPLETED" && o.status !== "PARTIAL_RETURN") {
          if (o.items && o.items.length > 0) {
            for (const item of o.items) {
              if (doesPoItemMatchProduct(item, targetProd)) {
                count += Math.max(0, item.orderQuantity - (item.qcPassedQuantity || 0));
              }
            }
          } else {
            if (doesPoItemMatchProduct(o, targetProd)) {
              count += Math.max(0, o.orderQuantity - (o.qcPassedQuantity || 0));
            }
          }
        }
      }
      return count;
    },
    [factoryOrders, doesPoItemMatchProduct]
  );

  const groupedInventoryProducts = useMemo(() => {
    const groupsMap = new Map<string, InventoryGroupType>();

    for (const p of filteredInventoryProducts) {
      // Group by 6-character prefix: [Cat(1)][Subcat(1)][ItemCode(2)][ColorCode(2)]
      const skuClean = (p.sku || "").trim().toUpperCase();
      const sku6Prefix = skuClean.length >= 6
        ? skuClean.slice(0, 6)
        : `${p.category.codeLetter}${p.subcategory.codeLetter}${(p.itemCode || "01").padStart(2, "0")}${(p.colorCode || "00").padStart(2, "0")}`;

      const key = `${p.category.id}_${p.subcategory.id}_${p.itemCode || "01"}_${p.colorCode || p.colorName || "default"}`;
      let group = groupsMap.get(key);

      if (!group) {
        const { tier1Label, tier1ShortLabel, tier2Label } = getProductTierLabels(p);
        group = {
          key,
          name: p.name,
          category: p.category,
          subcategory: p.subcategory,
          collectionId: p.collectionId,
          collectionName: p.collectionName,
          collectionCode: p.collectionCode,
          itemCode: p.itemCode || "01",
          colorName: p.colorName || null,
          colorCode: p.colorCode || null,
          tier1Label,
          tier1ShortLabel,
          tier2Label,
          baseSku: sku6Prefix,
          imageUrl: p.imageUrl,
          totalQuantity: 0,
          totalIncomingQuantity: 0,
          minPrice: p.sellingPrice,
          maxPrice: p.sellingPrice,
          hasLowStock: false,
          hasOutOfStock: false,
          colors: [],
          sizes: [],
          variants: [],
        };
        groupsMap.set(key, group);
      } else if (group.tier1Label === "Màu sắc" && p.classificationAttributes && p.classificationAttributes.length > 0) {
        const { tier1Label, tier1ShortLabel, tier2Label } = getProductTierLabels(p);
        group.tier1Label = tier1Label;
        group.tier1ShortLabel = tier1ShortLabel;
        group.tier2Label = tier2Label;
      }

      const qty = p.quantity || 0;
      const incomingQty = getIncomingQtyForSku(p.id, p.sku, p.name, p.colorName, p.sizeName);

      group.totalQuantity += qty;
      group.totalIncomingQuantity += incomingQty;

      if (qty === 0) group.hasOutOfStock = true;
      if (qty <= 5) group.hasLowStock = true;
      if (p.sellingPrice < group.minPrice) group.minPrice = p.sellingPrice;
      if (p.sellingPrice > group.maxPrice) group.maxPrice = p.sellingPrice;
      if (p.imageUrl && !group.imageUrl) group.imageUrl = p.imageUrl;
      if (p.colorName && !group.colors.includes(p.colorName)) group.colors.push(p.colorName);
      if (p.sizeName && !group.sizes.includes(p.sizeName)) group.sizes.push(p.sizeName);

      group.variants.push({ ...p, incomingQuantity: incomingQty });
    }

    for (const g of groupsMap.values()) {
      g.baseSku = formatClusterSkuDisplay(g.variants, g.baseSku);
    }

    return Array.from(groupsMap.values());
  }, [filteredInventoryProducts, getIncomingQtyForSku, getProductTierLabels]);

  const [expandedInventoryGroups, setExpandedInventoryGroups] = useState<Record<string, boolean>>({});

  const toggleInventoryGroup = (key: string) => {
    setExpandedInventoryGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    if (inventorySearch.trim()) {
      const newExpanded: Record<string, boolean> = {};
      groupedInventoryProducts.forEach((g) => {
        newExpanded[g.key] = true;
      });
      setExpandedInventoryGroups(newExpanded);
    }
  }, [inventorySearch, groupedInventoryProducts]);

  // Open Inventory Scanner / Lookup Drawer
  const openInventoryLookup = (product: Product) => {
    setSelectedInventoryProduct(product);
    setShowInventoryLookupDrawer(true);
  };

  // Search & Filters for Products Tab
  const [search, setSearch] = useState("");
  const [selectedCatId, setSelectedCatId] = useState("ALL");
  const [selectedCollectionId, setSelectedCollectionId] = useState("ALL");

  // Modals for Products Tab
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMfrModal, setShowMfrModal] = useState(false);
  const [showMfrListModal, setShowMfrListModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  // Form State for Add Product
  const [name, setName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [collectionName, setCollectionName] = useState("");
  const [collectionCode, setCollectionCode] = useState("");
  const [collectionMode, setCollectionMode] = useState<"SELECT" | "ADD" | "EDIT">("SELECT");
  const [openCollectionDropdown, setOpenCollectionDropdown] = useState(false);
  const [customCollectionCode, setCustomCollectionCode] = useState("");
  const [editingCollectionItem, setEditingCollectionItem] = useState<ProductCollection | null>(null);
  const [editCollectionName, setEditCollectionName] = useState("");
  const [editCollectionCode, setEditCollectionCode] = useState("");
  const [isCollectionSubmitting, setIsCollectionSubmitting] = useState(false);

  const [categoryName, setCategoryName] = useState("");
  const [subcategoryName, setSubcategoryName] = useState("");
  const [manufacturerId, setManufacturerId] = useState("");
  const [colorName, setColorName] = useState("");
  const [sizeName, setSizeName] = useState("");
  const [unit, setUnit] = useState("Cái");
  const [costPrice, setCostPrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [addPricingMode, setAddPricingMode] = useState<"MANUAL" | "AUTO_FROM_PO">("MANUAL");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pricing Form State for Add Product
  const [addCostType, setAddCostType] = useState<CostType>("PURCHASED");
  const [addCostBreakdown, setAddCostBreakdown] = useState<CostBreakdown | undefined>(undefined);
  const [addTargetMargin, setAddTargetMargin] = useState<number>(0.3);
  const [addTargetMarginStr, setAddTargetMarginStr] = useState<string>("30");
  const [addPricingStrategy, setAddPricingStrategy] = useState<PricingStrategy>("MARGIN");
  const [addChannelPrices, setAddChannelPrices] = useState<Record<string, number> | undefined>(undefined);
  const [addVariantPrices, setAddVariantPrices] = useState<
    Record<string, { costPrice: string; sellingPrice: string; isAutoSelling?: boolean }>
  >({});

  // Pricing Form State for Edit Group / Variant
  const [editCostType, setEditCostType] = useState<CostType>("PURCHASED");
  const [editCostBreakdown, setEditCostBreakdown] = useState<CostBreakdown | undefined>(undefined);
  const [editTargetMargin, setEditTargetMargin] = useState<number>(0.3);
  const [editTargetMarginStr, setEditTargetMarginStr] = useState<string>("30");
  const [editPricingStrategy, setEditPricingStrategy] = useState<PricingStrategy>("MARGIN");
  const [editChannelPrices, setEditChannelPrices] = useState<Record<string, number> | undefined>(undefined);
  const [editVariantPrices, setEditVariantPrices] = useState<
    Record<string, { costPrice: string; sellingPrice: string }>
  >({});

  // Helper: Tự động tính giá bán gợi ý các kênh (POS/Web & Sàn TMĐT) từ Giá nhập cơ sở + Thuế + Chi phí cố định
  const computeEstimatedChannelPricing = useCallback(
    (baseCostInput: number, marginInput: number = 0.3) => {
      const base = Math.max(0, Number(baseCostInput) || 0);
      if (base <= 0) {
        return {
          baseCost: 0,
          marginRate: marginInput,
          suggestedPosPrice: 0,
          suggestedShopeePrice: 0,
          suggestedTiktokPrice: 0,
          channelPrices: undefined as Record<string, number> | undefined,
        };
      }
      const marginRate = Math.min(0.85, Math.max(0.05, Number(marginInput) || 0.3));

      // 1. Kênh Cửa hàng (POS) & Website (+ chi phí cố định phân bổ + thuế POS/Web tùy chỉnh ở tab Thuế)
      const posWebCostWithFixed = base + unitFixedCost;
      const posDenom = 1 - (channelFeeSummary.posTaxRate + marginRate);
      const suggestedPosPrice =
        posDenom > 0.05
          ? Math.ceil(posWebCostWithFixed / posDenom / 1000) * 1000
          : Math.ceil((base * 1.5) / 1000) * 1000;

      // 2. Kênh Sàn TMĐT Shopee (bù phí sàn + thuế + phí hạ tầng/PiShip)
      const shopeeDenom = 1 - (channelFeeSummary.shopeeRate + marginRate);
      const suggestedShopeePrice =
        shopeeDenom > 0.05
          ? Math.ceil((base + channelFeeSummary.shopeeFixedAdd) / shopeeDenom / 1000) * 1000
          : Math.ceil((suggestedPosPrice * 1.28) / 1000) * 1000;

      // 3. Kênh TikTok Shop (bù phí sàn + thuế)
      const tiktokDenom = 1 - (channelFeeSummary.tiktokRate + marginRate);
      const suggestedTiktokPrice =
        tiktokDenom > 0.05
          ? Math.ceil((base + channelFeeSummary.tiktokFixedAdd) / tiktokDenom / 1000) * 1000
          : Math.ceil((suggestedPosPrice * 1.2) / 1000) * 1000;

      return {
        baseCost: base,
        marginRate,
        suggestedPosPrice,
        suggestedShopeePrice,
        suggestedTiktokPrice,
        channelPrices: {
          POS_STORE: suggestedPosPrice,
          WEBSITE: suggestedPosPrice,
          SHOPEE: suggestedShopeePrice,
          TIKTOK_SHOP: suggestedTiktokPrice,
        },
      };
    },
    [unitFixedCost, channelFeeSummary]
  );

  const addEstimatedPricing = useMemo(
    () => computeEstimatedChannelPricing(parseFloat(costPrice) || 0, addTargetMargin),
    [computeEstimatedChannelPricing, costPrice, addTargetMargin]
  );

  // Modal Cảnh báo chênh lệch Giá Nhập Thực Tế so với Giá Nhắm Chừng Ban Đầu khi tạo PO
  const [poPriceVarianceAlerts, setPoPriceVarianceAlerts] = useState<
    Array<{
      productId: string;
      sku: string;
      productName: string;
      oldCostPrice: number;
      newCostPrice: number;
      diffAmount: number;
      diffPercent: number;
      newSuggestedPrice: number;
      newSuggestedShopeePrice: number;
    }>
  >([]);
  const [pendingPoForLabelPrint, setPendingPoForLabelPrint] = useState<FactoryOrder | null>(null);

  // Custom Dropdown Open States
  const [openBrandDropdown, setOpenBrandDropdown] = useState(false);
  const [openCatDropdown, setOpenCatDropdown] = useState(false);
  const [openMatDropdown, setOpenMatDropdown] = useState(false);

  // Form State for Manufacturer
  const [editingMfr, setEditingMfr] = useState<Manufacturer | null>(null);
  const [mfrName, setMfrName] = useState("");
  const [mfrCode, setMfrCode] = useState("");
  const [mfrCountry, setMfrCountry] = useState("Việt Nam");
  const [mfrAddress, setMfrAddress] = useState("");
  const [mfrPhone, setMfrPhone] = useState("");
  const [mfrTaxId, setMfrTaxId] = useState("");
  const [isMfrSubmitting, setIsMfrSubmitting] = useState(false);

  // Stable random SKU & Fixed Barcode pool for the Add Product modal (never flickers while typing; re-rolls on open or click "Đổi mã")
  const [previewPool, setPreviewPool] = useState<{ skus: string[]; barcodes: string[] }>({ skus: [], barcodes: [] });
  const rollPreviewSkuPool = useCallback(() => {
    const existingSkus = products.map((p) => p.sku).filter(Boolean);
    const existingBarcodes = new Set(products.map((p) => p.barcode).filter(Boolean));
    const skus = generateAdidasSkus(200, existingSkus);
    const barcodes: string[] = [];
    for (let i = 0; i < 200; i++) {
      const bc = generateFixedRetailBarcode(existingBarcodes);
      existingBarcodes.add(bc);
      barcodes.push(bc);
    }
    setPreviewPool({ skus, barcodes });
  }, [products]);

  // Handle Add Product
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    if (!name.trim()) return notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập tên sản phẩm" });
    if (!categoryName.trim()) return notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập Loại hàng" });
    if (!subcategoryName.trim()) return notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập Chủng loại sản phẩm" });

    setIsSubmitting(true);
    try {
      const activeGroups = classificationGroups
        .filter((g) => g.name.trim() && g.options.length > 0)
        .slice(0, 3);

      const finalColorName = activeGroups[0]?.options.join(", ") || (selectedColors.length > 0 ? selectedColors.join(", ") : colorName);
      const finalSizeName = activeGroups[1]?.options.join(", ") || (selectedSizes.length > 0 ? selectedSizes.join(", ") : sizeName);

      const payloadClassificationGroups = classificationGroups
        .filter((g) => g.name.trim())
        .map((g) => ({
          id: g.id,
          name: g.name.trim(),
          options: g.options,
        }));

      // Build per-variant pricing overrides if entered in Bảng xem trước biến thể SKU
      const variantPricesPayload: Record<
        string,
        { costPrice: number; sellingPrice: number; suggestedPrice: number; channelPrices?: Record<string, number> }
      > = {};
      if (addPricingMode === "MANUAL" && previewData.previewVariants && previewData.previewVariants.length > 0) {
        const defaultCostNum = parseFloat(costPrice) || 0;
        const defaultSellingNum = parseFloat(sellingPrice) || 0;
        for (const pv of previewData.previewVariants) {
          const customEntry = addVariantPrices[pv.combinationName];
          if (customEntry && (customEntry.costPrice !== "" || customEntry.sellingPrice !== "")) {
            const vCost = customEntry.costPrice !== "" ? parseFloat(customEntry.costPrice) || 0 : defaultCostNum;
            const vEst = computeEstimatedChannelPricing(vCost, addTargetMargin);
            const vSelling =
              customEntry.sellingPrice !== ""
                ? parseFloat(customEntry.sellingPrice) || 0
                : customEntry.costPrice !== ""
                ? vEst.suggestedPosPrice
                : defaultSellingNum;
            variantPricesPayload[pv.combinationName] = {
              costPrice: vCost,
              sellingPrice: vSelling,
              suggestedPrice: vEst.suggestedPosPrice || 0,
              channelPrices: vEst.channelPrices,
            };
          }
        }
      }

      // Map previewed 6-char Adidas SKUs & Fixed Retail EAN-8 Barcodes so saved values match the live preview 100%
      const previewSkusPayload: Record<string, string> = {};
      const previewBarcodesPayload: Record<string, string> = {};
      if (previewData.activeGroupCount === 0) {
        previewSkusPayload["__SINGLE__"] = previewData.skuPreview;
        previewBarcodesPayload["__SINGLE__"] = previewData.barcodePreview;
      } else {
        for (const pv of previewData.previewVariants) {
          previewSkusPayload[pv.combinationName] = pv.sku;
          previewBarcodesPayload[pv.combinationName] = pv.barcode;
        }
      }

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          brandName,
          collectionId: collectionId || null,
          collectionName: collectionName || null,
          collectionCode: collectionCode || null,
          categoryName,
          categoryCodeLetter: previewData.catLet,
          subcategoryName,
          subcategoryCodeLetter: previewData.subcatLet,
          manufacturerId: manufacturerId || null,
          colorName: finalColorName,
          sizeName: finalSizeName,
          classificationGroups: payloadClassificationGroups,
          previewSkus: previewSkusPayload,
          previewBarcodes: previewBarcodesPayload,
          unit,
          costPrice: parseFloat(costPrice) || 0,
          sellingPrice: parseFloat(sellingPrice) || 0,
          costType: addCostType,
          costBreakdown: addCostBreakdown,
          targetMargin: addTargetMargin,
          pricingStrategy: addPricingStrategy,
          suggestedPrice: addEstimatedPricing.suggestedPosPrice || 0,
          channelPrices: addEstimatedPricing.channelPrices || addChannelPrices,
          variantPrices: Object.keys(variantPricesPayload).length > 0 ? variantPricesPayload : undefined,
          imageUrl,
          description,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Tạo sản phẩm thất bại");

      notify({ tone: "success", title: "Thành công", body: `Đã thêm sản phẩm "${result.name}"` });
      setShowAddModal(false);
      resetProductForm();
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Add/Edit Manufacturer
  const handleAddManufacturer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfrName.trim()) return notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập tên nhà sản xuất" });

    setIsMfrSubmitting(true);
    try {
      const url = editingMfr ? `/api/manufacturers/${editingMfr.id}` : "/api/manufacturers";
      const method = editingMfr ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: mfrName,
          code: mfrCode,
          country: mfrCountry.trim() || "Việt Nam",
          address: mfrAddress,
          phone: mfrPhone,
          taxId: mfrTaxId,
        }),
      });

      const result = await res.json();
      if (editingMfr) {
        notify({ tone: "success", title: "Cập nhật thành công", body: `Đã sửa thông tin Nhà sản xuất "${result.name}"` });
      } else {
        notify({ tone: "success", title: "Tạo NSX thành công", body: `Đã thêm Nhà sản xuất "${result.name}" (Mã: ${result.code} • ${result.country || "Việt Nam"})` });
      }

      if (!editingMfr) setManufacturerId(result.id);
      setShowMfrModal(false);
      setEditingMfr(null);
      setMfrName("");
      setMfrCode("");
      setMfrCountry("Việt Nam");
      setMfrAddress("");
      setMfrPhone("");
      setMfrTaxId("");
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsMfrSubmitting(false);
    }
  };

  // Helper to re-roll random collection code
  const handleRerollCollectionCode = (preferredLetter?: string) => {
    const existingCodes = collections.map((c) => c.code);
    const newCode = generateCollectionCode(existingCodes, preferredLetter);
    setCustomCollectionCode(newCode);
    setCollectionCode(newCode);
  };

  // Create new collection
  const handleCreateCollection = async () => {
    const trimmed = collectionName.trim();
    if (!trimmed) {
      notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập tên bộ sưu tập / mùa vụ" });
      return;
    }
    setIsCollectionSubmitting(true);
    try {
      const res = await fetch("/api/product-collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          code: customCollectionCode || undefined,
        }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Tạo bộ sưu tập thất bại");

      notify({
        tone: "success",
        title: "Tạo BST thành công",
        body: `Đã tạo "${resJson.collection.name}" (${resJson.collection.code})`,
      });
      setCollectionId(resJson.collection.id);
      setCollectionName(resJson.collection.name);
      setCollectionCode(resJson.collection.code);
      setCollectionMode("SELECT");
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsCollectionSubmitting(false);
    }
  };

  // Update existing collection
  const handleUpdateCollection = async () => {
    if (!editingCollectionItem) return;
    const trimmed = editCollectionName.trim();
    if (!trimmed) {
      notify({ tone: "error", title: "Thiếu dữ liệu", body: "Vui lòng nhập tên bộ sưu tập" });
      return;
    }
    setIsCollectionSubmitting(true);
    try {
      const res = await fetch(`/api/product-collections/${editingCollectionItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          code: editCollectionCode.trim() || undefined,
        }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Cập nhật bộ sưu tập thất bại");

      notify({
        tone: "success",
        title: "Cập nhật thành công",
        body: `Đã cập nhật "${resJson.collection.name}" (${resJson.collection.code})`,
      });
      if (collectionId === editingCollectionItem.id) {
        setCollectionName(resJson.collection.name);
        setCollectionCode(resJson.collection.code);
      }
      setEditingCollectionItem(null);
      setCollectionMode("SELECT");
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsCollectionSubmitting(false);
    }
  };

  // Delete collection
  const handleDeleteCollection = async (col: ProductCollection) => {
    const ok = await confirm({
      title: `Xác nhận xóa bộ sưu tập?`,
      description: `Bạn có chắc muốn xóa bộ sưu tập "${col.name}" (${col.code})? Các sản phẩm thuộc BST này sẽ được gỡ liên kết nhưng không bị xóa.`,
      confirmLabel: "Xóa BST",
      cancelLabel: "Hủy",
      tone: "destructive",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/product-collections/${col.id}`, {
        method: "DELETE",
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || "Xóa bộ sưu tập thất bại");

      notify({ tone: "success", title: "Đã xóa", body: `Đã xóa bộ sưu tập "${col.name}"` });
      if (collectionId === col.id) {
        setCollectionId("");
        setCollectionName("");
        setCollectionCode("");
      }
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    }
  };

  // Dynamic Categories, Materials & Brands lists loaded clean without hardcoded demo presets
  const [categoriesList, setCategoriesList] = useState<{ name: string; letter: string }[]>([]);
  const [materialsList, setMaterialsList] = useState<{ name: string; letter: string }[]>([]);
  const [brandsList, setBrandsList] = useState<string[]>([]);

  const [colorChipsList, setColorChipsList] = useState<string[]>([]);
  const [sizeChipsList, setSizeChipsList] = useState<string[]>([]);

  // Sync Categories and Materials from Database when loaded
  useEffect(() => {
    if (categories && categories.length > 0) {
      const cats = categories.map((c) => ({ name: c.name, letter: c.codeLetter }));
      setCategoriesList((prev) => {
        const merged = [...prev];
        for (const c of cats) {
          if (!merged.some((m) => m.name === c.name)) merged.push(c);
        }
        return merged;
      });

      const mats: { name: string; letter: string }[] = [];
      for (const c of categories) {
        for (const s of c.subcategories || []) {
          if (!mats.some((m) => m.name === s.name)) {
            mats.push({ name: s.name, letter: s.codeLetter });
          }
        }
      }
      setMaterialsList((prev) => {
        const merged = [...prev];
        for (const m of mats) {
          if (!merged.some((x) => x.name === m.name)) merged.push(m);
        }
        return merged;
      });
    }
  }, [categories]);

  // Sync Brands from existing products when loaded
  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) {
      const brands = Array.from(new Set(initialProducts.map((p) => p.brandName).filter(Boolean))) as string[];
      if (brands.length > 0) {
        setBrandsList((prev) => Array.from(new Set([...prev, ...brands])));
      }
    }
  }, [initialProducts]);

  // States for Add/Edit Mode in Modal
  const [catMode, setCatMode] = useState<"SELECT" | "ADD" | "EDIT">("SELECT");
  const [matMode, setMatMode] = useState<"SELECT" | "ADD" | "EDIT">("SELECT");
  const [brandMode, setBrandMode] = useState<"SELECT" | "ADD" | "EDIT">("SELECT");

  const [customCatLetter, setCustomCatLetter] = useState(() => getRandomCapitalLetter());
  const [customMatLetter, setCustomMatLetter] = useState(() => getRandomCapitalLetter());

  // Edit buffer states
  const [editCatName, setEditCatName] = useState("");
  const [editCatLetter, setEditCatLetter] = useState("");
  const [editMatName, setEditMatName] = useState("");
  const [editMatLetter, setEditMatLetter] = useState("");
  const [modalBrandEditName, setModalBrandEditName] = useState("");

  // States for Color & Size Badge Chips (Retained for backward-compat)
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [customColorInput, setCustomColorInput] = useState("");
  const [customSizeInput, setCustomSizeInput] = useState("");

  // Dynamic Classification Groups (Max 3 groups, unlimited options per group)
  // Starts completely empty without sample presets
  const [classificationGroups, setClassificationGroups] = useState<Array<{
    id: string;
    name: string;
    options: string[];
    suggestedChips: string[];
    inputVal: string;
  }>>([]);

  const handleAddClassificationGroup = () => {
    if (classificationGroups.length >= 3) {
      notify({ tone: "warning", title: "Đã đạt giới hạn", body: "Tối đa chỉ có thể thêm 3 nhóm phân loại" });
      return;
    }
    const newGroup = {
      id: `group-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: "",
      options: [],
      suggestedChips: [],
      inputVal: "",
    };
    setClassificationGroups((prev) => [...prev, newGroup]);
  };

  const handleRemoveClassificationGroup = async (groupId: string) => {
    const target = classificationGroups.find((g) => g.id === groupId);
    const ok = await confirm({
      title: "Xác nhận xóa nhóm phân loại",
      description: `Bạn có chắc muốn xóa nhóm phân loại "${target?.name || "này"}"?`,
      confirmLabel: "Xóa nhóm",
      cancelLabel: "Hủy",
      tone: "destructive",
    });
    if (ok) {
      setClassificationGroups((prev) => prev.filter((g) => g.id !== groupId));
    }
  };

  const handleUpdateGroupName = (groupId: string, newName: string) => {
    setClassificationGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, name: newName } : g))
    );
  };

  const handleUpdateGroupInputVal = (groupId: string, val: string) => {
    setClassificationGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, inputVal: val } : g))
    );
  };

  const handleAddChipToGroup = (groupId: string) => {
    setClassificationGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const val = g.inputVal.trim();
        if (!val) return g;
        const nextOpts = g.options.includes(val) ? g.options : [...g.options, val];
        return {
          ...g,
          options: nextOpts,
          suggestedChips: nextOpts,
          inputVal: "",
        };
      })
    );
  };

  const handleToggleOption = (groupId: string, chipVal: string) => {
    setClassificationGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const isSelected = g.options.includes(chipVal);
        const nextOptions = isSelected
          ? g.options.filter((o) => o !== chipVal)
          : [...g.options, chipVal];
        return { ...g, options: nextOptions };
      })
    );
  };

  const handleEditChip = (groupId: string, oldVal: string) => {
    const newVal = prompt("Chỉnh sửa tên phân loại:", oldVal);
    if (newVal && newVal.trim() && newVal.trim() !== oldVal) {
      const trimmed = newVal.trim();
      setClassificationGroups((prev) =>
        prev.map((g) => {
          if (g.id !== groupId) return g;
          return {
            ...g,
            suggestedChips: g.suggestedChips.map((c) => (c === oldVal ? trimmed : c)),
            options: g.options.map((o) => (o === oldVal ? trimmed : o)),
          };
        })
      );
    }
  };

  const handleDeleteChip = (groupId: string, valToDelete: string) => {
    setClassificationGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        return {
          ...g,
          suggestedChips: g.suggestedChips.filter((c) => c !== valToDelete),
          options: g.options.filter((o) => o !== valToDelete),
        };
      })
    );
  };

  const addCustomColor = () => {
    if (!customColorInput.trim()) return;
    const val = customColorInput.trim();
    if (!colorChipsList.includes(val)) {
      setColorChipsList([...colorChipsList, val]);
    }
    if (!selectedColors.includes(val)) {
      const next = [...selectedColors, val];
      setSelectedColors(next);
      setColorName(next.join(", "));
    }
    setCustomColorInput("");
  };

  const handleEditColorChip = (oldVal: string) => {
    const newVal = prompt("Chỉnh sửa tên màu sắc:", oldVal);
    if (newVal && newVal.trim() && newVal.trim() !== oldVal) {
      const trimmed = newVal.trim();
      setColorChipsList(colorChipsList.map((c) => (c === oldVal ? trimmed : c)));
      const nextSel = selectedColors.map((c) => (c === oldVal ? trimmed : c));
      setSelectedColors(nextSel);
      setColorName(nextSel.join(", "));
    }
  };

  const handleDeleteColorChip = async (valToDelete: string) => {
    const ok = await confirm({
      title: "Xác nhận xóa màu sắc",
      description: `Bạn có chắc muốn xóa màu "${valToDelete}" khỏi danh sách lựa chọn? (Không ảnh hưởng đến các SKU đã được tạo sẵn)`,
      confirmLabel: "Xóa",
      cancelLabel: "Huỷ",
      tone: "destructive",
    });
    if (ok) {
      setColorChipsList((prev) => prev.filter((c) => c !== valToDelete));
      setSelectedColors((prev) => {
        const nextSel = prev.filter((c) => c !== valToDelete);
        setColorName(nextSel.join(", "));
        return nextSel;
      });
    }
  };

  const addCustomSize = () => {
    if (!customSizeInput.trim()) return;
    const val = customSizeInput.trim().toUpperCase();
    if (!sizeChipsList.includes(val)) {
      setSizeChipsList([...sizeChipsList, val]);
    }
    if (!selectedSizes.includes(val)) {
      const next = [...selectedSizes, val];
      setSelectedSizes(next);
      setSizeName(next.join(", "));
    }
    setCustomSizeInput("");
  };

  const handleEditSizeChip = (oldVal: string) => {
    const newVal = prompt("Chỉnh sửa kích thước / size:", oldVal);
    if (newVal && newVal.trim() && newVal.trim().toUpperCase() !== oldVal) {
      const trimmed = newVal.trim().toUpperCase();
      setSizeChipsList(sizeChipsList.map((s) => (s === oldVal ? trimmed : s)));
      const nextSel = selectedSizes.map((s) => (s === oldVal ? trimmed : s));
      setSelectedSizes(nextSel);
      setSizeName(nextSel.join(", "));
    }
  };

  const handleDeleteSizeChip = async (valToDelete: string) => {
    const ok = await confirm({
      title: "Xác nhận xóa kích thước",
      description: `Bạn có chắc muốn xóa size "${valToDelete}" khỏi danh sách lựa chọn? (Không ảnh hưởng đến các SKU đã được tạo sẵn)`,
      confirmLabel: "Xóa",
      cancelLabel: "Huỷ",
      tone: "destructive",
    });
    if (ok) {
      setSizeChipsList((prev) => prev.filter((s) => s !== valToDelete));
      setSelectedSizes((prev) => {
        const nextSel = prev.filter((s) => s !== valToDelete);
        setSizeName(nextSel.join(", "));
        return nextSel;
      });
    }
  };

  const resetProductForm = () => {
    setName("");
    setBrandName("");
    setCollectionId("");
    setCollectionName("");
    setCollectionCode("");
    setCollectionMode("SELECT");
    setOpenCollectionDropdown(false);
    setCustomCollectionCode("");
    setEditingCollectionItem(null);
    setEditCollectionName("");
    setEditCollectionCode("");
    setCategoryName("");
    setSubcategoryName("");
    setCustomCatLetter(getRandomCapitalLetter());
    setCustomMatLetter(getRandomCapitalLetter());
    setManufacturerId("");
    setSelectedColors([]);
    setSelectedSizes([]);
    setColorName("");
    setSizeName("");
    setClassificationGroups([]);
    setUnit("Cái");
    setCostPrice("");
    setSellingPrice("");
    setAddPricingMode("MANUAL");
    setAddCostType("PURCHASED");
    setAddCostBreakdown(undefined);
    setAddTargetMargin(0.3);
    setAddTargetMarginStr("30");
    setAddPricingStrategy("MARGIN");
    setAddChannelPrices(undefined);
    setAddVariantPrices({});
    setImageUrl("");
    setDescription("");
    setCatMode("SELECT");
    setMatMode("SELECT");
    setBrandMode("SELECT");
    rollPreviewSkuPool();
  };

  // Live 6-Char Adidas-Style SKU & Fixed Retail EAN-8 Barcode Preview (No Suffix, Decoupled from Category/Material/NSX)
  const previewData = useMemo(() => {
    const catObj = categoriesList.find((c) => c.name === categoryName);
    const catLet = catMode === "ADD" 
      ? (customCatLetter || "A").slice(0, 1).toUpperCase() 
      : catMode === "EDIT" 
      ? (editCatLetter || "A").slice(0, 1).toUpperCase() 
      : (catObj ? catObj.letter : (stringToUniqueLetter(categoryName) || (customCatLetter || "A")));

    const matObj = materialsList.find((m) => m.name === subcategoryName);
    const subcatLet = matMode === "ADD" 
      ? (customMatLetter || "A").slice(0, 1).toUpperCase() 
      : matMode === "EDIT" 
      ? (editMatLetter || "A").slice(0, 1).toUpperCase() 
      : (matObj ? matObj.letter : (stringToUniqueLetter(subcategoryName) || (customMatLetter || "A")));

    const activeGroups = classificationGroups
      .filter((g) => g.name.trim() && g.options.length > 0)
      .slice(0, 3);

    type ComboDraft = {
      skuGroupKey: string;
      combinationName: string;
      tierCodes: string[];
    };

    const drafts: ComboDraft[] = [];

    if (activeGroups.length === 0) {
      drafts.push({
        skuGroupKey: "__SHARED_SINGLE__",
        combinationName: name.trim() || "Sản phẩm đơn (Không biến thể)",
        tierCodes: [],
      });
    } else if (activeGroups.length === 1) {
      const g1 = activeGroups[0];
      const isSubOnly = isSubVariantGroupName(g1.name);
      g1.options.forEach((opt1, idx1) => {
        const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
        drafts.push({
          skuGroupKey: isSubOnly ? "__SHARED_SINGLE__" : opt1,
          combinationName: opt1,
          tierCodes: [c1],
        });
      });
    } else if (activeGroups.length === 2) {
      const [g1, g2] = activeGroups;
      g1.options.forEach((opt1, idx1) => {
        const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
        g2.options.forEach((opt2, idx2) => {
          const c2 = getClassificationOptionCode(g2.name, opt2, idx2);
          drafts.push({
            skuGroupKey: opt1,
            combinationName: `${opt1} • ${opt2}`,
            tierCodes: [c1, c2],
          });
        });
      });
    } else if (activeGroups.length === 3) {
      const [g1, g2, g3] = activeGroups;
      g1.options.forEach((opt1, idx1) => {
        const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
        g2.options.forEach((opt2, idx2) => {
          const c2 = getClassificationOptionCode(g2.name, opt2, idx2);
          g3.options.forEach((opt3, idx3) => {
            const c3 = getClassificationOptionCode(g3.name, opt3, idx3);
            drafts.push({
              skuGroupKey: opt1,
              combinationName: `${opt1} • ${opt2} • ${opt3}`,
              tierCodes: [c1, c2, c3],
            });
          });
        });
      });
    }

    const usedSkus = new Set(products.map((p) => p.sku.trim().toUpperCase()).filter(Boolean));
    const usedBarcodes = new Set(products.map((p) => p.barcode.trim()).filter(Boolean));

    // Adidas Standard: 1 single 6-char SKU per Product/Style-Character cluster (skuGroupKey),
    // while each sub-variant (e.g., Unseal vs Newseal, S/M/L) gets its own unique fixed EAN-8 Barcode!
    const skuByGroupKey = new Map<string, string>();
    let skuPoolIdx = 0;

    const previewVariants = drafts.map((d, idx) => {
      let sku = skuByGroupKey.get(d.skuGroupKey);
      if (!sku) {
        let candidate = previewPool.skus[skuPoolIdx++];
        if (!candidate || usedSkus.has(candidate)) {
          candidate = generateAdidasSku(usedSkus);
        }
        usedSkus.add(candidate);
        skuByGroupKey.set(d.skuGroupKey, candidate);
        sku = candidate;
      }

      let barcode = previewPool.barcodes[idx];
      if (!barcode || usedBarcodes.has(barcode)) {
        barcode = generateFixedRetailBarcode(usedBarcodes);
      }
      usedBarcodes.add(barcode);

      return {
        combinationName: d.combinationName,
        sku,
        barcode,
        tierCodes: d.tierCodes,
      };
    });

    const firstVariant = previewVariants[0];
    const skuPreview = firstVariant ? firstVariant.sku : "KG2927";
    const skuRangeDisplay = formatClusterSkuDisplay(previewVariants, skuPreview);
    const barcodePreview = firstVariant ? firstVariant.barcode : generateFixedRetailBarcode(usedBarcodes);
    const skuLength = skuPreview.length;
    const variantCount = previewVariants.length;

    return {
      skuPreview,
      skuRangeDisplay,
      barcodePreview,
      skuLength,
      variantCount,
      catLet,
      subcatLet,
      itemCode: skuPreview,
      previewVariants,
      activeGroupCount: activeGroups.length,
    };
  }, [categoryName, subcategoryName, customCatLetter, customMatLetter, editCatLetter, editMatLetter, catMode, matMode, classificationGroups, categoriesList, materialsList, products, name, previewPool]);

  // Grouped Products calculation for Tab Sản phẩm (Tách cụm theo Nhóm phân loại 1 / Màu, trùng 6 ký tự đầu SKU)
  type GroupItemType = {
    key: string;
    name: string;
    category: Product["category"];
    subcategory: Product["subcategory"];
    manufacturer?: Product["manufacturer"];
    collectionId?: string | null;
    collectionName?: string | null;
    collectionCode?: string | null;
    itemCode: string;
    colorName?: string | null;
    colorCode?: string | null;
    tier1Label: string;
    tier1ShortLabel: string;
    tier2Label: string;
    baseSku: string;
    imageUrl?: string | null;
    variants: Product[];
    colors: string[];
    sizes: string[];
    minCost: number;
    maxCost: number;
    minPrice: number;
    maxPrice: number;
  };

  const [editingGroup, setEditingGroup] = useState<GroupItemType | null>(null);
  const [editingVariant, setEditingVariant] = useState<Product | null>(null);
  const [editName, setEditName] = useState("");
  const [editBrandName, setEditBrandName] = useState("");
  const [editCollectionId, setEditCollectionId] = useState("");
  const [editColorsInput, setEditColorsInput] = useState("");
  const [editSizesInput, setEditSizesInput] = useState("");
  const [editManufacturerId, setEditManufacturerId] = useState("");
  const [editColorName, setEditColorName] = useState("");
  const [editSizeName, setEditSizeName] = useState("");
  const [editUnit, setEditUnit] = useState("Cái");
  const [editCostPrice, setEditCostPrice] = useState("");
  const [editSellingPrice, setEditSellingPrice] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  const editEstimatedPricing = useMemo(
    () => computeEstimatedChannelPricing(parseFloat(editCostPrice) || 0, editTargetMargin),
    [computeEstimatedChannelPricing, editCostPrice, editTargetMargin]
  );

  const openGroupEdit = (g: GroupItemType) => {
    setEditingGroup(g);
    setEditName(g.name);
    setEditBrandName(g.variants[0]?.brandName || "");
    setEditCollectionId(g.collectionId || g.variants[0]?.collectionId || "");
    const colorsList = g.colorName ? [g.colorName] : Array.from(new Set(g.variants.map((v) => v.colorName).filter(Boolean)));
    const sizesList = Array.from(new Set(g.variants.map((v) => v.sizeName).filter(Boolean)));
    setEditColorsInput(colorsList.join(", "));
    setEditSizesInput(sizesList.join(", "));
    setEditManufacturerId(g.manufacturer?.id || "");
    setEditUnit(g.variants[0]?.unit || "Cái");
    setEditCostPrice(String(g.variants[0]?.costPrice || 0));
    setEditSellingPrice(String(g.variants[0]?.sellingPrice || 0));
    setEditCostType((g.variants[0] as any)?.costType || "PURCHASED");
    setEditCostBreakdown((g.variants[0] as any)?.costBreakdown || undefined);
    const groupMargin = (g.variants[0] as any)?.targetMargin ?? 0.3;
    setEditTargetMargin(groupMargin);
    setEditTargetMarginStr(String(Math.round(groupMargin * 100)));
    setEditPricingStrategy((g.variants[0] as any)?.pricingStrategy || "MARGIN");
    setEditChannelPrices((g.variants[0] as any)?.channelPrices || undefined);
    const vpInit: Record<string, { costPrice: string; sellingPrice: string }> = {};
    for (const v of g.variants) {
      vpInit[v.id] = {
        costPrice: String(v.costPrice || 0),
        sellingPrice: String(v.sellingPrice || 0),
      };
    }
    setEditVariantPrices(vpInit);
    setEditImageUrl(g.imageUrl || "");
    setEditDescription(g.variants[0]?.description || "");
  };

  const openVariantEdit = (v: Product) => {
    setEditingVariant(v);
    setEditName(v.name);
    setEditBrandName(v.brandName || "");
    setEditCollectionId(v.collectionId || "");
    setEditColorName(v.colorName || "");
    setEditSizeName(v.sizeName || "");
    setEditUnit(v.unit || "Cái");
    setEditCostPrice(String(v.costPrice));
    setEditSellingPrice(String(v.sellingPrice));
    setEditCostType(v.costType || "PURCHASED");
    setEditCostBreakdown(v.costBreakdown || undefined);
    const variantMargin = v.targetMargin ?? 0.3;
    setEditTargetMargin(variantMargin);
    setEditTargetMarginStr(String(Math.round(variantMargin * 100)));
    setEditPricingStrategy(v.pricingStrategy || "MARGIN");
    setEditChannelPrices(v.channelPrices || undefined);
    setEditImageUrl(v.imageUrl || "");
    setEditDescription(v.description || "");
  };

  const handleSaveGroupEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;

    setIsEditSubmitting(true);
    try {
      const nextCost = parseFloat(editCostPrice) || 0;
      const computedPricing = computeEstimatedChannelPricing(nextCost, editTargetMargin);
      const nextSuggested =
        nextCost > 0
          ? computedPricing.suggestedPosPrice
          : editingGroup.variants.find((v) => (v.suggestedPrice || 0) > 0)?.suggestedPrice || 0;
      const cleanedBreakdown =
        editCostBreakdown && typeof editCostBreakdown === "object"
          ? { ...(editCostBreakdown as any), hasCostVarianceAlert: false }
          : undefined;

      // Build per-variant pricing payload so each variant keeps or updates its individual cost & selling price
      const variantPricingPayload = editingGroup.variants.map((v) => {
        const vp = editVariantPrices[v.id];
        const vCost = vp !== undefined ? parseFloat(vp.costPrice) || 0 : nextCost;
        const vSelling = vp !== undefined ? parseFloat(vp.sellingPrice) || 0 : parseFloat(editSellingPrice) || 0;
        const vEst = computeEstimatedChannelPricing(vCost, editTargetMargin);
        const vSuggested = vCost > 0 ? vEst.suggestedPosPrice : v.suggestedPrice || 0;
        const vBd =
          v.costBreakdown && typeof v.costBreakdown === "object"
            ? { ...(v.costBreakdown as any), hasCostVarianceAlert: false }
            : cleanedBreakdown;
        return {
          id: v.id,
          costPrice: vCost,
          sellingPrice: vSelling,
          suggestedPrice: vSuggested,
          channelPrices: vEst.channelPrices || v.channelPrices,
          costBreakdown: vBd,
        };
      });

      const res = await fetch("/api/products/batch-update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: editingGroup.category.id,
          subcategoryId: editingGroup.subcategory.id,
          itemCode: editingGroup.itemCode,
          colorCode: editingGroup.colorCode || undefined,
          name: editName,
          brandName: editBrandName,
          collectionId: editCollectionId || null,
          unit: editUnit,
          costPrice: nextCost,
          sellingPrice: parseFloat(editSellingPrice) || 0,
          costType: editCostType,
          costBreakdown: cleanedBreakdown,
          targetMargin: editTargetMargin,
          pricingStrategy: editPricingStrategy,
          suggestedPrice: nextSuggested,
          channelPrices: computedPricing.channelPrices || editChannelPrices,
          variantPricing: variantPricingPayload,
          imageUrl: editImageUrl,
          description: editDescription,
          colorsInput: editColorsInput,
          sizesInput: editSizesInput,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Cập nhật thất bại");

      notify({ tone: "success", title: "Thành công", body: `Đã cập nhật cụm sản phẩm "${editName}" (Mã gốc: ${editingGroup.baseSku})` });
      setEditingGroup(null);
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const handleSaveVariantEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVariant) return;

    setIsEditSubmitting(true);
    try {
      const nextCost = parseFloat(editCostPrice) || 0;
      const computedPricing = computeEstimatedChannelPricing(nextCost, editTargetMargin);
      const nextSuggested =
        nextCost > 0 ? computedPricing.suggestedPosPrice : editingVariant.suggestedPrice || 0;
      const cleanedBreakdown =
        editCostBreakdown && typeof editCostBreakdown === "object"
          ? { ...(editCostBreakdown as any), hasCostVarianceAlert: false }
          : undefined;

      const res = await fetch(`/api/products/${editingVariant.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          brandName: editBrandName,
          collectionId: editCollectionId || null,
          colorName: editColorName,
          sizeName: editSizeName,
          unit: editUnit,
          costPrice: nextCost,
          sellingPrice: parseFloat(editSellingPrice) || 0,
          costType: editCostType,
          costBreakdown: cleanedBreakdown,
          targetMargin: editTargetMargin,
          pricingStrategy: editPricingStrategy,
          suggestedPrice: nextSuggested,
          channelPrices: computedPricing.channelPrices || editChannelPrices,
          imageUrl: editImageUrl,
          description: editDescription,
        }),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Cập nhật thất bại");

      notify({ tone: "success", title: "Thành công", body: `Đã cập nhật biến thể SKU "${result.sku}"` });
      setEditingVariant(null);
      mutate();
    } catch (err: any) {
      notify({ tone: "error", title: "Lỗi", body: err.message });
    } finally {
      setIsEditSubmitting(false);
    }
  };

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCatId !== "ALL" && p.category.id !== selectedCatId) return false;
      if (selectedCollectionId !== "ALL" && p.collectionId !== selectedCollectionId) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = p.sku.toLowerCase().includes(q);
        const matchBarcode = p.barcode.toLowerCase().includes(q);
        const matchColName = p.collectionName ? p.collectionName.toLowerCase().includes(q) : false;
        const matchColCode = p.collectionCode ? p.collectionCode.toLowerCase().includes(q) : false;
        if (!matchName && !matchSku && !matchBarcode && !matchColName && !matchColCode) return false;
      }
      return true;
    });
  }, [products, selectedCatId, selectedCollectionId, search]);

  type ImageGroupTarget = {
    key: string;
    name: string;
    category: { id: string };
    subcategory: { id: string };
    itemCode: string;
    colorCode?: string | null;
    colorName?: string | null;
    tier1ShortLabel: string;
  };

  const [groupImages, setGroupImages] = useState<Record<string, string | null>>({});
  const [uploadingGroupKey, setUploadingGroupKey] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [imageEditorState, setImageEditorState] = useState<{
    group: ImageGroupTarget;
    imageUrl: string;
    mode: ImageEditorMode;
  } | null>(null);

  const handleUploadGroupImage = async (
    g: ImageGroupTarget,
    file: File
  ) => {
    if (!canEdit) return;

    // 1. Immediate optimistic preview in UI
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        const previewDataUrl = ev.target.result as string;
        setGroupImages((prev) => ({ ...prev, [g.key]: previewDataUrl }));
        setBrokenImages((prev) => ({ ...prev, [previewDataUrl]: false }));
      }
    };
    reader.readAsDataURL(file);

    setUploadingGroupKey(g.key);
    try {
      // 2. Upload to /api/upload/s3 (High-res WebP optimization preserving full aspect ratio for zoom/crop)
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", "product");

      const uploadRes = await fetch("/api/upload/s3", {
        method: "POST",
        body: formData,
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.url) {
        throw new Error(uploadData.error || "Lỗi tải ảnh lên máy chủ");
      }

      const uploadedUrl = uploadData.url as string;

      // 3. Persist imageUrl to Database for all variants in this product group
      const saveRes = await fetch("/api/products/batch-update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: g.category.id,
          subcategoryId: g.subcategory.id,
          itemCode: g.itemCode,
          colorCode: g.colorCode || undefined,
          imageUrl: uploadedUrl,
        }),
      });

      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || "Không thể lưu ảnh sản phẩm vào cơ sở dữ liệu");
      }

      setGroupImages((prev) => ({ ...prev, [g.key]: uploadedUrl }));
      setBrokenImages((prev) => ({ ...prev, [uploadedUrl]: false }));
      await mutate();

      const groupTitle = g.colorName ? `${g.name} (${g.tier1ShortLabel}: ${g.colorName})` : g.name;
      notify({
        tone: "success",
        title: "Đã lưu ảnh sản phẩm",
        body: `Đã cập nhật ảnh minh họa cho "${groupTitle}"`,
      });
    } catch (err: any) {
      notify({
        tone: "error",
        title: "Lỗi lưu ảnh",
        body: err.message || "Không thể lưu ảnh sản phẩm",
      });
    } finally {
      setUploadingGroupKey(null);
    }
  };

  const handleDeleteGroupImage = async (g: ImageGroupTarget, previousImg: string | null) => {
    if (!canEdit) return;

    // 1. Optimistically clear image so user can immediately upload a new image
    setGroupImages((prev) => ({ ...prev, [g.key]: null }));
    setUploadingGroupKey(g.key);

    try {
      const saveRes = await fetch("/api/products/batch-update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: g.category.id,
          subcategoryId: g.subcategory.id,
          itemCode: g.itemCode,
          colorCode: g.colorCode || undefined,
          imageUrl: null,
        }),
      });

      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || "Không thể xóa ảnh sản phẩm");
      }

      await mutate();

      const groupTitle = g.colorName ? `${g.name} (${g.tier1ShortLabel}: ${g.colorName})` : g.name;
      notify({
        tone: "success",
        title: "Đã xóa ảnh sản phẩm",
        body: `Đã gỡ ảnh của "${groupTitle}". Bấm vào ô ảnh để tải ảnh mới.`,
      });
    } catch (err: any) {
      // Revert optimistic removal on failure
      setGroupImages((prev) => ({ ...prev, [g.key]: previousImg }));
      notify({
        tone: "error",
        title: "Lỗi xóa ảnh",
        body: err.message || "Không thể xóa ảnh sản phẩm",
      });
    } finally {
      setUploadingGroupKey(null);
    }
  };

  const groupedProducts = useMemo(() => {
    const groupsMap = new Map<string, GroupItemType>();
    for (const p of filteredProducts) {
      // Group by 6-character prefix: [Cat(1)][Subcat(1)][ItemCode(2)][ColorCode(2)]
      const skuClean = (p.sku || "").trim().toUpperCase();
      const sku6Prefix = skuClean.length >= 6
        ? skuClean.slice(0, 6)
        : `${p.category.codeLetter}${p.subcategory.codeLetter}${(p.itemCode || "01").padStart(2, "0")}${(p.colorCode || "00").padStart(2, "0")}`;

      const key = `${p.category.id}_${p.subcategory.id}_${p.itemCode || "01"}_${p.colorCode || p.colorName || "default"}`;
      let group = groupsMap.get(key);

      if (!group) {
        const { tier1Label, tier1ShortLabel, tier2Label } = getProductTierLabels(p);
        group = {
          key,
          name: p.name,
          category: p.category,
          subcategory: p.subcategory,
          manufacturer: p.manufacturer,
          collectionId: p.collectionId,
          collectionName: p.collectionName,
          collectionCode: p.collectionCode,
          itemCode: p.itemCode || "01",
          colorName: p.colorName || null,
          colorCode: p.colorCode || null,
          tier1Label,
          tier1ShortLabel,
          tier2Label,
          baseSku: sku6Prefix,
          imageUrl: p.imageUrl,
          variants: [],
          colors: [],
          sizes: [],
          minCost: p.costPrice || 0,
          maxCost: p.costPrice || 0,
          minPrice: p.sellingPrice,
          maxPrice: p.sellingPrice,
        };
        groupsMap.set(key, group);
      } else if (group.tier1Label === "Màu sắc" && p.classificationAttributes && p.classificationAttributes.length > 0) {
        const { tier1Label, tier1ShortLabel, tier2Label } = getProductTierLabels(p);
        group.tier1Label = tier1Label;
        group.tier1ShortLabel = tier1ShortLabel;
        group.tier2Label = tier2Label;
      }

      group.variants.push(p);
      if (p.imageUrl && !group.imageUrl) group.imageUrl = p.imageUrl;
      if (p.colorName && !group.colors.includes(p.colorName)) group.colors.push(p.colorName);
      if (p.sizeName && !group.sizes.includes(p.sizeName)) group.sizes.push(p.sizeName);
      const pCost = p.costPrice || 0;
      if (pCost < group.minCost) group.minCost = pCost;
      if (pCost > group.maxCost) group.maxCost = pCost;
      if (p.sellingPrice < group.minPrice) group.minPrice = p.sellingPrice;
      if (p.sellingPrice > group.maxPrice) group.maxPrice = p.sellingPrice;
    }
    for (const g of groupsMap.values()) {
      g.baseSku = formatClusterSkuDisplay(g.variants, g.baseSku);
    }
    return Array.from(groupsMap.values());
  }, [filteredProducts, getProductTierLabels]);

  // One-click Bulk Migration detector: counts legacy SKUs, split-SKU clusters, or invalid/duplicate barcodes
  const [isMigratingSkus, setIsMigratingSkus] = useState(false);

  const legacyMigrationStats = useMemo(() => {
    const clusterMap = new Map<string, Product[]>();
    const seenBarcodes = new Set<string>();
    let invalidBarcodeCount = 0;

    for (const p of initialProducts) {
      const key = `${p.category.id}_${p.subcategory.id}_${p.itemCode || "01"}_${p.colorCode || p.colorName || "default"}`;
      const list = clusterMap.get(key) || [];
      list.push(p);
      clusterMap.set(key, list);

      const bc = (p.barcode || "").trim();
      if (!isValidRetailBarcode(bc) || seenBarcodes.has(bc)) {
        invalidBarcodeCount += 1;
      } else {
        seenBarcodes.add(bc);
      }
    }

    let clusterCount = 0;
    let variantCount = 0;
    for (const variants of clusterMap.values()) {
      const distinctSkus = new Set(variants.map((v) => (v.sku || "").trim().toUpperCase()).filter(Boolean));
      const allAdidas = distinctSkus.size > 0 && Array.from(distinctSkus).every((s) => isAdidasStyleSku(s));
      const needsClusterFix = !allAdidas || distinctSkus.size > 1;
      if (needsClusterFix) {
        clusterCount += 1;
        variantCount += variants.length;
      }
    }

    return {
      clusterCount,
      variantCount,
      invalidBarcodeCount,
      needsMigration: clusterCount > 0 || invalidBarcodeCount > 0,
    };
  }, [initialProducts]);

  const handleMigrateLegacySkus = async () => {
    if (!canEdit || isMigratingSkus) return;

    const isOk = await confirm({
      title: "Chuẩn hóa đồng loạt mã SKU 6 ký tự & Barcode cố định?",
      description: `Hệ thống sẽ tự động chuẩn hóa ${legacyMigrationStats.clusterCount} dòng sản phẩm (${legacyMigrationStats.variantCount} biến thể) sang chuẩn quốc tế (Adidas): mỗi dòng sản phẩm / nhân vật dùng chung ĐÚNG 1 mã SKU 6 ký tự (VD: CX1185), các biến thể phụ (Newseal/Unseal, Size...) phân biệt bằng Barcode bán lẻ EAN-8 cố định riêng. Các Barcode hợp lệ được giữ nguyên và toàn bộ phiếu nhập hàng (PO) liên quan sẽ tự động đồng bộ mã SKU mới mà không ảnh hưởng tồn kho.`,
      confirmLabel: "Chuẩn hóa ngay",
      cancelLabel: "Để sau",
    });

    if (!isOk) return;

    setIsMigratingSkus(true);
    try {
      const res = await fetch("/api/products/migrate-sku-barcode", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Không thể chuẩn hóa mã SKU & Barcode");
      }
      await Promise.all([mutate(), mutatePos()]);
      notify({
        tone: "success",
        title: "Chuẩn hóa SKU & Barcode thành công",
        body: json.message || `Đã chuẩn hóa ${json.updatedClusters || 0} dòng sản phẩm (${json.updatedVariants || 0} biến thể).`,
      });
    } catch (err: any) {
      notify({
        tone: "error",
        title: "Lỗi chuẩn hóa SKU",
        body: err.message || "Có lỗi xảy ra khi chuẩn hóa mã SKU & Barcode.",
      });
    } finally {
      setIsMigratingSkus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* TOP SUB-TAB NAVIGATION (NHẬP HÀNG | SẢN PHẨM | TỒN KHO | KHUYẾN MÃI)     */}
      {/* ========================================================================= */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#1E1E22] rounded-2xl border border-slate-200/80 dark:border-neutral-800 w-fit flex-wrap">
        <button
          type="button"
          onClick={() => handleSubTabChange("import")}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
            activeSubTab === "import"
              ? "bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <Truck className="w-4 h-4 text-blue-500" />
          Nhập hàng
        </button>

        <button
          type="button"
          onClick={() => handleSubTabChange("products")}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
            activeSubTab === "products"
              ? "bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <Layers className="w-4 h-4 text-indigo-500" />
          Sản phẩm
        </button>

        <button
          type="button"
          onClick={() => handleSubTabChange("inventory")}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
            activeSubTab === "inventory"
              ? "bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <Boxes className="w-4 h-4 text-emerald-500" />
          Tồn kho
        </button>

        <button
          type="button"
          onClick={() => handleSubTabChange("promotions")}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all",
            activeSubTab === "promotions"
              ? "bg-white dark:bg-neutral-800 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
          )}
        >
          <Tag className="w-4 h-4 text-orange-500" />
          Khuyến mãi
        </button>
      </div>
      {/* ========================================================================= */}
      {/* SUB-TAB 1: NHẬP HÀNG (QUẢN LÝ ĐẶT XƯỞNG, QC, IN TEM LÔ & CẢNH BÁO TRỄ HẠN)*/}
      {/* ========================================================================= */}
      {activeSubTab === "import" && (
        <div className="space-y-6">
          {/* OVERDUE ALERT BANNER */}
          {overdueOrders.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 flex items-center justify-between shadow-sm animate-pulse">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300 flex items-center justify-center font-bold">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-rose-800 dark:text-rose-200">Cảnh báo: Có {overdueOrders.length} đơn hàng NSX đã quá hạn giao!</h4>
                  <p className="text-xs text-rose-600 dark:text-rose-300 mt-0.5">
                    Các nhà sản xuất chưa hoàn thành hoặc chưa giao đủ hàng theo thời hạn cam kết. Vui lòng liên hệ hối NSX.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setPoStatusFilter("OVERDUE")}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shrink-0"
              >
                Xem danh sách quá hạn
              </Button>
            </div>
          )}

          {/* Stat Cards for Factory Orders & QC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider">Tổng đơn đặt NSX</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{factoryOrders.length}</p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-[#2A2A2A] text-slate-800 dark:text-white flex items-center justify-center font-bold">
                  <Truck className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Đang sản xuất</p>
                  <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                    {factoryOrders.filter((o) => o.status === "IN_PRODUCTION").length}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <Clock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">⚠️ Quá hạn hối NSX</p>
                  <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{overdueOrders.length}</p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Đã QC & Nhập kho</p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {factoryOrders.filter((o) => o.status === "COMPLETED" || o.status === "PARTIAL_RETURN").length}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filter & Action Toolbar */}
          <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
            <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={poSearch}
                  onChange={(e) => setPoSearch(e.target.value)}
                  placeholder="Tìm theo mã PO, Mã Lô Hàng, tên NSX, tên sản phẩm..."
                  className="pl-9 bg-slate-50/50 dark:bg-[#202024] border-slate-200 dark:border-neutral-700/80 dark:text-white dark:placeholder-neutral-400"
                />
              </div>

              <div className="flex items-center flex-wrap gap-2.5 w-full md:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowPrintHistoryModal(true)}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-[#222226] dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800 shrink-0 font-semibold shadow-sm relative"
                  title="Xem toàn bộ lịch sử bấm in tem (người in, thời gian, số lượng chi tiết từng SKU & cảnh báo in thừa)"
                >
                  <ShieldCheck className="h-4 w-4 mr-1.5 text-indigo-600 dark:text-indigo-400" />
                  Lịch sử in tem ({printLogsSummary?.totalPrintEvents ?? printLogs.length})
                  {(printLogsSummary?.excessivePrintEvents || 0) > 0 && (
                    <span className="ml-1.5 inline-flex items-center px-1.5 py-0.2 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                      ⚠️ {printLogsSummary?.excessivePrintEvents}
                    </span>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowMfrListModal(true)}
                  className="border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-[#222226] dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800 shrink-0 font-semibold shadow-sm"
                >
                  <Building2 className="h-4 w-4 mr-1.5 text-slate-800 dark:text-slate-200" /> Quản lý NSX ({manufacturers.length})
                </Button>

                <Select
                  value={poStatusFilter}
                  onChange={(e) => setPoStatusFilter(e.target.value)}
                  className="min-w-[195px]"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="IN_PRODUCTION">Đang sản xuất</option>
                  <option value="QC_INSPECTION">Đang QC kiểm hàng</option>
                  <option value="OVERDUE">⚠️ Quá hạn giao hàng</option>
                  <option value="PARTIAL_RETURN">Có hàng hư trả NSX</option>
                  <option value="COMPLETED">Đã nhập kho xong</option>
                </Select>

                {canEdit && (
                  <Button
                    onClick={() => setShowAddPoModal(true)}
                    className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 shrink-0 shadow-sm font-bold"
                  >
                    <Plus className="h-4 w-4 mr-2" /> Tạo đơn đặt NSX
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Table List of Factory Orders */}
          <Card className="border-none shadow-sm overflow-hidden bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
            <CardHeader className="bg-neutral-50/70 dark:bg-[#202024] border-b dark:border-neutral-800 pb-4">
              <CardTitle className="text-base font-bold text-neutral-900 dark:text-white flex items-center justify-between">
                <span>Danh sách Đơn đặt NSX & Lô hàng sản xuất ({filteredFactoryOrders.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto hover-scrollbars">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b dark:border-neutral-800 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-300 font-bold text-xs uppercase tracking-wider">
                      <th className="px-6 py-3.5">Mã Lô Hàng / PO</th>
                      <th className="px-6 py-3.5">Nhà sản xuất (NSX)</th>
                      <th className="px-6 py-3.5">Sản phẩm / SKU</th>
                      <th className="px-6 py-3.5 text-center">Số lượng đặt</th>
                      <th className="px-6 py-3.5 text-center">Kết quả QC Pass</th>
                      <th className="px-6 py-3.5 text-center">Trạng thái & Tem</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {filteredFactoryOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400 dark:text-neutral-400">
                          Không tìm thấy đơn đặt hàng NSX phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredFactoryOrders.map((o) => {
                        const isPoOverdue = o.status !== "COMPLETED" && o.status !== "PARTIAL_RETURN" && !!o.expectedDate && o.expectedDate < todayStr;
                        const passRate = o.orderQuantity > 0 && o.qcPassedQuantity !== undefined
                          ? (((o.qcPassedQuantity || 0) / o.orderQuantity) * 100).toFixed(1)
                          : "0.0";
                        const matchedMfr =
                          o.manufacturer ||
                          manufacturers.find((m) => (o.manufacturerId && m.id === o.manufacturerId) || m.name === o.manufacturerName) ||
                          null;
                        const originCountry = matchedMfr?.country || null;
                        const originIso = originCountry ? getCountryIsoCode(originCountry) : null;

                        return (
                          <tr
                            key={o.id}
                            onClick={() => openBatchDetailModal(o)}
                            className={`hover:bg-neutral-100/70 dark:hover:bg-white/5 transition-colors cursor-pointer select-none group ${isPoOverdue ? "bg-rose-50/30 dark:bg-rose-950/20" : ""}`}
                            title="Click để xem chi tiết lô hàng"
                          >
                            <td className="px-6 py-4">
                              <div className="font-mono font-bold text-indigo-600 dark:text-indigo-300 group-hover:text-indigo-800 dark:group-hover:text-indigo-200 text-sm flex items-center gap-1.5 flex-wrap">
                                <Tag className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                                <span>{o.batchCode || o.code}</span>
                                {originIso && (
                                  <span
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#26262B] border border-slate-200 dark:border-neutral-700 text-[10px] font-sans font-bold text-slate-600 dark:text-neutral-300"
                                    title={`Xuất xứ: ${originCountry}`}
                                  >
                                    <Globe className="h-2.5 w-2.5 text-slate-400" />
                                    {originIso}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 dark:text-neutral-400 mt-0.5">
                                {o.code}
                              </div>
                              <div className="text-xs text-slate-400 dark:text-neutral-400 mt-0.5 flex items-center gap-2">
                                <span>OD: {o.orderDate}</span>
                                {o.receivedDate && <span className="text-emerald-600 dark:text-emerald-400 font-semibold">• RC: {o.receivedDate}</span>}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <Factory className="h-4 w-4 text-indigo-500 dark:text-indigo-400 shrink-0" /> {o.manufacturerName}
                              </div>
                              {originCountry && (
                                <div className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1">
                                  <Globe className="h-3 w-3 text-slate-400" />
                                  <span>Xuất xứ: <strong className="text-slate-700 dark:text-neutral-200">{originCountry}</strong></span>
                                  {matchedMfr?.code && <span className="font-mono text-slate-400">({matchedMfr.code})</span>}
                                </div>
                              )}
                              <div className="text-xs text-slate-400 dark:text-neutral-400 mt-0.5 flex items-center gap-1">
                                Hẹn giao: <span className={isPoOverdue ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-600 dark:text-neutral-300"}>{o.expectedDate}</span>
                                {isPoOverdue && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold animate-pulse">
                                    ⚠️ Trễ hẹn
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              {o.items && o.items.length > 1 ? (
                                <span className="inline-flex items-center text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-3 py-1 rounded-full border border-purple-100 dark:border-purple-800/60 shadow-sm">
                                  📦 {o.items.length} mặt hàng / biến thể
                                </span>
                              ) : (
                                <div>
                                  <div className="font-bold text-slate-900 dark:text-white">{o.productName}</div>
                                  {(o.items?.[0]?.sku || o.sku) && (
                                    <div className="text-xs font-mono text-slate-500 dark:text-neutral-400 mt-0.5">
                                      SKU: {o.items?.[0]?.sku || o.sku}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-6 py-4 text-center">
                              <span className="font-mono font-bold text-slate-900 dark:text-white text-base">{o.orderQuantity.toLocaleString()}</span>
                              <span className="text-xs text-slate-500 dark:text-neutral-400 ml-1">cái</span>
                            </td>

                            <td className="px-6 py-4 text-center">
                              {o.status === "IN_PRODUCTION" || o.qcPassedQuantity === undefined ? (
                                <span className="text-xs text-slate-400 dark:text-neutral-400 italic">
                                  {o.status === "IN_PRODUCTION" ? "Đang cắt may..." : "Chờ QC kiểm hàng..."}
                                </span>
                              ) : (
                                <div>
                                  <div className="font-bold text-emerald-600 dark:text-emerald-400 text-sm font-mono">
                                    {(o.qcPassedQuantity || 0).toLocaleString()} / {o.orderQuantity.toLocaleString()}
                                  </div>
                                  <div className="text-xs font-semibold text-slate-500 dark:text-neutral-400">({passRate}% Đạt)</div>
                                  {(o.qcFailedQuantity || 0) > 0 && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openReturnDefectModal(o);
                                      }}
                                      className="text-[11px] text-rose-600 dark:text-rose-400 font-bold underline hover:text-rose-800 dark:hover:text-rose-300 mt-0.5 block mx-auto"
                                    >
                                      {o.qcFailedQuantity} cái lỗi (Trả NSX)
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-6 py-4 text-center space-y-1">
                              {o.status === "IN_PRODUCTION" && (
                                <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60 font-semibold">Đang sản xuất</Badge>
                              )}
                              {o.status === "QC_INSPECTION" && (
                                <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/60 font-semibold">Đang QC kiểm hàng</Badge>
                              )}
                              {o.status === "COMPLETED" && (
                                <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60 font-semibold">Đã nhập kho</Badge>
                              )}
                              {o.status === "PARTIAL_RETURN" && (
                                <Badge className="bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60 font-semibold">Có hàng lỗi trả NSX</Badge>
                              )}

                              <div className="pt-1 flex flex-col items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openBatchLabelModal(o);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 px-2.5 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800/60 transition-all"
                                  title="Xuất & In tem mã lô dán trực tiếp lên từng sản phẩm (tự động ghi nhận lịch sử in)"
                                >
                                  <Printer className="h-3 w-3" />
                                  <span>In tem lô dán SP</span>
                                </button>
                                {(() => {
                                  const poStats = printedByPo[o.id];
                                  if (!poStats || poStats.totalPrinted <= 0) return null;
                                  const isOver = poStats.totalPrinted > (o.orderQuantity || 0);
                                  return (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setShowPrintHistoryModal(true);
                                      }}
                                      className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border transition-colors ${
                                        isOver
                                          ? "bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                                          : "bg-slate-100 dark:bg-neutral-800 text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-neutral-700"
                                      }`}
                                      title={`Đã in tổng ${poStats.totalPrinted} tem qua ${poStats.printCount} lần (Gần nhất bởi ${poStats.lastPrintedBy}). Bấm xem lịch sử chi tiết.`}
                                    >
                                      {isOver ? "⚠️ " : "✓ "}Đã in: {poStats.totalPrinted}/{o.orderQuantity} ({poStats.printCount} lần)
                                    </button>
                                  );
                                })()}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: SẢN PHẨM (QUẢN LÝ DANH MỤC, SKU BIẾN THỂ & GIÁ BÁN)            */}
      {/* ========================================================================= */}
      {activeSubTab === "products" && (
        <div className="space-y-6">
          {/* Search & Filter Toolbar */}
          <Card className="border-none shadow-sm bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
            <CardContent className="p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên sản phẩm, mã SKU, BST (gõ / hoặc /A01)..."
                  className="pl-9 bg-slate-50/50 dark:bg-[#202024] border-slate-200 dark:border-neutral-700/80 dark:text-white dark:placeholder-neutral-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <Select
                  value={selectedCollectionId}
                  onChange={(e) => setSelectedCollectionId(e.target.value)}
                  className="min-w-[170px]"
                >
                  <option value="ALL">-- Tất cả bộ sưu tập --</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      [{col.code}] {col.name}
                    </option>
                  ))}
                </Select>

                <Select
                  value={selectedCatId}
                  onChange={(e) => setSelectedCatId(e.target.value)}
                  className="min-w-[180px]"
                >
                  <option value="ALL">Tất cả loại hàng</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.codeLetter})
                    </option>
                  ))}
                </Select>

                {canEdit && legacyMigrationStats.needsMigration && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isMigratingSkus}
                    onClick={handleMigrateLegacySkus}
                    className="border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:text-amber-300 shadow-sm shrink-0 font-bold"
                    title="Chuyển đồng loạt toàn bộ SKU cũ sang chuẩn 1 SKU 6 ký tự / dòng sản phẩm & Barcode bán lẻ EAN-8 cố định"
                  >
                    <Sparkles className={cn("h-4 w-4 mr-1.5", isMigratingSkus && "animate-spin")} />
                    {isMigratingSkus
                      ? "Đang chuẩn hóa..."
                      : `Chuẩn hóa SKU 6 ký tự (${legacyMigrationStats.clusterCount || legacyMigrationStats.invalidBarcodeCount})`}
                  </Button>
                )}

                {canEdit && (
                  <Button
                    onClick={() => {
                      resetProductForm();
                      setShowAddModal(true);
                    }}
                    className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 shadow-sm shrink-0 font-bold"
                  >
                    <Plus className="h-4 w-4 mr-1.5" /> Thêm sản phẩm mới
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Table List of Products grouped */}
          <Card className="border-none shadow-sm overflow-hidden bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
            <CardHeader className="bg-neutral-50/70 dark:bg-[#202024] border-b dark:border-neutral-800 pb-4">
              <CardTitle className="text-base font-bold text-neutral-900 dark:text-white flex items-center justify-between">
                <span>Danh sách Dòng sản phẩm & Biến thể SKU ({groupedProducts.length} dòng sản phẩm)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto hover-scrollbars">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b dark:border-neutral-800 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-300 font-bold text-xs uppercase tracking-wider">
                      <th className="px-6 py-3.5">Dòng Sản Phẩm</th>
                      <th className="px-6 py-3.5">Mã Gốc</th>
                      <th className="px-6 py-3.5">Biến thể</th>
                      <th className="px-6 py-3.5">Loại & Chủng loại</th>
                      <th className="px-6 py-3.5 text-right">Giá nhập</th>
                      <th className="px-6 py-3.5 text-right">Giá bán</th>
                      <th className="px-6 py-3.5 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {groupedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 dark:text-neutral-400">
                          Chưa có sản phẩm nào trong hệ thống. Nhấn "Thêm sản phẩm mới" để bắt đầu.
                        </td>
                      </tr>
                    ) : (
                      groupedProducts.map((g) => {
                        const isExpanded = !!expandedGroups[g.key];
                        const vCount = g.variants.length;

                        return (
                          <Fragment key={g.key}>
                            <tr
                              onClick={() => toggleGroup(g.key)}
                              className="hover:bg-neutral-100/70 dark:hover:bg-white/5 transition-colors cursor-pointer select-none group"
                            >
                              <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                                <div className="flex items-center gap-3">
                                  {/* Product Thumbnail with Zoom, Edit/Crop & Delete Actions */}
                                  {(() => {
                                    const rawDisplayImg =
                                      g.key in groupImages
                                        ? groupImages[g.key]
                                        : g.imageUrl || g.variants.find((v) => v.imageUrl)?.imageUrl || null;
                                    const displayImg = rawDisplayImg && !brokenImages[rawDisplayImg] ? rawDisplayImg : null;
                                    const isUploading = uploadingGroupKey === g.key;
                                    return (
                                      <ProductImageCell
                                        imageUrl={displayImg}
                                        alt={g.name}
                                        size="md"
                                        canEdit={canEdit}
                                        isBusy={isUploading}
                                        onImageError={() => {
                                          if (displayImg) {
                                            setBrokenImages((prev) => ({ ...prev, [displayImg]: true }));
                                          }
                                        }}
                                        onUploadFile={(file) => handleUploadGroupImage(g, file)}
                                        onOpenView={() => {
                                          if (displayImg) {
                                            setImageEditorState({ group: g, imageUrl: displayImg, mode: "view" });
                                          }
                                        }}
                                        onOpenEdit={() => {
                                          if (displayImg) {
                                            setImageEditorState({ group: g, imageUrl: displayImg, mode: "edit" });
                                          }
                                        }}
                                        onDeleteImage={() => handleDeleteGroupImage(g, displayImg)}
                                      />
                                    );
                                  })()}

                                  <div className="flex-1 min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2 flex-wrap">
                                      {isExpanded ? (
                                        <ChevronDown className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                      ) : (
                                        <ChevronRight className="h-4 w-4 text-slate-400 dark:text-neutral-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-transform" />
                                      )}
                                      <span className="truncate">{g.name}</span>
                                      {g.colorName && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#28282C] border border-slate-200 dark:border-neutral-700 text-slate-800 dark:text-neutral-100 text-xs font-semibold">
                                          {g.tier1ShortLabel}: {g.colorName} {g.colorCode ? `(${g.colorCode})` : ""}
                                        </span>
                                      )}
                                      {g.collectionName && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
                                          <Tag className="h-3 w-3 text-indigo-500 shrink-0" />
                                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{g.collectionCode}</span>
                                          <span>{g.collectionName}</span>
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-neutral-400 font-normal flex items-center gap-1.5 mt-0.5 pl-6">
                                      {g.sizes.length > 0 && <span>{g.sizes.length} {g.tier2Label.toLowerCase()} ({g.sizes.join(", ")})</span>}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-6 py-4 font-mono font-bold text-indigo-600 dark:text-indigo-300 whitespace-nowrap">
                                {g.baseSku}
                              </td>

                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-100 dark:border-indigo-800/60">
                                  <Package className="h-3.5 w-3.5" />
                                  {vCount} biến thể
                                  {isExpanded ? <ChevronDown className="h-3.5 w-3.5 ml-0.5" /> : <ChevronRight className="h-3.5 w-3.5 ml-0.5" />}
                                </span>
                              </td>

                              <td className="px-6 py-4">
                                <div className="flex flex-col gap-1">
                                  <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-neutral-800 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-neutral-200 w-fit">
                                    {g.category.name}
                                  </span>
                                  <span className="text-xs text-slate-500 dark:text-neutral-400 pl-1">{g.subcategory.name}</span>
                                </div>
                              </td>

                              <td className="px-6 py-4 text-right font-mono text-slate-600 dark:text-neutral-300">
                                {(() => {
                                  const v0 = g.variants[0];
                                  const alertVariant = g.variants.find((v) => {
                                    const bd = v.costBreakdown && typeof v.costBreakdown === "object" ? (v.costBreakdown as any) : null;
                                    return !!bd?.hasCostVarianceAlert && bd?.previousEstimatedCost > 0;
                                  });
                                  const bd = alertVariant?.costBreakdown as any;
                                  const hasAlert = !!bd?.hasCostVarianceAlert && bd?.previousEstimatedCost > 0;
                                  const costDisplay =
                                    g.minCost === 0 && g.maxCost === 0
                                      ? "—"
                                      : g.minCost === g.maxCost
                                      ? `${g.minCost.toLocaleString("vi-VN")} đ`
                                      : `${g.minCost.toLocaleString("vi-VN")} - ${g.maxCost.toLocaleString("vi-VN")} đ`;
                                  return (
                                    <div className="flex flex-col items-end">
                                      <span>{costDisplay}</span>
                                      {hasAlert && alertVariant && (
                                        <span
                                          className="mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-[10px] font-sans font-bold text-rose-600 dark:text-rose-400"
                                          title={`Giá nhập thực tế (${alertVariant.costPrice.toLocaleString("vi-VN")}đ) chênh lệch so với giá nhập cơ sở ban đầu (${Number(bd.previousEstimatedCost).toLocaleString("vi-VN")}đ)`}
                                        >
                                          <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                          {bd.costVarianceAmount > 0 ? "+" : ""}
                                          {bd.costVariancePercent}% (Dự kiến: {Number(bd.previousEstimatedCost).toLocaleString("vi-VN")}đ)
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>

                              <td className="px-6 py-4 text-right">
                                {(() => {
                                  const v0 = g.variants[0];
                                  const suggPosList: number[] = [];
                                  const suggShopeeList: number[] = [];
                                  let anyMismatch = false;
                                  let hasAlert = false;

                                  for (const v of g.variants) {
                                    const vCost = v.costPrice || 0;
                                    const vMargin = v.targetMargin || 0.3;
                                    const est = computeEstimatedChannelPricing(vCost, vMargin);
                                    const vSuggPos =
                                      vCost > 0
                                        ? est.suggestedPosPrice
                                        : v.suggestedPrice && v.suggestedPrice > 0
                                        ? v.suggestedPrice
                                        : 0;
                                    const vSuggShopee =
                                      vCost > 0
                                        ? est.suggestedShopeePrice
                                        : (v.channelPrices && (v.channelPrices as any).SHOPEE) || 0;
                                    if (vSuggPos > 0) {
                                      suggPosList.push(vSuggPos);
                                      if (vSuggPos !== v.sellingPrice) anyMismatch = true;
                                    }
                                    if (vSuggShopee > 0) {
                                      suggShopeeList.push(vSuggShopee);
                                    }
                                    const bd = v.costBreakdown && typeof v.costBreakdown === "object" ? (v.costBreakdown as any) : null;
                                    if (bd?.hasCostVarianceAlert) hasAlert = true;
                                  }

                                  const minSuggPos = suggPosList.length > 0 ? Math.min(...suggPosList) : 0;
                                  const maxSuggPos = suggPosList.length > 0 ? Math.max(...suggPosList) : 0;
                                  const minSuggShopee = suggShopeeList.length > 0 ? Math.min(...suggShopeeList) : 0;
                                  const maxSuggShopee = suggShopeeList.length > 0 ? Math.max(...suggShopeeList) : 0;
                                  const suggPosDisplay =
                                    minSuggPos === maxSuggPos
                                      ? `${minSuggPos.toLocaleString("vi-VN")} đ`
                                      : `${minSuggPos.toLocaleString("vi-VN")} - ${maxSuggPos.toLocaleString("vi-VN")} đ`;
                                  const suggShopeeDisplay =
                                    minSuggShopee === maxSuggShopee
                                      ? `${minSuggShopee.toLocaleString("vi-VN")} đ`
                                      : `${minSuggShopee.toLocaleString("vi-VN")} - ${maxSuggShopee.toLocaleString("vi-VN")} đ`;

                                  return (
                                    <div className="flex flex-col items-end">
                                      <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                        {g.minPrice === 0 && g.maxPrice === 0 ? (
                                          g.maxCost > 0 ? (
                                            <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-300 font-sans text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 font-semibold">
                                              <Sparkles className="h-3 w-3 text-indigo-500 shrink-0" />
                                              Đã có gợi ý giá từ giá nhập
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center text-amber-600 dark:text-amber-400 font-sans text-xs px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 font-semibold">
                                              Chờ đơn NSX định giá
                                            </span>
                                          )
                                        ) : g.minPrice === g.maxPrice ? (
                                          `${g.minPrice.toLocaleString("vi-VN")} đ`
                                        ) : (
                                          `${g.minPrice.toLocaleString("vi-VN")} - ${g.maxPrice.toLocaleString("vi-VN")} đ`
                                        )}
                                      </div>

                                      {minSuggPos > 0 && anyMismatch && (
                                        <div className="flex flex-col items-end gap-1 mt-1">
                                          <div className="flex items-center justify-end gap-1 flex-wrap">
                                            <span
                                              className={cn(
                                                "text-[11px] font-semibold px-1.5 py-0.5 rounded border",
                                                hasAlert
                                                  ? "text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800"
                                                  : "text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/60 dark:border-indigo-800/60"
                                              )}
                                            >
                                              {hasAlert ? "⚠️ Giá mới POS/Web: " : "💡 POS/Web: "}
                                              <strong className="font-mono">{suggPosDisplay}</strong>
                                            </span>
                                            {canEdit && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleQuickApplySuggestedPrice(g, minSuggPos || v0?.suggestedPrice || 0);
                                                }}
                                                title="Áp dụng mức giá bán đề xuất riêng cho từng biến thể theo giá nhập của biến thể đó"
                                                className={cn(
                                                  "text-[11px] font-bold text-white px-1.5 py-0.5 rounded shadow-xs transition-colors flex items-center gap-0.5",
                                                  hasAlert
                                                    ? "bg-rose-600 hover:bg-rose-700"
                                                    : "bg-indigo-600 hover:bg-indigo-700"
                                                )}
                                              >
                                                <Check className="h-3 w-3" /> Dùng giá này
                                              </button>
                                            )}
                                          </div>
                                          {minSuggShopee > 0 && (
                                            <span className="text-[10px] font-medium text-orange-600 dark:text-orange-400 bg-orange-50/80 dark:bg-orange-950/30 px-1.5 py-0.2 rounded border border-orange-200/60 dark:border-orange-800/50 font-mono">
                                              🛒 Sàn TMĐT: {suggShopeeDisplay}
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {minSuggPos > 0 && !anyMismatch && minSuggShopee > 0 && (
                                        <span className="mt-1 text-[10px] font-medium text-orange-600 dark:text-orange-400 bg-orange-50/80 dark:bg-orange-950/30 px-1.5 py-0.2 rounded border border-orange-200/60 dark:border-orange-800/50 font-mono">
                                          🛒 Sàn TMĐT: {suggShopeeDisplay}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>

                              <td className="px-6 py-4 text-center">
                                <div className="flex items-center justify-center gap-2">
                                  {canEdit && (
                                    <>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openGroupEdit(g);
                                        }}
                                        className="h-7 px-3 text-indigo-600 dark:text-indigo-300 border-indigo-200 dark:border-neutral-700 bg-transparent dark:bg-[#242428] hover:bg-indigo-50 dark:hover:bg-[#2C2C32] text-xs font-semibold"
                                      >
                                        <Pencil className="h-3.5 w-3.5 mr-1" /> Sửa SKU
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          const groupTitle = g.colorName ? `${g.name} - ${g.tier1ShortLabel} ${g.colorName}` : g.name;
                                          const ok = await confirm({
                                            title: `Xác nhận xóa cụm sản phẩm?`,
                                            description: `Bạn có chắc muốn xóa vĩnh viễn cụm sản phẩm "${groupTitle}" (Mã SKU: ${g.baseSku}) cùng toàn bộ ${g.variants.length} biến thể của cụm này?`,
                                            confirmLabel: "Xóa toàn bộ",
                                            cancelLabel: "Hủy",
                                            tone: "destructive",
                                          });
                                          if (ok) {
                                            try {
                                              const res = await fetch("/api/products/batch-update", {
                                                method: "DELETE",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                  categoryId: g.category.id,
                                                  subcategoryId: g.subcategory.id,
                                                  itemCode: g.itemCode,
                                                  colorCode: g.colorCode || undefined,
                                                }),
                                              });
                                              const resJson = await res.json();
                                              if (!res.ok) throw new Error(resJson.error || "Lỗi xóa cụm sản phẩm");
                                              notify({ tone: "success", title: "Đã xóa", body: `Đã xóa cụm sản phẩm "${groupTitle}" (${g.variants.length} biến thể)` });
                                              mutate();
                                            } catch (err: any) {
                                              notify({ tone: "error", title: "Lỗi", body: err.message });
                                            }
                                          }
                                        }}
                                        className="h-7 px-2.5 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-neutral-700 bg-transparent dark:bg-[#242428] hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold"
                                      >
                                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {/* Sub-table for SKU Variants */}
                            {isExpanded && (
                              <tr className="bg-slate-50/60 dark:bg-[#121214] border-b dark:border-neutral-800">
                                <td colSpan={8} className="p-4 pl-12">
                                  <div className="bg-white dark:bg-[#1C1C20] rounded-xl border border-slate-200 dark:border-neutral-700 shadow-sm p-4 space-y-3">
                                    <div className="text-xs font-bold text-slate-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between">
                                      <span>Chi tiết biến thể SKU ({vCount} biến thể của {g.name})</span>
                                    </div>
                                    <div className="overflow-x-auto hover-scrollbars">
                                      <table className="w-full text-xs text-left">
                                        <thead>
                                          <tr className="border-b dark:border-neutral-700 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-200 font-bold uppercase">
                                            <th className="px-3 py-2">STT</th>
                                            <th className="px-3 py-2">{g.tier1Label}</th>
                                            <th className="px-3 py-2">{g.tier2Label}</th>
                                            <th className="px-3 py-2">Mã SKU</th>
                                            <th className="px-3 py-2">Barcode bán lẻ (EAN-8)</th>
                                            <th className="px-3 py-2 text-right">Giá nhập</th>
                                            <th className="px-3 py-2 text-right">Giá bán</th>
                                            <th className="px-3 py-2 text-center">Thao tác</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                                          {g.variants.map((v, idx) => (
                                            <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                                              <td className="px-3 py-2.5 text-slate-400 dark:text-neutral-500 font-mono">{idx + 1}</td>
                                              <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-neutral-200">
                                                {v.colorName ? (
                                                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 font-semibold">
                                                    {v.colorName} ({v.colorCode})
                                                  </span>
                                                ) : ("—")}
                                              </td>
                                              <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-neutral-200">
                                                {v.sizeName ? (
                                                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                                                    {v.sizeName} ({v.sizeCode})
                                                  </span>
                                                ) : ("—")}
                                              </td>
                                              <td className="px-3 py-2.5 font-mono font-bold text-indigo-600 dark:text-indigo-300 whitespace-nowrap">
                                                {v.sku}
                                              </td>
                                              <td className="px-3 py-2.5 whitespace-nowrap">
                                                <span
                                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#26262B] border border-slate-200 dark:border-neutral-700 font-mono text-[11px] font-bold text-slate-700 dark:text-neutral-200"
                                                  title="Barcode bán lẻ cố định EAN-8 (In tem kèm Mã Lô tại Tab Nhập hàng hoặc in lại dự phòng tại Tab Tồn kho)"
                                                >
                                                  <Barcode className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                                                  <span>{v.barcode || "Đang tạo..."}</span>
                                                </span>
                                              </td>
                                              <td className="px-3 py-2.5 text-right font-mono text-slate-600 dark:text-neutral-300">
                                                {(() => {
                                                  const bd = v.costBreakdown && typeof v.costBreakdown === "object" ? (v.costBreakdown as any) : null;
                                                  const hasAlert = !!bd?.hasCostVarianceAlert && bd?.previousEstimatedCost > 0;
                                                  return (
                                                    <div className="flex flex-col items-end">
                                                      <span>{v.costPrice > 0 ? `${v.costPrice.toLocaleString("vi-VN")} đ` : "—"}</span>
                                                      {hasAlert && (
                                                        <span className="mt-0.5 inline-flex items-center gap-0.5 px-1 py-0.2 rounded bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-[9px] font-sans font-bold text-rose-600 dark:text-rose-400">
                                                          <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                                                          {bd.costVarianceAmount > 0 ? "+" : ""}
                                                          {bd.costVariancePercent}% (Dự kiến: {Number(bd.previousEstimatedCost).toLocaleString("vi-VN")}đ)
                                                        </span>
                                                      )}
                                                    </div>
                                                  );
                                                })()}
                                              </td>
                                              <td className="px-3 py-2.5 text-right">
                                                {(() => {
                                                  const vCost = v.costPrice || 0;
                                                  const est = computeEstimatedChannelPricing(vCost, v.targetMargin || 0.3);
                                                  const effectiveSuggPos =
                                                    vCost > 0
                                                      ? est.suggestedPosPrice
                                                      : v.suggestedPrice && v.suggestedPrice > 0
                                                      ? v.suggestedPrice
                                                      : 0;
                                                  const effectiveSuggShopee =
                                                    vCost > 0
                                                      ? est.suggestedShopeePrice
                                                      : (v.channelPrices && (v.channelPrices as any).SHOPEE) || 0;
                                                  const bd = v.costBreakdown && typeof v.costBreakdown === "object" ? (v.costBreakdown as any) : null;
                                                  const hasAlert = !!bd?.hasCostVarianceAlert;

                                                  return (
                                                    <div className="flex flex-col items-end">
                                                      <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                        {v.sellingPrice > 0 ? (
                                                          `${v.sellingPrice.toLocaleString("vi-VN")} đ`
                                                        ) : v.costPrice > 0 ? (
                                                          <span className="text-indigo-600 dark:text-indigo-300 font-sans text-[11px] px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 font-semibold">
                                                            Đã có gợi ý giá
                                                          </span>
                                                        ) : (
                                                          <span className="text-amber-600 dark:text-amber-400 font-sans text-[11px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 font-semibold">
                                                            Chờ đơn NSX
                                                          </span>
                                                        )}
                                                      </div>
                                                      {effectiveSuggPos > 0 && effectiveSuggPos !== v.sellingPrice && (
                                                        <div className="flex flex-col items-end gap-0.5 mt-0.5">
                                                          <div className="flex items-center justify-end gap-1">
                                                            <span
                                                              className={cn(
                                                                "text-[10px] font-semibold px-1 py-0.2 rounded border",
                                                                hasAlert
                                                                  ? "text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800"
                                                                  : "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/60 dark:border-indigo-800/60"
                                                              )}
                                                            >
                                                              {hasAlert ? "⚠️ POS/Web: " : "💡 POS/Web: "}
                                                              {effectiveSuggPos.toLocaleString("vi-VN")} đ
                                                            </span>
                                                            {canEdit && (
                                                              <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                  e.stopPropagation();
                                                                  handleQuickApplyVariantSuggestedPrice(v, effectiveSuggPos);
                                                                }}
                                                                title="Đồng ý bán theo giá gợi ý này"
                                                                className={cn(
                                                                  "text-[10px] font-bold text-white px-1 py-0.2 rounded shadow-xs transition-colors flex items-center gap-0.5",
                                                                  hasAlert
                                                                    ? "bg-rose-600 hover:bg-rose-700"
                                                                    : "bg-indigo-600 hover:bg-indigo-700"
                                                                )}
                                                              >
                                                                <Check className="h-2.5 w-2.5" /> Dùng giá này
                                                              </button>
                                                            )}
                                                          </div>
                                                          {effectiveSuggShopee > 0 && (
                                                            <span className="text-[9px] font-mono text-orange-600 dark:text-orange-400">
                                                              🛒 Sàn TMĐT: {effectiveSuggShopee.toLocaleString("vi-VN")} đ
                                                            </span>
                                                          )}
                                                        </div>
                                                      )}
                                                      {effectiveSuggPos > 0 && effectiveSuggPos === v.sellingPrice && effectiveSuggShopee > 0 && (
                                                        <span className="mt-0.5 text-[9px] font-mono text-orange-600 dark:text-orange-400">
                                                          🛒 Sàn TMĐT: {effectiveSuggShopee.toLocaleString("vi-VN")} đ
                                                        </span>
                                                      )}
                                                    </div>
                                                  );
                                                })()}
                                              </td>
                                              <td className="px-3 py-2.5 text-center">
                                                {canEdit && (
                                                  <div className="flex items-center justify-center gap-1">
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={() => openVariantEdit(v)}
                                                      className="h-7 w-7 p-0 text-indigo-600 dark:text-indigo-300 hover:text-indigo-800 dark:hover:text-indigo-200 hover:bg-indigo-50 dark:hover:bg-neutral-800"
                                                      title="Sửa biến thể"
                                                    >
                                                      <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={async () => {
                                                        const ok = window.confirm(
                                                          "Xóa biến thể SKU \"" + v.sku + "\"?\n\n" +
                                                          "Bạn có chắc muốn xóa biến thể SKU \"" + v.sku + "\" (" + (v.colorName ? `${g.tier1ShortLabel}: ${v.colorName}` : "Đơn") + (v.sizeName ? ` - ${g.tier2Label}: ${v.sizeName}` : "") + ")?"
                                                        );
                                                        if (ok) {
                                                          try {
                                                           const res = await fetch("/api/products/" + v.id, { method: "DELETE" });
                                                           if (!res.ok) throw new Error("Lỗi xóa biến thể");
                                                           notify({ tone: "success", title: "Đã xóa", body: "Đã xóa biến thể SKU \"" + v.sku + "\"" });
                                                           mutate();
                                                          } catch (err: any) {
                                                           notify({ tone: "error", title: "Lỗi", body: err.message });
                                                          }
                                                        }
                                                      }}
                                                      className="h-7 w-7 p-0 text-rose-500 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                      title="Xóa biến thể SKU này"
                                                    >
                                                      <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                  </div>
                                                )}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: TỒN KHO (TRA CỨU SỐ LƯỢNG & QUÉT BARCODE XEM CHI TIẾT LÔ HÀNG)  */}
      {/* ========================================================================= */}
      {activeSubTab === "inventory" && (
        <div className="space-y-6">
          {/* BARCODE SCANNER / LOOKUP BANNER */}
          <Card className="border-none shadow-md bg-gradient-to-r from-slate-900 to-indigo-950 text-white overflow-hidden relative">
            <CardContent className="p-6 relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-1">
                <h3 className="text-lg font-bold flex items-center gap-2 text-indigo-300">
                  <SearchCode className="h-6 w-6 text-indigo-400" />
                  Tra cứu Quét Mã Vạch Lô Hàng & Nhà Sản Xuất
                </h3>
                <p className="text-xs text-slate-300">
                  Quét mã vạch EAN-8 hoặc nhập Mã SKU/Lô hàng để xem chi tiết Nhà sản xuất, Ngày đặt & Lịch sử đợt hàng nhập tồn kho.
                </p>
              </div>

              <div className="relative w-full md:w-96">
                <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-indigo-400" />
                <Input
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Quét mã vạch hoặc nhập SKU..."
                  className="pl-10 pr-4 py-2.5 bg-white/10 border-white/20 text-white placeholder:text-slate-400 focus:bg-white/20 rounded-xl"
                  autoFocus
                />
              </div>
            </CardContent>
          </Card>

          {/* Table List of Inventory Stock */}
          <Card className="border-none shadow-sm overflow-hidden bg-white/80 dark:bg-[#18181B] dark:border-neutral-800 backdrop-blur-sm">
            <CardHeader className="bg-neutral-50/70 dark:bg-[#202024] border-b dark:border-neutral-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base font-bold text-neutral-900 dark:text-white">
                Chi tiết Tồn kho theo Dòng sản phẩm ({groupedInventoryProducts.length} dòng sản phẩm • {filteredInventoryProducts.length} biến thể)
              </CardTitle>

              <div className="flex items-center gap-2 flex-wrap">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowPrintHistoryModal(true)}
                  className="h-9 text-xs font-semibold border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#18181B] text-slate-700 dark:text-neutral-200 hover:bg-slate-100 dark:hover:bg-neutral-800"
                  title="Kiểm tra toàn bộ lịch sử in tem & các lượt in lại dự phòng"
                >
                  <ShieldCheck className="h-3.5 w-3.5 mr-1.5 text-indigo-600 dark:text-indigo-400" />
                  Lịch sử in tem ({printLogsSummary?.totalPrintEvents ?? printLogs.length})
                  {(printLogsSummary?.reprintEvents || 0) > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.2 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                      In lại: {printLogsSummary?.reprintEvents}
                    </span>
                  )}
                </Button>

                <Select
                  value={inventoryStockFilter}
                  onChange={(e) => setInventoryStockFilter(e.target.value as any)}
                  className="w-48 text-xs bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700"
                >
                  <option value="ALL">Tất cả mức tồn kho</option>
                  <option value="IN_STOCK">Còn hàng (&gt; 5)</option>
                  <option value="LOW_STOCK">⚠️ Sắp hết hàng (≤ 5)</option>
                  <option value="OUT_OF_STOCK">Hết hàng (0)</option>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto hover-scrollbars">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b dark:border-neutral-800 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-300 font-bold text-xs uppercase tracking-wider">
                      <th className="px-4 py-3">Dòng Sản phẩm</th>
                      <th className="px-4 py-3">Mã gốc (SKU)</th>
                      <th className="px-4 py-3 text-center">Biến thể</th>
                      <th className="px-4 py-3 text-right">Khoảng giá bán</th>
                      <th className="px-4 py-3 text-center">Tổng tồn kho</th>
                      <th className="px-4 py-3 text-center">Sắp về hàng</th>
                      <th className="px-4 py-3 text-center">Trạng thái kho</th>
                      <th className="px-4 py-3 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {groupedInventoryProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400 dark:text-neutral-400">
                          Không tìm thấy sản phẩm nào trong kho.
                        </td>
                      </tr>
                    ) : (
                      groupedInventoryProducts.map((g) => {
                        const isExpanded = !!expandedInventoryGroups[g.key];
                        const vCount = g.variants.length;

                        return (
                          <Fragment key={g.key}>
                            <tr
                              onClick={() => toggleInventoryGroup(g.key)}
                              className="hover:bg-indigo-50/40 dark:hover:bg-white/5 transition-colors cursor-pointer select-none group"
                            >
                              <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                                <div className="flex items-center gap-3">
                                  {/* Product Thumbnail with Zoom, Edit/Crop & Delete Actions */}
                                  {(() => {
                                    const rawDisplayImg =
                                      g.key in groupImages
                                        ? groupImages[g.key]
                                        : g.imageUrl || g.variants.find((v) => v.imageUrl)?.imageUrl || null;
                                    const displayImg = rawDisplayImg && !brokenImages[rawDisplayImg] ? rawDisplayImg : null;
                                    const isUploading = uploadingGroupKey === g.key;
                                    return (
                                      <ProductImageCell
                                        imageUrl={displayImg}
                                        alt={g.name}
                                        size="sm"
                                        canEdit={canEdit}
                                        isBusy={isUploading}
                                        onImageError={() => {
                                          if (displayImg) {
                                            setBrokenImages((prev) => ({ ...prev, [displayImg]: true }));
                                          }
                                        }}
                                        onUploadFile={(file) => handleUploadGroupImage(g, file)}
                                        onOpenView={() => {
                                          if (displayImg) {
                                            setImageEditorState({ group: g, imageUrl: displayImg, mode: "view" });
                                          }
                                        }}
                                        onOpenEdit={() => {
                                          if (displayImg) {
                                            setImageEditorState({ group: g, imageUrl: displayImg, mode: "edit" });
                                          }
                                        }}
                                        onDeleteImage={() => handleDeleteGroupImage(g, displayImg)}
                                      />
                                    );
                                  })()}

                                  <div className="flex-1 min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2 flex-wrap">
                                      {isExpanded ? (
                                        <ChevronDown className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                      ) : (
                                        <ChevronRight className="h-4 w-4 text-slate-400 dark:text-neutral-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 shrink-0 transition-transform" />
                                      )}
                                      <span className="truncate">{g.name}</span>
                                      {g.colorName && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#28282C] border border-slate-200 dark:border-neutral-700 text-slate-800 dark:text-neutral-100 text-xs font-semibold">
                                          {g.tier1ShortLabel}: {g.colorName} {g.colorCode ? `(${g.colorCode})` : ""}
                                        </span>
                                      )}
                                      {g.collectionName && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold">
                                          <Tag className="h-2.5 w-2.5 text-indigo-500 shrink-0" />
                                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{g.collectionCode}</span>
                                          <span>{g.collectionName}</span>
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-neutral-400 font-normal flex items-center gap-1.5 mt-0.5 pl-6">
                                      <span>{g.category.name} • {g.subcategory.name}</span>
                                      {g.sizes.length > 0 && <span>• {g.sizes.length} {g.tier2Label.toLowerCase()} ({g.sizes.join(", ")})</span>}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-300 text-xs whitespace-nowrap">
                                {g.baseSku}
                              </td>

                              <td className="px-4 py-3 text-center">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-100 dark:border-indigo-800/60">
                                  <Package className="h-3.5 w-3.5" />
                                  {vCount} biến thể
                                </span>
                              </td>

                              <td className="px-4 py-3 text-right">
                                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-100 dark:border-emerald-800/60 whitespace-nowrap">
                                  {g.minPrice === g.maxPrice
                                    ? `${g.minPrice.toLocaleString("vi-VN")}đ`
                                    : `${g.minPrice.toLocaleString("vi-VN")}đ - ${g.maxPrice.toLocaleString("vi-VN")}đ`}
                                </span>
                              </td>

                              <td className="px-4 py-3 text-center">
                                <span className="font-mono font-bold text-base text-slate-900 dark:text-white">{g.totalQuantity.toLocaleString()}</span>
                                <span className="text-xs text-slate-500 dark:text-neutral-400 ml-1">cái</span>
                              </td>

                              <td className="px-4 py-3 text-center">
                                {g.totalIncomingQuantity > 0 ? (
                                  <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full border border-indigo-100 dark:border-indigo-800/60">
                                    <Truck className="h-3 w-3" />
                                    +{g.totalIncomingQuantity.toLocaleString()} cái
                                  </span>
                                ) : (
                                  <span className="text-slate-400 dark:text-neutral-500 text-xs">0</span>
                                )}
                              </td>

                              <td className="px-4 py-3 text-center">
                                {g.totalQuantity === 0 ? (
                                  <Badge className="bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60 text-[11px] px-2.5 py-0.5 font-semibold">Hết hàng</Badge>
                                ) : g.hasLowStock ? (
                                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60 text-[11px] px-2.5 py-0.5 font-semibold">⚠️ Có mẫu tồn thấp (≤5)</Badge>
                                ) : (
                                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60 text-[11px] px-2.5 py-0.5 font-semibold">An toàn</Badge>
                                )}
                              </td>

                              <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setReprintTarget({
                                      title: g.colorName ? `${g.name} (${g.tier1ShortLabel}: ${g.colorName})` : g.name,
                                      products: g.variants,
                                    })
                                  }
                                  className={`text-[11px] font-semibold h-7 px-2.5 whitespace-nowrap ${
                                    g.totalQuantity > 0
                                      ? "border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/25 hover:bg-amber-100 dark:hover:bg-amber-950/50"
                                      : "border-slate-200 dark:border-neutral-800 text-slate-400 dark:text-neutral-500 bg-transparent hover:bg-slate-50 dark:hover:bg-neutral-800/60"
                                  }`}
                                  title={
                                    g.totalQuantity > 0
                                      ? "Xem các tem đang có sẵn tồn & lọc theo NSX để in lại dự phòng"
                                      : "Sản phẩm hiện hết tồn kho (0 cái)"
                                  }
                                >
                                  <RotateCcw className="h-3 w-3 mr-1" /> In lại tem
                                </Button>
                              </td>
                            </tr>

                            {/* Sub-table for SKU Variants in Inventory */}
                            {isExpanded && (
                              <tr className="bg-slate-50/60 dark:bg-[#121214] border-b dark:border-neutral-800">
                                <td colSpan={8} className="p-3 pl-10">
                                  <div className="bg-white dark:bg-[#1C1C20] rounded-xl border border-slate-200 dark:border-neutral-700 shadow-sm p-3 space-y-2">
                                    <div className="text-xs font-bold text-slate-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between">
                                      <span>Biến thể chi tiết ({vCount} biến thể của {g.name}{g.colorName ? ` - ${g.tier1ShortLabel} ${g.colorName}` : ""})</span>
                                    </div>
                                    <div className="overflow-x-auto hover-scrollbars">
                                      <table className="w-full text-xs text-left">
                                        <thead>
                                          <tr className="border-b dark:border-neutral-700 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-200 font-bold uppercase">
                                            <th className="px-3 py-2">STT</th>
                                            <th className="px-3 py-2">Mã SKU / Barcode</th>
                                            <th className="px-3 py-2">{g.tier1Label}</th>
                                            <th className="px-3 py-2">{g.tier2Label}</th>
                                            <th className="px-3 py-2">Nhà sản xuất (NSX)</th>
                                            <th className="px-3 py-2 text-right">Giá bán</th>
                                            <th className="px-3 py-2 text-center">Tồn kho</th>
                                            <th className="px-3 py-2 text-center">Sắp về hàng</th>
                                            <th className="px-3 py-2 text-center">Trạng thái</th>
                                            <th className="px-3 py-2 text-center">Thao tác</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                                          {g.variants.map((v, idx) => {
                                            const qty = v.quantity || 0;
                                            const vIncoming = v.incomingQuantity || 0;
                                            const matchingBatches = factoryOrders.filter((o) => {
                                              if (o.items && o.items.length > 0) {
                                                return o.items.some((item) => doesPoItemMatchProduct(item, v));
                                              }
                                              return doesPoItemMatchProduct(o, v);
                                            });

                                            return (
                                              <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                                                <td className="px-3 py-2.5 text-slate-400 dark:text-neutral-500 font-mono">{idx + 1}</td>
                                                <td className="px-3 py-2.5">
                                                  <div className="font-mono font-bold text-indigo-600 dark:text-indigo-300">{v.sku}</div>
                                                  <div className="text-[11px] font-mono text-slate-500 dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                                                    <Barcode className="h-3 w-3 text-indigo-400" /> {v.barcode}
                                                  </div>
                                                </td>
                                                <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-neutral-200">
                                                  {v.colorName ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-neutral-200 font-semibold">
                                                      {v.colorName} ({v.colorCode})
                                                    </span>
                                                  ) : ("—")}
                                                </td>
                                                <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-neutral-200">
                                                  {v.sizeName ? (
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                                                      {v.sizeName} ({v.sizeCode})
                                                    </span>
                                                  ) : ("—")}
                                                </td>
                                                <td className="px-3 py-2.5 text-slate-600 dark:text-neutral-300 text-xs">
                                                  {v.manufacturer ? (
                                                    <div>
                                                      <div className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1">
                                                        <Factory className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                                                        {v.manufacturer.name}
                                                      </div>
                                                    </div>
                                                  ) : (
                                                    <span className="text-slate-400 dark:text-neutral-500">—</span>
                                                  )}
                                                </td>
                                                <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                                  {v.sellingPrice ? `${v.sellingPrice.toLocaleString("vi-VN")}đ` : "—"}
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                  <span className="font-mono font-bold text-slate-900 dark:text-white">{qty.toLocaleString()}</span>
                                                  <span className="text-slate-500 dark:text-neutral-400 ml-1">{v.unit}</span>
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                  {vIncoming > 0 ? (
                                                    <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300 text-xs">
                                                      +{vIncoming.toLocaleString()} cái
                                                    </span>
                                                  ) : (
                                                    <span className="text-slate-400 dark:text-neutral-500 text-xs">0</span>
                                                  )}
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                  {qty > 5 && (
                                                    <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60 text-[10px] px-2 py-0.5 font-semibold">An toàn</Badge>
                                                  )}
                                                  {qty <= 5 && qty > 0 && (
                                                    <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60 text-[10px] px-2 py-0.5 font-semibold">Sắp hết</Badge>
                                                  )}
                                                  {qty === 0 && (
                                                    <Badge className="bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60 text-[10px] px-2 py-0.5 font-semibold">Hết hàng</Badge>
                                                  )}
                                                </td>
                                                <td className="px-3 py-2.5 text-center">
                                                  <div className="flex items-center justify-center gap-1.5">
                                                    <Button
                                                      variant="outline"
                                                      size="sm"
                                                      onClick={() =>
                                                        setReprintTarget({
                                                          title:
                                                            v.colorName || v.sizeName
                                                              ? `${v.name} (${[v.colorName, v.sizeName].filter(Boolean).join(" • ")})`
                                                              : v.name,
                                                          products: [v],
                                                        })
                                                      }
                                                      className={`text-[11px] font-semibold h-7 px-2 ${
                                                        qty > 0
                                                          ? "border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 bg-amber-50/60 dark:bg-amber-950/25 hover:bg-amber-100/80 dark:hover:bg-amber-950/50"
                                                          : "border-slate-200 dark:border-neutral-800 text-slate-400 dark:text-neutral-500 bg-transparent"
                                                      }`}
                                                      title={
                                                        qty > 0
                                                          ? "In lại tem dự phòng theo hàng sẵn tồn & lọc NSX (lưu lịch sử kiểm soát)"
                                                          : "Biến thể hiện hết tồn kho (0 cái)"
                                                      }
                                                    >
                                                      <RotateCcw className="h-3 w-3 mr-1" /> In lại tem
                                                    </Button>
                                                    <Button
                                                      variant="outline"
                                                      size="sm"
                                                      onClick={() => openInventoryLookup(v)}
                                                      className="border-indigo-200 dark:border-neutral-700 text-indigo-600 dark:text-indigo-300 bg-transparent dark:bg-[#242428] hover:bg-indigo-50 dark:hover:bg-[#2C2C32] text-[11px] font-semibold h-7 px-2"
                                                    >
                                                      <Eye className="h-3 w-3 mr-1" /> Chi tiết Lô ({matchingBatches.length})
                                                    </Button>
                                                  </div>
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 4: KHUYẾN MÃI (CHƯƠNG TRÌNH GIẢM GIÁ, COMBO & MUA KÈM DEAL SỐC) */}
      {/* ========================================================================= */}
      {activeSubTab === "promotions" && (
        <PromotionsManager
          companyId={companyId}
          canEdit={canEdit}
          products={products}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: XUẤT TEM DÁN TRỰC TIẾP LÊN SẢN PHẨM THEO LÔ (2 CHẾ ĐỘ IN)         */}
      {/* ========================================================================= */}
      <BatchLabelPrintModal
        po={selectedPoForBatchLabel}
        products={products}
        previousPrintedCount={
          selectedPoForBatchLabel ? printedByPo[selectedPoForBatchLabel.id]?.totalPrinted || 0 : 0
        }
        onLogPrint={handleRecordLabelPrint}
        isOpen={showBatchLabelModal}
        onClose={() => {
          setShowBatchLabelModal(false);
          setSelectedPoForBatchLabel(null);
        }}
      />

      {/* ========================================================================= */}
      {/* MODAL 2: QC KIỂM ĐỊNH & TỰ ĐỘNG CẬP NHẬT TỒN KHO & IN TEM BÁN HÀNG        */}
      {/* ========================================================================= */}
      {showQcModal && selectedPo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b dark:border-neutral-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  QC Kiểm Định & Nhập Kho Đợt Hàng
                </h3>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Đơn: {selectedPo.code} • Mã Lô: {selectedPo.batchCode}
                </p>
              </div>
              <button onClick={() => setShowQcModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQc} className="space-y-4">
              <div className="p-4 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-800/60 space-y-1 text-xs text-indigo-900 dark:text-indigo-200">
                <div className="font-bold flex items-center gap-1.5 text-indigo-800 dark:text-indigo-300">
                  <Info className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Thông tin đợt hàng:
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 font-medium">
                  <div>Sản phẩm: <b className="text-slate-900 dark:text-white">{selectedPo.productName}</b></div>
                  <div>Số lượng đặt: <b className="text-indigo-700 dark:text-indigo-300">{selectedPo.orderQuantity.toLocaleString()} cái</b></div>
                  <div>NSX: <b className="text-slate-900 dark:text-white">{selectedPo.manufacturerName}</b></div>
                  <div>Ngày hẹn trả: <b className="text-slate-900 dark:text-white">{selectedPo.expectedDate}</b></div>
                </div>
              </div>

              {/* Multi-Item / Variant QC Table */}
              {(() => {
                const totalPassedCount = qcItemStates.reduce((acc, i) => acc + (Number(i.passedQty) || 0), 0);
                const totalFailedCount = qcItemStates.reduce((acc, i) => acc + (Number(i.failedQty) || 0), 0);
                const totalOrderedCount = qcItemStates.reduce((acc, i) => acc + (Number(i.orderQuantity) || 0), 0);

                return (
                  <>
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b dark:border-neutral-800 pb-2">
                        <label className="block text-xs font-bold text-slate-800 dark:text-neutral-200 uppercase tracking-wider">
                          Nhập SL QC Đạt & Lỗi Cho Từng Mặt Hàng / Biến Thể ({qcItemStates.length})
                        </label>
                        <div className="text-xs font-medium flex items-center gap-3">
                          <span className="text-slate-600 dark:text-neutral-300">Tổng đặt: <b className="text-slate-900 dark:text-white">{totalOrderedCount.toLocaleString()}</b></span>
                          <span className="text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60 font-semibold">
                            ✅ Đạt: <b>{totalPassedCount.toLocaleString()}</b>
                          </span>
                          <span className="text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800/60 font-semibold">
                            ❌ Lỗi: <b>{totalFailedCount.toLocaleString()}</b>
                          </span>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-700 bg-white dark:bg-[#202024]">
                        <table className="w-full text-xs text-left">
                          <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#26262B] border-b dark:border-neutral-700 text-slate-500 dark:text-neutral-200 font-bold uppercase text-[11px]">
                              <th className="px-3 py-2.5">Sản phẩm / SKU</th>
                              <th className="px-3 py-2.5">Phân loại</th>
                              <th className="px-3 py-2.5 text-center">SL Đặt</th>
                              <th className="px-3 py-2.5 text-center w-32 text-emerald-700 dark:text-emerald-400">✅ SL Đạt QC</th>
                              <th className="px-3 py-2.5 text-center w-32 text-rose-700 dark:text-rose-400">❌ SL Lỗi (Trả NSX)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                            {qcItemStates.map((st, idx) => (
                              <tr key={st.itemId || idx} className="hover:bg-slate-50/80 dark:hover:bg-white/5">
                                <td className="px-3 py-2.5">
                                  <div className="font-bold text-slate-900 dark:text-white">{st.productName}</div>
                                  {st.sku && <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-300">SKU: {st.sku}</div>}
                                </td>
                                <td className="px-3 py-2.5">
                                  {(st.colorName || st.sizeName) ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 dark:bg-[#2C2C32] text-slate-700 dark:text-neutral-200 font-semibold text-[11px]">
                                      {st.colorName || ""}{st.colorName && st.sizeName ? " • " : ""}{st.sizeName || ""}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 dark:text-neutral-500">—</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-800 dark:text-neutral-100">
                                  {st.orderQuantity.toLocaleString()} cái
                                </td>
                                <td className="px-3 py-2.5">
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatThousandDots(st.passedQty)}
                                    onChange={(e) => updateQcItemQty(st.itemId, "passed", parseThousandDots(e.target.value))}
                                    className="font-mono font-bold text-center border-emerald-300 dark:border-emerald-700 dark:bg-[#18181B] focus:border-emerald-500 text-emerald-700 dark:text-emerald-400 text-xs h-8 px-1.5"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatThousandDots(st.failedQty)}
                                    onChange={(e) => updateQcItemQty(st.itemId, "failed", parseThousandDots(e.target.value))}
                                    className="font-mono font-bold text-center border-rose-300 dark:border-rose-700 dark:bg-[#18181B] focus:border-rose-500 text-rose-700 dark:text-rose-400 text-xs h-8 px-1.5"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400 px-1">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">✓ Số lượng Đạt sẽ tự động cộng trực tiếp vào Tồn Kho từng SKU.</span>
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">✕ Số lượng Lỗi sẽ tự động tách thành Phiếu trả hàng NSX.</span>
                      </div>
                    </div>

                    {totalFailedCount > 0 && (
                      <div>
                        <label className="block text-sm font-bold text-rose-800 dark:text-rose-300 mb-1">
                          Ghi chú chi tiết lỗi sản phẩm (cho NSX kiểm tra & chỉnh sửa) *
                        </label>
                        <textarea
                          value={qcFailReasonNotes}
                          onChange={(e) => setQcFailReasonNotes(e.target.value)}
                          rows={3}
                          placeholder="VD: 5 áo Jacket M bị tuột đường may nách, 3 áo bị dính bẩn mỡ máy dệt, đề nghị may lại..."
                          className="w-full rounded-xl border border-rose-200 dark:border-rose-800/80 p-2.5 text-xs text-rose-900 dark:text-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-500 bg-rose-50/40 dark:bg-rose-950/30"
                          required
                        />
                      </div>
                    )}
                  </>
                );
              })()}

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-neutral-300 mb-1">Ghi chú QC chung</label>
                <Input
                  value={qcNotes}
                  onChange={(e) => setQcNotes(e.target.value)}
                  placeholder="Ghi chú thêm về lô hàng..."
                  className="dark:bg-[#202024] dark:border-neutral-700/80 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t dark:border-neutral-800 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowQcModal(false)} className="dark:bg-[#242428] dark:border-neutral-700 dark:text-neutral-200">
                  Hủy
                </Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                  <CheckCircle2 className="h-4 w-4 mr-2" /> Xác nhận QC & Nhập Tồn Kho
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: PHIẾU HÀNG LỖI TRẢ NSX / BẢO HÀNH CHI TIẾT                       */}
      {/* ========================================================================= */}
      {showReturnDefectModal && selectedReturnPo && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b dark:border-neutral-800 pb-4">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
                <RotateCcw className="h-5 w-5" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Phiếu Trả Hàng NSX / Chỉnh Sửa</h3>
              </div>
              <button onClick={() => setShowReturnDefectModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 space-y-2">
                <div className="font-bold text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between">
                  <span>Mã lô: {selectedReturnPo.batchCode}</span>
                  <Badge className="bg-rose-600 text-white font-bold">{selectedReturnPo.qcFailedQuantity} sản phẩm không đạt</Badge>
                </div>
                <div>Xưởng sản xuất: <b className="text-slate-900 dark:text-white">{selectedReturnPo.manufacturerName}</b></div>
                <div>Mẫu sản phẩm: <b className="text-slate-900 dark:text-white">{selectedReturnPo.productName}</b> (SKU: {selectedReturnPo.sku})</div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-1 text-sm">Ghi chú lỗi kỹ thuật chi tiết để NSX khắc phục:</h4>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#202024] border border-slate-200 dark:border-neutral-700 text-slate-800 dark:text-neutral-200 font-mono text-xs leading-relaxed">
                  {selectedReturnPo.failReasonNotes || selectedReturnPo.qcNotes || "Không có thông tin lỗi chi tiết."}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t dark:border-neutral-800 pt-4">
              <Button variant="outline" onClick={() => setShowReturnDefectModal(false)} className="dark:bg-[#242428] dark:border-neutral-700 dark:text-neutral-200">
                Đóng
              </Button>
              <Button
                onClick={() => {
                  window.print();
                  notify({ tone: "success", title: "In phiếu trả NSX", body: "Đã tạo phiếu trả hàng cho xưởng" });
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                <Printer className="h-4 w-4 mr-2" /> In Phiếu Trả Hàng NSX
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: TRA CỨU BARCODE & LỊCH SỬ LÔ HÀNG KHO (TAB TỒN KHO)              */}
      {/* ========================================================================= */}
      {showInventoryLookupDrawer && selectedInventoryProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b dark:border-neutral-800 pb-4">
              <div className="flex items-center gap-2">
                <Barcode className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Thông Tin Chi Tiết Lô Hàng & NSX</h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 font-mono">Mã SKU: {selectedInventoryProduct.sku} • Barcode: {selectedInventoryProduct.barcode}</p>
                </div>
              </div>
              <button onClick={() => setShowInventoryLookupDrawer(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Product & Manufacturer Header Info */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-indigo-300 font-bold uppercase tracking-wider block">Tên sản phẩm</span>
                  <h4 className="text-lg font-bold text-white">{selectedInventoryProduct.name}</h4>
                  <div className="text-xs text-slate-300 mt-1">
                    Phân loại: {selectedInventoryProduct.category.name} • {selectedInventoryProduct.colorName} / {selectedInventoryProduct.sizeName}
                  </div>
                </div>

                <div className="bg-white/10 p-3 rounded-xl border border-white/20 text-center shrink-0">
                  <span className="text-[10px] text-slate-300 uppercase tracking-wider block font-semibold">Tổng Tồn Kho</span>
                  <span className="text-2xl font-mono font-bold text-emerald-400">
                    {(selectedInventoryProduct.quantity || 0).toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-300 ml-1">{selectedInventoryProduct.unit}</span>
                </div>
              </div>

              {/* Manufacturer Info Card */}
              {selectedInventoryProduct.manufacturer && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#202024] border border-slate-200 dark:border-neutral-700 text-xs space-y-1.5">
                  <div className="font-bold text-slate-800 dark:text-white text-sm flex items-center justify-between gap-2 mb-1">
                    <span className="flex items-center gap-1.5">
                      <Factory className="h-4 w-4 text-indigo-600 dark:text-indigo-400" /> Nhà sản xuất mặc định: {selectedInventoryProduct.manufacturer.name}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                      <Globe className="h-3 w-3" />
                      {getCountryIsoCode(selectedInventoryProduct.manufacturer.country)}-{selectedInventoryProduct.manufacturer.code}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <div>Mã NSX: <b className="font-mono text-slate-900 dark:text-white">{selectedInventoryProduct.manufacturer.code}</b></div>
                    <div>Xuất xứ: <b className="text-slate-900 dark:text-white">{selectedInventoryProduct.manufacturer.country || "Việt Nam"}</b></div>
                  </div>
                  {selectedInventoryProduct.manufacturer.phone && <div>Số điện thoại liên hệ: <b className="text-slate-900 dark:text-white">{selectedInventoryProduct.manufacturer.phone}</b></div>}
                  {selectedInventoryProduct.manufacturer.address && <div>Địa chỉ xưởng: <span className="text-slate-700 dark:text-neutral-300">{selectedInventoryProduct.manufacturer.address}</span></div>}
                </div>
              )}

              {/* Batch History Table */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Lịch sử Các Lô Hàng & Xuất Xứ Nhập Vào Kho:
                </h4>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-700">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-100/80 dark:bg-[#26262B] border-b dark:border-neutral-700 text-slate-600 dark:text-neutral-200 uppercase font-bold">
                        <th className="px-3 py-2.5">Mã Lô / Xuất xứ</th>
                        <th className="px-3 py-2.5">NSX / Quốc gia</th>
                        <th className="px-3 py-2.5">OD / RC</th>
                        <th className="px-3 py-2.5 text-center">SL nhập</th>
                        <th className="px-3 py-2.5 text-center">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                      {(() => {
                        const matchingBatchesList = factoryOrders.filter((o) => {
                          if (o.items && o.items.length > 0) {
                            return o.items.some((item) => doesPoItemMatchProduct(item, selectedInventoryProduct));
                          }
                          return doesPoItemMatchProduct(o, selectedInventoryProduct);
                        });

                        if (matchingBatchesList.length === 0) {
                          return (
                            <tr>
                              <td colSpan={5} className="py-6 text-center text-slate-400 dark:text-neutral-400">
                                Chưa có dữ liệu lô hàng sản xuất cho sản phẩm này.
                              </td>
                            </tr>
                          );
                        }

                        return matchingBatchesList.map((batch) => {
                          const batchMfr =
                            batch.manufacturer ||
                            manufacturers.find((m) => (batch.manufacturerId && m.id === batch.manufacturerId) || m.name === batch.manufacturerName) ||
                            null;
                          const matchedItem = batch.items?.find((it) => doesPoItemMatchProduct(it, selectedInventoryProduct));
                          const batchQty = matchedItem
                            ? (matchedItem.qcPassedQuantity || matchedItem.orderQuantity)
                            : (batch.qcPassedQuantity || batch.orderQuantity);

                          return (
                            <tr key={batch.id} className="hover:bg-slate-50 dark:hover:bg-white/5">
                              <td className="px-3 py-2.5">
                                <div className="font-mono font-bold text-indigo-600 dark:text-indigo-300">{batch.batchCode}</div>
                                <div className="text-[10px] font-mono text-slate-400 dark:text-neutral-400">{batch.code}</div>
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-slate-800 dark:text-white">{batch.manufacturerName}</div>
                                {batchMfr?.country && (
                                  <div className="text-[10px] text-slate-500 dark:text-neutral-400 flex items-center gap-1">
                                    <Globe className="h-2.5 w-2.5" />
                                    {batchMfr.country} ({getCountryIsoCode(batchMfr.country)})
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="text-slate-600 dark:text-neutral-300">OD: {batch.orderDate}</div>
                                <div className="text-emerald-700 dark:text-emerald-400 font-semibold">RC: {batch.receivedDate || "Chờ QC"}</div>
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-900 dark:text-white">{batchQty} cái</td>
                              <td className="px-3 py-2.5 text-center">
                                {batch.status === "COMPLETED" && (
                                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60 font-semibold">Đã nhập kho</Badge>
                                )}
                                {batch.status === "IN_PRODUCTION" && (
                                  <Badge className="bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60 font-semibold">Đang sản xuất</Badge>
                                )}
                                {batch.status === "QC_INSPECTION" && (
                                  <Badge className="bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800/60 font-semibold">Đang QC</Badge>
                                )}
                                {batch.status === "PARTIAL_RETURN" && (
                                  <Badge className="bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60 font-semibold">Trả lỗi NSX</Badge>
                                )}
                                {batch.status === "PENDING" && (
                                  <Badge className="bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-800 dark:text-neutral-300 font-semibold">Chờ duyệt</Badge>
                                )}
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end border-t dark:border-neutral-800 pt-4">
              <Button variant="outline" onClick={() => setShowInventoryLookupDrawer(false)} className="dark:bg-[#242428] dark:border-neutral-700 dark:text-neutral-200">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: TẠO PHIẾU ĐẶT XƯỞNG MỚI (NHIỀU SẢN PHẨM & BIẾN THỂ)             */}
      {/* ========================================================================= */}
      {showAddPoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl p-6 space-y-6 max-h-[95vh] overflow-y-auto hover-scrollbars">
            <div className="flex items-center justify-between border-b dark:border-neutral-800 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-xl shadow-xs">
                  <Truck className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
                      Tạo phiếu đặt NSX (Đặt hàng xưởng)
                    </h3>
                    <FastInfoTooltip
                      content="Đặt 1 lúc nhiều sản phẩm và các biến thể Màu / Size với số lượng riêng biệt từ Nhà sản xuất."
                      side="bottom"
                      align="left"
                    />
                  </div>
                </div>
              </div>
              <button onClick={() => setShowAddPoModal(false)} className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePo} className="space-y-4">
              <div className="bg-neutral-50 dark:bg-[#151518] p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">Nhà sản xuất (NSX) *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMfr(null);
                          setMfrName("");
                          setMfrCode("");
                          setMfrCountry("Việt Nam");
                          setMfrAddress("");
                          setMfrPhone("");
                          setMfrTaxId("");
                          setShowMfrModal(true);
                        }}
                        className="text-xs text-neutral-800 dark:text-neutral-200 font-bold hover:underline"
                      >
                        + Thêm mới
                      </button>
                    </div>
                    <Select
                      value={poMfrName}
                      onChange={(e) => setPoMfrName(e.target.value)}
                      required
                      className="bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-800 text-xs"
                    >
                      <option value="">-- Chọn Nhà sản xuất --</option>
                      {manufacturers.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name} ({getCountryIsoCode(m.country)}-{m.code} • {m.country || "Việt Nam"})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">Ngày đặt hàng (OD)</label>
                    <Input
                      type="date"
                      value={poOrderDate}
                      onChange={(e) => setPoOrderDate(e.target.value)}
                      className="bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-800 dark:text-white text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">Ngày hẹn giao NSX *</label>
                    <Input
                      type="date"
                      value={poExpectedDate}
                      onChange={(e) => setPoExpectedDate(e.target.value)}
                      required
                      className="bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-800 dark:text-white text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Live Origin Batch Code Preview */}
                {(() => {
                  const selMfr = manufacturers.find((m) => m.name === poMfrName);
                  if (!selMfr) return null;
                  const previewBatchCode = generateOriginBatchCode(
                    selMfr.country,
                    selMfr.code,
                    factoryOrders.map((o) => o.batchCode)
                  );
                  return (
                    <div className="flex items-center justify-between flex-wrap gap-2 px-3 py-2 rounded-lg bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 text-xs">
                      <span className="flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200 font-medium">
                        <Globe className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        Mã Lô / Xuất xứ tự động cấp cho đơn nhập này:
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-[#18181B] px-2.5 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                          {previewBatchCode}
                        </span>
                        <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                          ({selMfr.country || "Việt Nam"} • NSX {selMfr.code})
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Danh sách các cụm sản phẩm (Tự động gom nhóm theo dòng sản phẩm) */}
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-xs text-neutral-800 dark:text-neutral-200 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-neutral-700 dark:text-neutral-300" /> Danh sách mặt hàng & biến thể đặt xưởng ({poClusters.length} mặt hàng)
                    </h4>
                    <FastInfoTooltip
                      content="Hệ thống tự động gom các biến thể cùng dòng sản phẩm thành 1 cụm để bóc tách chi phí và định giá riêng biệt."
                      side="bottom"
                      align="left"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addPoItemRow}
                    className="border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 bg-white dark:bg-[#202024] hover:bg-neutral-100 dark:hover:bg-[#2A2A30] text-xs font-bold h-8 shadow-xs"
                  >
                    <PlusCircle className="h-3.5 w-3.5 mr-1.5" /> Thêm sản phẩm mới vào đơn
                  </Button>
                </div>

                {poClusters.map((cluster, cIdx) => (
                  <div
                    key={cluster.key}
                    className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-[#18181B] p-4 space-y-4 shadow-xs"
                  >
                    {/* Header Cụm Sản phẩm */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="p-2 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 rounded-xl shadow-xs">
                          <Package className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="text-sm font-bold text-neutral-900 dark:text-white">
                              {cluster.productName || (cluster.isTemp ? `Sản phẩm #${cIdx + 1} (Chưa chọn)` : `Sản phẩm ${cluster.prefix}`)}
                            </h5>
                            {cluster.prefix && (
                              <Badge className="bg-neutral-200/80 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700 font-mono text-[11px] font-bold">
                                Mã cụm: {cluster.prefix}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{cluster.items.length} biến thể • Tổng {cluster.totalQty.toLocaleString()} cái</span>
                            <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-normal xl:hidden">
                              (↔ Cuộn ngang để xem đủ cột)
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => addVariantToCluster(cluster.key, cluster.sampleSku, cluster.productName)}
                          className="h-7 text-xs font-semibold text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#202024] hover:bg-neutral-100 dark:hover:bg-[#28282E]"
                        >
                          <Plus className="h-3 w-3 mr-1" /> Thêm biến thể SKU
                        </Button>
                        {poClusters.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeCluster(cluster.key)}
                            className="h-7 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-2"
                            title="Xóa cả cụm sản phẩm này"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa mặt hàng
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Bảng danh sách các biến thể thuộc Cụm này */}
                    <div
                      onMouseEnter={() => setHoveredTableCluster(cluster.key)}
                      onMouseLeave={() => setHoveredTableCluster(null)}
                      className={cn(
                        "overflow-x-auto table-scrollbar hover-scrollbars rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#151518] transition-all",
                        hoveredTableCluster === cluster.key && "table-scrollbar-hovered"
                      )}
                    >
                      <table className="w-full min-w-[780px] text-xs text-left">
                        <thead>
                          <tr className="bg-neutral-100/90 dark:bg-[#202025] border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 uppercase font-bold text-[11px]">
                            <th className="px-2.5 py-2.5 w-8 text-center align-middle whitespace-nowrap">#</th>
                            <th className="px-2.5 py-2.5 min-w-[220px] text-left align-middle whitespace-nowrap">Sản Phẩm / Biến Thể SKU</th>
                            <th className="px-2.5 py-2.5 w-28 text-left align-middle whitespace-nowrap">Mã SKU</th>
                            <th className="px-2.5 py-2.5 w-24 text-center align-middle whitespace-nowrap">Số lượng</th>
                            <th className="px-2.5 py-2.5 w-36 text-right align-middle whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <span>Tổng tiền nhập</span>
                                <FastInfoTooltip
                                  content="Nhập giá đối với sản phẩm nhập nguyên chiếc (hệ thống tự chia đều theo số lượng cho từng cái)."
                                  side="bottom"
                                  align="right"
                                />
                              </div>
                            </th>
                            <th className="px-2.5 py-2.5 w-36 text-right align-middle whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1">
                                <span>Đơn giá vốn/cái</span>
                                <FastInfoTooltip
                                  content="Tự động tính bằng Tổng tiền nhập chia cho Số lượng hoặc phân bổ từ Giá gộp nguyên chiếc cả cụm."
                                  side="bottom"
                                  align="right"
                                />
                              </div>
                            </th>
                            <th className="px-2.5 py-2.5 w-10 text-center align-middle whitespace-nowrap">Xóa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                          {cluster.items.map((item, idx) => (
                            <tr key={item.id} className="hover:bg-neutral-50/80 dark:hover:bg-white/5">
                              <td className="px-2.5 py-2 text-neutral-400 dark:text-neutral-500 font-mono text-center align-middle w-8">
                                {idx + 1}
                              </td>
                              <td className="px-2.5 py-2 align-middle min-w-[240px]">
                                <ProductSearchCombobox
                                  products={products}
                                  selectedProductId={item.productId}
                                  preferredProductName={cluster.productName || cluster.items.find((i) => i.productName)?.productName}
                                  preferredSkuPrefix={cluster.prefix || (cluster.sampleSku && cluster.sampleSku.length >= 5 ? cluster.sampleSku.slice(0, 5) : undefined)}
                                  alreadySelectedIds={cluster.items.map((i) => i.productId).filter(Boolean) as string[]}
                                  onSelect={(prod) => {
                                    if (!prod) {
                                      setPoItems((prev) =>
                                        prev.map((row) =>
                                          row.id === item.id
                                            ? {
                                                ...row,
                                                productId: "",
                                                productName: "",
                                                sku: cluster.prefix || "",
                                                colorName: "",
                                                sizeName: "",
                                                unitCost: 0,
                                                lineTotalCost: 0,
                                              }
                                            : row
                                        )
                                      );
                                    } else {
                                      setPoItems((prev) =>
                                        prev.map((row) => {
                                          if (row.id !== item.id) return row;
                                          const unit = prod.costPrice && prod.costPrice > 0 ? prod.costPrice : (row.unitCost || 0);
                                          const qty = Number(row.orderQuantity) || 100;
                                          return {
                                            ...row,
                                            productId: prod.id,
                                            productName: prod.name,
                                            sku: prod.sku,
                                            colorName: prod.colorName || "",
                                            sizeName: prod.sizeName || "",
                                            unitCost: unit,
                                            lineTotalCost: unit * qty,
                                          };
                                        })
                                      );
                                    }
                                  }}
                                />
                                {(item.colorName || item.sizeName) && (() => {
                                  const matchedProd = products.find((p) => p.id === item.productId || (item.sku && p.sku === item.sku));
                                  const { tier1ShortLabel, tier2Label } = getProductTierLabels(matchedProd);
                                  return (
                                    <div className="flex items-center gap-1.5 mt-1">
                                      {item.colorName && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-medium">
                                          {tier1ShortLabel}: {item.colorName}
                                        </span>
                                      )}
                                      {item.sizeName && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold font-mono">
                                          {tier2Label}: {item.sizeName}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="px-2.5 py-2 align-middle w-28">
                                <Input
                                  value={item.sku}
                                  onChange={(e) => updatePoItemRow(item.id, "sku", e.target.value)}
                                  placeholder="SKU"
                                  className="text-xs font-mono h-8 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 dark:text-white font-bold text-neutral-900 dark:text-neutral-100"
                                />
                              </td>
                              <td className="px-2.5 py-2 text-center align-middle w-24">
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  value={item.orderQuantity ? formatThousandDots(item.orderQuantity) : ""}
                                  onChange={(e) => updatePoItemRow(item.id, "orderQuantity", parseThousandNumber(e.target.value))}
                                  placeholder="0"
                                  className="text-xs font-mono font-bold text-center h-8 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 dark:text-white"
                                  required
                                />
                              </td>
                              <td className="px-2.5 py-2 text-right align-middle w-36">
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  value={item.lineTotalCost ? formatThousandDots(item.lineTotalCost) : ""}
                                  onChange={(e) => updatePoItemRow(item.id, "lineTotalCost", parseThousandNumber(e.target.value))}
                                  placeholder="0 ₫"
                                  className="text-xs font-mono text-right h-8 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 dark:text-white font-bold"
                                />
                              </td>
                              {/* CỘT ĐƠN GIÁ VỐN/CÁI - KHÔNG NHẬP, TỰ TÍNH THEO YÊU CẦU CỦA USER */}
                              <td className="px-2.5 py-2 text-right align-middle w-36">
                                <div className="h-8 flex items-center justify-end px-2.5 rounded-lg bg-neutral-100/90 dark:bg-[#1E1E22] border border-neutral-200 dark:border-neutral-700/80 font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">
                                  {(item.unitCost || 0) > 0 ? `${(item.unitCost || 0).toLocaleString("vi-VN")} ₫` : "0 ₫"}
                                </div>
                              </td>
                              <td className="px-2.5 py-2 text-center align-middle w-10">
                                {poItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => removePoItemRow(item.id)}
                                    className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                                    title="Xóa biến thể này"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Thanh Nhập Giá Gộp Cả Lô cho Cụm này */}
                    <div className="p-2.5 bg-neutral-100/80 dark:bg-[#202025] rounded-xl border border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                        <span className="text-neutral-800 dark:text-[#E0E0E0] font-medium">
                          Nhập giá gộp nguyên chiếc cho cả cụm ({cluster.items.length} biến thể - {cluster.totalQty} cái):
                        </span>
                        <FastInfoTooltip
                          content="Dành cho trường hợp xưởng báo 1 mức giá chung cho cả lô gồm nhiều biến thể (màu, size). Hệ thống tự chia đều đơn giá theo số lượng cho từng dòng."
                          side="top"
                          align="left"
                        />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="relative w-40">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={formatThousandDots(poClusterBatchInputs[cluster.key] || "")}
                            onChange={(e) => applyClusterBatchTotalCost(cluster.key, parseThousandDots(e.target.value))}
                            placeholder="VD: 30.000.000"
                            className="text-xs font-mono font-bold text-right h-8 pr-6 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700 text-neutral-900 dark:text-neutral-100"
                          />
                          <span className="absolute right-2 top-1.5 text-xs font-bold text-neutral-400">₫</span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const val = poClusterBatchInputs[cluster.key];
                            if (val) applyClusterBatchTotalCost(cluster.key, val);
                          }}
                          className="h-8 text-xs font-bold border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 bg-white dark:bg-[#28282E] hover:bg-neutral-100 dark:hover:bg-[#323238]"
                        >
                          Chia đều
                        </Button>
                      </div>
                    </div>

                    {/* Khu vực Bóc Tách Chi Phí & Phí Phát Sinh Tùy Chỉnh Của Cụm */}
                    <div className="p-3 bg-white dark:bg-[#151518] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Receipt className="h-4 w-4 text-neutral-700 dark:text-neutral-300" />
                          <span className="text-xs font-bold text-neutral-800 dark:text-white uppercase tracking-wider">
                            Bóc tách chi phí & Phí phát sinh
                          </span>
                          <FastInfoTooltip
                            content="Bóc tách chi phí nguyên phụ liệu & gia công: Vải, công may, in ấn, thêu, vận chuyển, bao bì, phụ liệu... Tự do đặt tên để hệ thống cộng dồn vào giá vốn."
                            side="top"
                            align="left"
                          />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => addCustomCostToCluster(cluster.key)}
                          className="h-7 text-xs font-bold text-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#202024] hover:bg-neutral-100 dark:hover:bg-[#28282E]"
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" /> Thêm chi phí
                        </Button>
                      </div>

                      {cluster.customCosts.length === 0 ? (
                        <div className="text-[11px] text-neutral-400 dark:text-neutral-500 italic py-1 flex items-center gap-1.5">
                          <span>Chưa có chi phí bóc tách phụ thêm cho mặt hàng này.</span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="space-y-2">
                            {cluster.customCosts.map((c) => (
                              <div
                                key={c.id}
                                className="flex items-center gap-2.5 p-2 rounded-xl bg-neutral-50 dark:bg-[#1E1E22] border border-neutral-200 dark:border-neutral-700/80 w-full"
                              >
                                <Input
                                  value={c.name}
                                  onChange={(e) => updateCustomCost(cluster.key, c.id, "name", e.target.value)}
                                  placeholder="Nhập tên chi phí (VD: Vải chính cotton 100%, Tiền công may hoàn thiện, In lụa 2 mặt, Cước xe tải, Bao bì...)"
                                  className="text-xs h-8 flex-1 min-w-0 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400"
                                />
                                <div className="relative w-44 sm:w-52 shrink-0">
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    value={c.amount ? formatThousandDots(c.amount) : ""}
                                    onChange={(e) => updateCustomCost(cluster.key, c.id, "amount", parseThousandNumber(e.target.value))}
                                    placeholder="0"
                                    className="text-xs font-mono font-bold text-right h-8 pr-6 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 text-neutral-900 dark:text-neutral-100 rounded-lg"
                                  />
                                  <span className="absolute right-2 top-2 text-xs text-neutral-400 font-bold">₫</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeCustomCost(cluster.key, c.id)}
                                  className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors shrink-0"
                                  title="Xóa chi phí này"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                          <div className="text-right text-[11px] font-semibold text-neutral-600 dark:text-neutral-400">
                            Tổng chi phí bóc tách: <strong className="text-neutral-900 dark:text-neutral-100 font-mono">{cluster.totalCustomCosts.toLocaleString("vi-VN")} ₫</strong>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Định Giá Gợi Ý Của Riêng Cụm Này */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-neutral-100/90 dark:bg-[#151518] p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs">
                      <div>
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="text-[11px] text-neutral-600 dark:text-neutral-400 font-medium">Giá vốn TB / cái:</span>
                          <FastInfoTooltip
                            content="Giá vốn trung bình = Tổng tiền hàng + tổng chi phí bóc tách chia cho tổng số lượng trong cụm này."
                            side="top"
                            align="left"
                          />
                        </div>
                        <span className="text-base font-bold font-mono text-neutral-900 dark:text-white">
                          {cluster.unitCostAvg.toLocaleString("vi-VN")} ₫
                        </span>
                        <span className="text-[10px] text-neutral-400 block mt-0.5 font-mono">
                          Tổng chi phí: {cluster.totalClusterCost.toLocaleString("vi-VN")} ₫ ({cluster.totalQty} cái)
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center gap-1 mb-1">
                          <label className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-300">
                            % Lợi nhuận kỳ vọng / giá vốn:
                          </label>
                          <FastInfoTooltip
                            content="Tỷ lệ lợi nhuận mong muốn trên giá vốn để tính giá bán đề xuất cho POS & Web và Sàn TMĐT. Khuyến khích trên 30% để đảm bảo an toàn sau khi trừ các chi phí vận hành và rủi ro hoàn hàng."
                            side="top"
                            align="left"
                          />
                        </div>
                        <div className="relative w-28">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={poClusterMargins[cluster.key] ?? poTargetMargin}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/[^\d.]/g, "");
                              setPoClusterMargins((prev) => ({ ...prev, [cluster.key]: raw }));
                            }}
                            placeholder="30"
                            className="text-xs font-mono h-8 bg-white dark:bg-[#18181B] border-neutral-200 dark:border-neutral-700/80 pr-6 font-bold text-neutral-900 dark:text-neutral-100 rounded-lg"
                          />
                          <span className="absolute right-2 top-2 text-xs font-bold text-neutral-400">%</span>
                        </div>
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block mt-1">
                          Khuyến khích trên 30%
                        </span>
                      </div>

                      <div className="border-t sm:border-t-0 sm:border-l border-neutral-200 dark:border-neutral-800 pt-2 sm:pt-0 sm:pl-3">
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                            <Sparkles className="h-3 w-3" /> Gợi ý giá POS & Web:
                          </span>
                          <FastInfoTooltip
                            content="Giá bán đề xuất = Giá vốn TB + Lợi nhuận kỳ vọng + Chi phí cố định phân bổ (mặt bằng, kho bãi, nhân sự) từ Tab Chi phí."
                            side="top"
                            align="center"
                          />
                        </div>
                        <span className="text-base font-black font-mono text-emerald-600 dark:text-emerald-400 block">
                          {cluster.suggestedPosPrice.toLocaleString("vi-VN")} ₫
                        </span>
                        {unitFixedCost > 0 && (
                          <span className="text-[10px] text-neutral-400 block">
                            (+{unitFixedCost.toLocaleString("vi-VN")}đ cố định mặt bằng/kho)
                          </span>
                        )}
                      </div>

                      <div className="border-t sm:border-t-0 sm:border-l border-neutral-200 dark:border-neutral-800 pt-2 sm:pt-0 sm:pl-3">
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="text-[11px] text-orange-600 dark:text-orange-400 font-semibold block">
                            Gợi ý giá Sàn TMĐT:
                          </span>
                          <FastInfoTooltip
                            content="Giá bán đề xuất trên sàn TMĐT (Shopee, TikTok Shop...): Đã cộng thêm 23.5% để bù trừ phí sàn, phí thanh toán, voucher trợ giá và thuế."
                            side="top"
                            align="right"
                          />
                        </div>
                        <span className="text-base font-bold font-mono text-orange-600 dark:text-orange-400 block">
                          {cluster.suggestedShopeePrice.toLocaleString("vi-VN")} ₫
                        </span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Nút thêm sản phẩm mới ở cuối danh sách cụm */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={addPoItemRow}
                  className="w-full border-dashed border-2 border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-500 text-neutral-800 dark:text-neutral-200 h-10 font-bold text-xs"
                >
                  <PlusCircle className="h-4 w-4 mr-1.5" /> Thêm sản phẩm mới khác vào đơn đặt xưởng
                </Button>
              </div>

              {/* Fixed Cost Allocation Indicator */}
              {unitFixedCost > 0 && (
                <div className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-[#151518] px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800">
                  <Building2 className="h-4 w-4 text-neutral-500 shrink-0" />
                  <span>
                    Đã cộng <strong>+{unitFixedCost.toLocaleString("vi-VN")} ₫ / cái</strong> chi phí cố định (mặt bằng, nhân sự, kho bãi) từ Tab Chi phí vào Giá bán gợi ý POS & Web.
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">Ghi chú & Quy cách may của lô hàng</label>
                <Input
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  placeholder="Ví dụ: Đính nhãn mác đúng quy chuẩn, đóng nút inox chắc chắn..."
                  className="text-xs bg-white dark:bg-[#151518] border-neutral-200 dark:border-neutral-700/80 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-between border-t dark:border-neutral-800 pt-4">
                <div className="text-xs text-neutral-600 dark:text-neutral-300 font-medium">
                  Tổng đặt: <strong className="text-neutral-900 dark:text-white font-mono text-sm">{poOverallSummary.totalQty.toLocaleString()} cái</strong> ({poOverallSummary.clusterCount} mặt hàng, {poItems.length} biến thể)
                  {poOverallSummary.totalCost > 0 && (
                    <span className="ml-2 font-mono text-neutral-500">
                      • Tổng chi phí: <strong className="text-neutral-900 dark:text-white">{poOverallSummary.totalCost.toLocaleString("vi-VN")} ₫</strong>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowAddPoModal(false)} className="dark:bg-[#202024] dark:border-neutral-700 dark:text-neutral-200">
                    Hủy
                  </Button>
                  <Button type="submit" className="bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 font-bold shadow-sm">
                    <Truck className="h-4 w-4 mr-2" /> Tạo đơn NSX & In Tem Lô
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: CHI TIẾT LÔ HÀNG VÀ TẤT CẢ BIẾN THỂ TRONG PHIẾU ĐẶT NSX           */}
      {/* ========================================================================= */}
      {showBatchDetailModal && selectedPoForDetail && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto">
          <div className="fixed inset-0 w-full h-full min-h-screen bg-black/75 backdrop-blur-md" onClick={() => setShowBatchDetailModal(false)} />
          <div className="relative z-10 bg-white dark:bg-[#18181B] dark:border dark:border-neutral-800 rounded-2xl shadow-2xl w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl p-6 space-y-6 max-h-[95vh] overflow-y-auto hover-scrollbars">
            <div className="flex items-center justify-between border-b dark:border-neutral-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white font-mono">
                    {selectedPoForDetail.batchCode}
                  </h3>
                  <Badge className="bg-neutral-100 text-neutral-800 border-neutral-300 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 font-semibold">
                    PO: {selectedPoForDetail.code}
                  </Badge>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  Nhà sản xuất: <strong className="text-neutral-900 dark:text-white">{selectedPoForDetail.manufacturerName}</strong>
                </p>
              </div>
              <button onClick={() => setShowBatchDetailModal(false)} className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-neutral-50 dark:bg-[#151518] p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs">
              <div>
                <span className="text-neutral-500 dark:text-neutral-400 block">Ngày đặt hàng (OD):</span>
                <span className="font-bold text-neutral-900 dark:text-white">{selectedPoForDetail.orderDate}</span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400 block">Ngày hẹn giao:</span>
                <span className="font-bold text-neutral-900 dark:text-neutral-200">{selectedPoForDetail.expectedDate}</span>
              </div>
              <div>
                <span className="text-neutral-500 dark:text-neutral-400 block">Ngày nhập kho (RC):</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{selectedPoForDetail.receivedDate || "Đang sản xuất"}</span>
              </div>
            </div>

            {/* Table of items/variants in the order */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs text-neutral-700 dark:text-neutral-200 uppercase tracking-wider flex items-center justify-between">
                <span>Danh sách sản phẩm & biến thể trong lô ({selectedPoForDetail.items?.length || 1} mặt hàng)</span>
                <span className="font-mono text-neutral-900 dark:text-white font-bold">Tổng đặt: {selectedPoForDetail.orderQuantity.toLocaleString()} cái</span>
              </h4>
              <div className="overflow-x-auto table-scrollbar hover-scrollbars rounded-xl border border-neutral-200 dark:border-neutral-800">
                <table className="w-full min-w-[700px] text-xs text-left">
                  <thead>
                    <tr className="border-b dark:border-neutral-800 bg-neutral-100/90 dark:bg-[#202025] text-neutral-600 dark:text-neutral-300 font-bold uppercase">
                      <th className="px-3 py-2.5">STT</th>
                      <th className="px-3 py-2.5">Tên sản phẩm</th>
                      <th className="px-3 py-2.5">Mã SKU</th>
                      <th className="px-3 py-2.5">Phân loại</th>
                      <th className="px-3 py-2.5 text-center">Số lượng đặt</th>
                      <th className="px-3 py-2.5 text-center">QC Đạt</th>
                      <th className="px-3 py-2.5 text-center">QC Lỗi</th>
                      <th className="px-3 py-2.5 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                    {(selectedPoForDetail.items || [
                      {
                        id: "item-1",
                        productName: selectedPoForDetail.productName,
                        sku: selectedPoForDetail.sku || "SKU-AUTO",
                        orderQuantity: selectedPoForDetail.orderQuantity,
                        qcPassedQuantity: selectedPoForDetail.qcPassedQuantity,
                        qcFailedQuantity: selectedPoForDetail.qcFailedQuantity,
                      }
                    ]).map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-neutral-50 dark:hover:bg-white/5">
                        <td className="px-3 py-2.5 text-neutral-400 dark:text-neutral-500 font-mono">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-bold text-neutral-900 dark:text-white">{item.productName}</td>
                        <td className="px-3 py-2.5 font-mono text-neutral-900 dark:text-neutral-100 font-bold">{item.sku}</td>
                        <td className="px-3 py-2.5 text-neutral-600 dark:text-neutral-300">
                          {item.colorName || item.sizeName ? `${item.colorName || ""} ${item.sizeName ? "• " + item.sizeName : ""}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-neutral-900 dark:text-white">{item.orderQuantity.toLocaleString()} cái</td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">{(item.qcPassedQuantity || 0).toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-rose-600 dark:text-rose-400">{(item.qcFailedQuantity || 0).toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedPoForBatchLabel({
                                ...selectedPoForDetail,
                                productName: item.productName,
                                sku: item.sku,
                                orderQuantity: item.orderQuantity,
                                colorName: item.colorName,
                                sizeName: item.sizeName,
                                items: [item],
                              });
                              setShowBatchLabelModal(true);
                            }}
                            className="border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 bg-transparent dark:bg-[#202024] hover:bg-neutral-100 dark:hover:bg-[#2A2A30] text-[11px] font-semibold h-7 px-2"
                          >
                            <Printer className="h-3 w-3 mr-1" /> In Tem Lô
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedPoForDetail.qcNotes && (
              <div className="p-3 bg-neutral-100 dark:bg-[#151518] border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs space-y-1">
                <div className="font-bold text-neutral-900 dark:text-white">Ghi chú QC & Yêu cầu sản xuất:</div>
                <div className="text-neutral-700 dark:text-neutral-300">{selectedPoForDetail.qcNotes}</div>
              </div>
            )}

            {selectedPoForDetail.failReasonNotes && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl text-xs space-y-1">
                <div className="font-bold text-rose-900 dark:text-rose-200">Ghi chú lỗi kỹ thuật (Trả NSX):</div>
                <div className="text-rose-800 dark:text-rose-300">{selectedPoForDetail.failReasonNotes}</div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t dark:border-neutral-800 pt-4">
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => {
                    setSelectedPoForBatchLabel(selectedPoForDetail);
                    setShowBatchLabelModal(true);
                  }}
                  className="bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 font-bold"
                >
                  <Printer className="h-4 w-4 mr-2" /> Xuất & In Tem Dán Lô ({selectedPoForDetail.batchCode})
                </Button>

                {canEdit && (
                  <Button
                    variant="outline"
                    onClick={() => handleDeleteBatchOrder(selectedPoForDetail)}
                    className="border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 bg-transparent dark:bg-rose-950/20 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold"
                  >
                    <Trash2 className="h-4 w-4 mr-1.5" /> Xóa phiếu đặt
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setShowBatchDetailModal(false)} className="dark:bg-[#242428] dark:border-neutral-700 dark:text-neutral-200">
                  Đóng
                </Button>
                
                {selectedPoForDetail.status === "COMPLETED" ? (
                  <Button
                    disabled
                    className="bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-400 border border-slate-200 dark:border-neutral-700 font-bold cursor-not-allowed"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1.5 text-emerald-600 dark:text-emerald-400" /> Đã Nhập Kho (Đóng QC)
                  </Button>
                ) : selectedPoForDetail.status === "PARTIAL_RETURN" ? (
                  <Button
                    disabled
                    className="bg-slate-100 dark:bg-neutral-800 text-slate-400 dark:text-neutral-400 border border-slate-200 dark:border-neutral-700 font-bold cursor-not-allowed"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1.5 text-amber-600 dark:text-amber-400" /> Đã QC & Tách Lô Trả NSX (Đóng QC)
                  </Button>
                ) : (
                  <Button
                    onClick={() => {
                      if (selectedPoForDetail) {
                        openQcModal(selectedPoForDetail);
                        setShowBatchDetailModal(false);
                      }
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    <ClipboardCheck className="h-4 w-4 mr-1.5" /> QC & Nhập Kho
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Add Product (Tab Sản phẩm) */}
      {showAddModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#252526] dark:border dark:border-[#333333] rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh] overflow-hidden border border-slate-100">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-[#333333] bg-slate-50/50 dark:bg-[#1E1E1E] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black shadow-md">
                  <Plus className="h-4 w-4 stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Thêm sản phẩm mới</h3>
                  <p className="text-xs text-slate-500 dark:text-[#9D9D9D]">Khai báo sản phẩm và tự động khởi tạo biến thể SKU</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#2D2D30] transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleAddProduct} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-6 space-y-5 overflow-y-auto max-h-[calc(90vh-130px)]">
                {/* SKU Preview Banner - 6-Char Adidas Standard + Fixed Retail EAN-8 Barcode */}
                <div className="p-4 rounded-xl bg-slate-900 dark:bg-[#1E1E1E] text-white shadow-lg space-y-2 border border-slate-800 dark:border-[#3C3C3C]">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 dark:text-[#CCCCCC] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" /> Mã SKU Tự Động Sinh (Chuẩn 6 ký tự):
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={rollPreviewSkuPool}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 border border-white/15 text-[11px] font-semibold transition-colors"
                        title="Sinh ngẫu nhiên bộ mã SKU 6 ký tự mới"
                      >
                        <RefreshCw className="h-3 w-3" /> Đổi mã
                      </button>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                        ✓ Duy nhất (5,76 triệu mã)
                      </span>
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 flex-wrap pt-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-2xl tracking-wider text-amber-300">
                        {previewData.skuRangeDisplay}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-semibold font-mono">
                        {previewData.skuLength} ký tự • Không hậu tố
                      </span>
                      <span className="text-[11px] text-slate-300 dark:text-[#CCCCCC] bg-white/10 dark:bg-[#2D2D30] border border-white/10 dark:border-[#3C3C3C] px-2 py-0.5 rounded font-mono">
                        EAN-8 cố định: {previewData.barcodePreview}
                      </span>
                    </div>
                    {previewData.variantCount > 1 && (
                      <span className="bg-white/10 dark:bg-[#2D2D30] text-slate-200 dark:text-[#E0E0E0] border border-white/20 dark:border-[#3C3C3C] px-2.5 py-0.5 rounded-full text-xs font-medium">
                        Tạo {previewData.variantCount} biến thể
                      </span>
                    )}
                  </div>
                </div>

                {/* General Info Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                      Tên sản phẩm *
                    </label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ví dụ: Áo thun Polo Nam"
                      className="h-10 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                      required
                    />
                  </div>

                  {/* Brand Field */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider">
                        Thương hiệu
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (brandMode === "SELECT") setBrandMode("ADD");
                          else setBrandMode("SELECT");
                        }}
                        className="text-xs text-slate-900 dark:text-white font-bold hover:underline"
                      >
                        {brandMode === "SELECT" ? "+ Thêm" : "Hủy"}
                      </button>
                    </div>

                    {brandMode === "SELECT" && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenBrandDropdown(!openBrandDropdown)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#3C3C3C] bg-white dark:bg-[#2D2D30] text-sm font-medium flex items-center justify-between shadow-sm hover:border-slate-400 dark:hover:border-[#555555] focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/20 text-left"
                        >
                          <span className={brandName ? "text-slate-900 dark:text-white font-semibold truncate pr-2" : "text-slate-400 dark:text-[#9D9D9D]"}>
                            {brandName || "-- Chọn thương hiệu --"}
                          </span>
                          <ChevronDown className="h-4 w-4 text-slate-400 dark:text-[#9D9D9D] shrink-0" />
                        </button>

                        {openBrandDropdown && (
                          <>
                            <div className="fixed inset-0 z-20" onClick={() => setOpenBrandDropdown(false)} />
                            <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-white dark:bg-[#252526] shadow-xl py-1 z-30 divide-y divide-slate-50 dark:divide-[#333333]">
                              {brandsList.length === 0 ? (
                                <div className="px-3 py-2 text-xs text-slate-400 dark:text-[#9D9D9D] italic">Chưa có thương hiệu nào</div>
                              ) : (
                                brandsList.map((b) => (
                                  <div
                                    key={b}
                                    className={`group flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors ${
                                      brandName === b ? "bg-slate-100 dark:bg-[#333333] font-bold text-slate-900 dark:text-white" : "text-slate-700 dark:text-[#E0E0E0]"
                                    }`}
                                    onClick={() => {
                                      setBrandName(b);
                                      setOpenBrandDropdown(false);
                                    }}
                                  >
                                    <span className="flex items-center gap-2 truncate pr-2">
                                      {brandName === b && <Check className="h-4 w-4 text-slate-900 dark:text-white shrink-0" />}
                                      <span>{b}</span>
                                    </span>
                                    <div
                                      className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setBrandName(b);
                                          setModalBrandEditName(b);
                                          setBrandMode("EDIT");
                                          setOpenBrandDropdown(false);
                                        }}
                                        className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#3C3C3C] rounded"
                                        title="Sửa thương hiệu này"
                                      >
                                        <Pencil className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          if (window.confirm(`Bạn có chắc muốn xóa thương hiệu "${b}" khỏi danh sách?`)) {
                                            setBrandsList(brandsList.filter((x) => x !== b));
                                            if (brandName === b) setBrandName("");
                                          }
                                        }}
                                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 rounded"
                                        title="Xóa thương hiệu này"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {brandMode === "ADD" && (
                      <div className="flex gap-2">
                        <Input
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          placeholder="Tên thương hiệu mới..."
                          className="h-10 text-sm flex-1 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            if (brandName.trim() && !brandsList.includes(brandName.trim())) {
                              setBrandsList([...brandsList, brandName.trim()]);
                            }
                            setBrandMode("SELECT");
                          }}
                          className="h-10 text-xs px-3 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold"
                        >
                          Lưu
                        </Button>
                      </div>
                    )}

                    {brandMode === "EDIT" && (
                      <div className="flex gap-2">
                        <Input
                          value={modalBrandEditName}
                          onChange={(e) => setModalBrandEditName(e.target.value)}
                          placeholder="Sửa tên thương hiệu..."
                          className="h-10 text-sm flex-1 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            const trimmed = modalBrandEditName.trim();
                            if (trimmed) {
                              setBrandsList(brandsList.map((b) => (b === brandName ? trimmed : b)));
                              setBrandName(trimmed);
                            }
                            setBrandMode("SELECT");
                          }}
                          className="h-10 text-xs px-3 bg-amber-600 text-white font-bold"
                        >
                          Cập nhật
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Collection / Season Field */}
                <div className="border-t border-slate-100 dark:border-[#333333] pt-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-slate-700 dark:text-[#CCCCCC]" />
                      Bộ sưu tập / Mùa vụ
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (collectionMode === "SELECT") {
                          const existingCodes = collections.map((c) => c.code);
                          const initialCode = generateCollectionCode(existingCodes, name.trim().charAt(0));
                          setCustomCollectionCode(initialCode);
                          setCollectionName("");
                          setCollectionCode(initialCode);
                          setCollectionMode("ADD");
                        } else {
                          setCollectionMode("SELECT");
                        }
                      }}
                      className="text-xs text-slate-900 dark:text-white font-bold hover:underline"
                    >
                      {collectionMode === "SELECT" ? "+ Thêm mới BST" : "Hủy"}
                    </button>
                  </div>

                  {collectionMode === "SELECT" && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenCollectionDropdown(!openCollectionDropdown)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#3C3C3C] bg-white dark:bg-[#2D2D30] text-sm font-medium flex items-center justify-between shadow-sm hover:border-slate-400 dark:hover:border-[#555555] focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/20 text-left"
                      >
                        <span className={collectionName ? "text-slate-900 dark:text-white font-semibold flex items-center gap-2 truncate pr-2" : "text-slate-400 dark:text-[#9D9D9D]"}>
                          {collectionName ? (
                            <>
                              <span className="font-mono text-slate-900 dark:text-white font-bold">[{collectionCode}]</span>
                              <span>{collectionName}</span>
                            </>
                          ) : (
                            "-- Không chọn bộ sưu tập --"
                          )}
                        </span>
                        <ChevronDown className="h-4 w-4 text-slate-400 dark:text-[#9D9D9D] shrink-0" />
                      </button>

                      {openCollectionDropdown && (
                        <>
                          <div className="fixed inset-0 z-20" onClick={() => setOpenCollectionDropdown(false)} />
                          <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-white dark:bg-[#252526] shadow-xl py-1 z-30 divide-y divide-slate-50 dark:divide-[#333333]">
                            <div
                              className={`px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors ${
                                !collectionId ? "bg-slate-100 dark:bg-[#333333] font-bold text-slate-900 dark:text-white" : "text-slate-500 dark:text-[#9D9D9D] italic"
                              }`}
                              onClick={() => {
                                setCollectionId("");
                                setCollectionName("");
                                setCollectionCode("");
                                setOpenCollectionDropdown(false);
                              }}
                            >
                              -- Không chọn bộ sưu tập --
                            </div>
                            {collections.length === 0 ? (
                              <div className="px-3 py-2 text-xs text-slate-400 dark:text-[#9D9D9D] italic">Chưa có bộ sưu tập nào. Nhấn "+ Thêm mới BST" ở trên để tạo.</div>
                            ) : (
                              collections.map((col) => (
                                <div
                                  key={col.id}
                                  className={`group flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors ${
                                    collectionId === col.id ? "bg-slate-100 dark:bg-[#333333] font-bold text-slate-900 dark:text-white" : "text-slate-700 dark:text-[#E0E0E0]"
                                  }`}
                                  onClick={() => {
                                    setCollectionId(col.id);
                                    setCollectionName(col.name);
                                    setCollectionCode(col.code);
                                    setOpenCollectionDropdown(false);
                                  }}
                                >
                                  <span className="flex items-center gap-2 truncate pr-2">
                                    {collectionId === col.id && <Check className="h-4 w-4 text-slate-900 dark:text-white shrink-0" />}
                                    <span className="font-mono font-bold text-slate-900 dark:text-white">[{col.code}]</span>
                                    <span>{col.name}</span>
                                    {col._count && (
                                      <span className="text-xs text-slate-400 dark:text-[#9D9D9D] font-normal">({col._count.products} SP)</span>
                                    )}
                                  </span>
                                  <div
                                    className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingCollectionItem(col);
                                        setEditCollectionName(col.name);
                                        setEditCollectionCode(col.code);
                                        setCollectionMode("EDIT");
                                        setOpenCollectionDropdown(false);
                                      }}
                                      className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#3C3C3C] rounded"
                                      title="Sửa bộ sưu tập này"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteCollection(col);
                                      }}
                                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 rounded"
                                      title="Xóa bộ sưu tập này"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {collectionMode === "ADD" && (
                    <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#3C3C3C]">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#CCCCCC] mb-1">Tên bộ sưu tập *</label>
                          <Input
                            value={collectionName}
                            onChange={(e) => {
                              setCollectionName(e.target.value);
                              if (!customCollectionCode) {
                                handleRerollCollectionCode(e.target.value.charAt(0));
                              }
                            }}
                            placeholder="Ví dụ: Thu Đông 2026, Summer Vibes..."
                            className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                            autoFocus
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#CCCCCC] mb-1 flex items-center justify-between">
                            <span>Mã định danh</span>
                            <button
                              type="button"
                              onClick={() => handleRerollCollectionCode(collectionName.trim().charAt(0))}
                              className="text-slate-900 dark:text-white hover:underline flex items-center gap-0.5 text-[10px] font-semibold"
                              title="Sinh ngẫu nhiên mã khác"
                            >
                              <RotateCcw className="h-2.5 w-2.5" /> Đổi mã
                            </button>
                          </label>
                          <Input
                            value={customCollectionCode}
                            onChange={(e) => setCustomCollectionCode(e.target.value.toUpperCase())}
                            placeholder="/A01"
                            maxLength={4}
                            className="h-9 text-sm font-mono font-bold text-slate-900 dark:text-white dark:bg-[#2D2D30] dark:border-[#3C3C3C]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <p className="text-[11px] text-slate-400 dark:text-[#9D9D9D] italic">
                          💡 Gõ <span className="font-mono text-slate-900 dark:text-white font-bold">/</span> hoặc mã vào ô tìm kiếm để lọc nhanh toàn bộ sản phẩm thuộc BST này.
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setCollectionMode("SELECT")}
                            className="h-8 text-xs text-slate-500 dark:text-[#9D9D9D] hover:dark:text-white"
                          >
                            Hủy
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isCollectionSubmitting}
                            onClick={handleCreateCollection}
                            className="h-8 text-xs px-3 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold"
                          >
                            {isCollectionSubmitting ? "Đang lưu..." : "Lưu BST"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  {collectionMode === "EDIT" && editingCollectionItem && (
                    <div className="space-y-2 p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#CCCCCC] mb-1">Sửa tên bộ sưu tập</label>
                          <Input
                            value={editCollectionName}
                            onChange={(e) => setEditCollectionName(e.target.value)}
                            placeholder="Tên bộ sưu tập..."
                            className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#CCCCCC] mb-1">Mã định danh</label>
                          <Input
                            value={editCollectionCode}
                            onChange={(e) => setEditCollectionCode(e.target.value.toUpperCase())}
                            placeholder="/A01"
                            maxLength={4}
                            className="h-9 text-sm font-mono font-bold text-amber-600 dark:text-amber-400 dark:bg-[#2D2D30] dark:border-[#3C3C3C]"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingCollectionItem(null);
                            setCollectionMode("SELECT");
                          }}
                          className="h-8 text-xs text-slate-500 dark:text-[#9D9D9D] hover:dark:text-white"
                        >
                          Hủy
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isCollectionSubmitting}
                          onClick={handleUpdateCollection}
                          className="h-8 text-xs px-3 bg-amber-600 text-white font-bold hover:bg-amber-700"
                        >
                          {isCollectionSubmitting ? "Đang lưu..." : "Cập nhật BST"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Category & Material Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Category */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider">
                        Chủng loại sản phẩm *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (catMode === "SELECT") {
                            setCustomCatLetter(getRandomCapitalLetter());
                            setCatMode("ADD");
                          } else {
                            setCatMode("SELECT");
                          }
                        }}
                        className="text-xs text-slate-900 dark:text-white font-bold hover:underline"
                      >
                        {catMode === "SELECT" ? "+ Thêm mới" : "Hủy"}
                      </button>
                    </div>

                    {catMode === "SELECT" && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenCatDropdown(!openCatDropdown)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#3C3C3C] bg-white dark:bg-[#2D2D30] text-sm font-medium flex items-center justify-between shadow-sm hover:border-slate-400 dark:hover:border-[#555555] focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/20 text-left"
                        >
                          <span className={categoryName ? "text-slate-900 dark:text-white font-semibold truncate pr-2" : "text-slate-400 dark:text-[#9D9D9D]"}>
                            {categoryName
                              ? `${categoryName} (Mã: ${categoriesList.find((c) => c.name === categoryName)?.letter || customCatLetter})`
                              : "-- Chọn chủng loại --"}
                          </span>
                          <ChevronDown className="h-4 w-4 text-slate-400 dark:text-[#9D9D9D] shrink-0" />
                        </button>

                        {openCatDropdown && (
                          <>
                            <div className="fixed inset-0 z-20" onClick={() => setOpenCatDropdown(false)} />
                            <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-white dark:bg-[#252526] shadow-xl py-1 z-30 divide-y divide-slate-50 dark:divide-[#333333]">
                              {categoriesList.map((c) => (
                                <div
                                  key={c.name}
                                  className={`group flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors ${
                                    categoryName === c.name ? "bg-slate-100 dark:bg-[#333333] font-bold text-slate-900 dark:text-white" : "text-slate-700 dark:text-[#E0E0E0]"
                                  }`}
                                  onClick={() => {
                                    setCategoryName(c.name);
                                    setCustomCatLetter(c.letter);
                                    setOpenCatDropdown(false);
                                  }}
                                >
                                  <span className="flex items-center gap-2 truncate pr-2">
                                    {categoryName === c.name && <Check className="h-4 w-4 text-slate-900 dark:text-white shrink-0" />}
                                    <span>
                                      {c.name} <span className="text-xs text-slate-400 dark:text-[#9D9D9D] font-mono">(Mã: {c.letter})</span>
                                    </span>
                                  </span>
                                  <div
                                    className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCategoryName(c.name);
                                        setEditCatName(c.name);
                                        setEditCatLetter(c.letter);
                                        setCatMode("EDIT");
                                        setOpenCatDropdown(false);
                                      }}
                                      className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#3C3C3C] rounded"
                                      title="Sửa chủng loại này"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (categoriesList.length <= 1) {
                                          alert("Phải giữ lại ít nhất 1 chủng loại sản phẩm trong danh sách!");
                                          return;
                                        }
                                        if (window.confirm(`Bạn có chắc muốn xóa chủng loại "${c.name}"?`)) {
                                          const nextList = categoriesList.filter((x) => x.name !== c.name);
                                          setCategoriesList(nextList);
                                          if (categoryName === c.name) {
                                            setCategoryName(nextList[0]?.name || "");
                                            setCustomCatLetter(nextList[0]?.letter || "A");
                                          }
                                        }
                                      }}
                                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 rounded"
                                      title="Xóa chủng loại này"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {catMode === "ADD" && (
                      <div className="space-y-1.5">
                        <Input
                          value={categoryName}
                          onChange={(e) => setCategoryName(e.target.value)}
                          placeholder="Tên chủng loại mới..."
                          className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={customCatLetter}
                            onChange={(e) => setCustomCatLetter(e.target.value.toUpperCase().slice(0, 1))}
                            placeholder="Mã (1 chữ cái)"
                            maxLength={1}
                            className="h-9 w-24 text-center font-mono font-bold uppercase text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                            required
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const trimmedName = categoryName.trim();
                              const trimmedLet = customCatLetter.trim().toUpperCase() || getRandomCapitalLetter();
                              if (trimmedName) {
                                setCategoriesList([...categoriesList, { name: trimmedName, letter: trimmedLet }]);
                                setCategoryName(trimmedName);
                              }
                              setCatMode("SELECT");
                            }}
                            className="h-9 text-xs px-3 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold ml-auto"
                          >
                            Thêm
                          </Button>
                        </div>
                      </div>
                    )}

                    {catMode === "EDIT" && (
                      <div className="space-y-1.5">
                        <Input
                          value={editCatName}
                          onChange={(e) => setEditCatName(e.target.value)}
                          placeholder="Tên chủng loại..."
                          className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={editCatLetter}
                            onChange={(e) => setEditCatLetter(e.target.value.toUpperCase().slice(0, 1))}
                            placeholder="Mã (1 chữ cái)"
                            maxLength={1}
                            className="h-9 w-24 text-center font-mono font-bold uppercase text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                            required
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const trimmedName = editCatName.trim();
                              const trimmedLet = editCatLetter.trim().toUpperCase() || getRandomCapitalLetter();
                              if (trimmedName) {
                                setCategoriesList(
                                  categoriesList.map((c) =>
                                    c.name === categoryName ? { name: trimmedName, letter: trimmedLet } : c
                                  )
                                );
                                setCategoryName(trimmedName);
                              }
                              setCatMode("SELECT");
                            }}
                            className="h-9 text-xs px-3 bg-amber-600 text-white font-bold ml-auto"
                          >
                            Cập nhật
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Material / Raw Ingredient */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider">
                        Chất liệu / Nguyên liệu *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (matMode === "SELECT") {
                            setCustomMatLetter(getRandomCapitalLetter());
                            setMatMode("ADD");
                          } else {
                            setMatMode("SELECT");
                          }
                        }}
                        className="text-xs text-slate-900 dark:text-white font-bold hover:underline"
                      >
                        {matMode === "SELECT" ? "+ Thêm mới" : "Hủy"}
                      </button>
                    </div>

                    {matMode === "SELECT" && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMatDropdown(!openMatDropdown)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#3C3C3C] bg-white dark:bg-[#2D2D30] text-sm font-medium flex items-center justify-between shadow-sm hover:border-slate-400 dark:hover:border-[#555555] focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/20 text-left"
                        >
                          <span className={subcategoryName ? "text-slate-900 dark:text-white font-semibold truncate pr-2" : "text-slate-400 dark:text-[#9D9D9D]"}>
                            {subcategoryName
                              ? `${subcategoryName} (Mã: ${materialsList.find((m) => m.name === subcategoryName)?.letter || customMatLetter})`
                              : "-- Chọn chất liệu --"}
                          </span>
                          <ChevronDown className="h-4 w-4 text-slate-400 dark:text-[#9D9D9D] shrink-0" />
                        </button>

                        {openMatDropdown && (
                          <>
                            <div className="fixed inset-0 z-20" onClick={() => setOpenMatDropdown(false)} />
                            <div className="absolute left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-white dark:bg-[#252526] shadow-xl py-1 z-30 divide-y divide-slate-50 dark:divide-[#333333]">
                              {materialsList.map((m) => (
                                <div
                                  key={m.name}
                                  className={`group flex items-center justify-between px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-[#2D2D30] transition-colors ${
                                    subcategoryName === m.name ? "bg-slate-100 dark:bg-[#333333] font-bold text-slate-900 dark:text-white" : "text-slate-700 dark:text-[#E0E0E0]"
                                  }`}
                                  onClick={() => {
                                    setSubcategoryName(m.name);
                                    setCustomMatLetter(m.letter);
                                    setOpenMatDropdown(false);
                                  }}
                                >
                                  <span className="flex items-center gap-2 truncate pr-2">
                                    {subcategoryName === m.name && <Check className="h-4 w-4 text-slate-900 dark:text-white shrink-0" />}
                                    <span>
                                      {m.name} <span className="text-xs text-slate-400 dark:text-[#9D9D9D] font-mono">(Mã: {m.letter})</span>
                                    </span>
                                  </span>
                                  <div
                                    className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSubcategoryName(m.name);
                                        setEditMatName(m.name);
                                        setEditMatLetter(m.letter);
                                        setMatMode("EDIT");
                                        setOpenMatDropdown(false);
                                      }}
                                      className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-[#3C3C3C] rounded"
                                      title="Sửa chất liệu này"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (materialsList.length <= 1) {
                                          alert("Phải giữ lại ít nhất 1 chất liệu / nguyên liệu trong danh sách!");
                                          return;
                                        }
                                        if (window.confirm(`Bạn có chắc muốn xóa chất liệu "${m.name}"?`)) {
                                          const nextList = materialsList.filter((x) => x.name !== m.name);
                                          setMaterialsList(nextList);
                                          if (subcategoryName === m.name) {
                                            setSubcategoryName(nextList[0]?.name || "");
                                            setCustomMatLetter(nextList[0]?.letter || "A");
                                          }
                                        }
                                      }}
                                      className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-950/40 rounded"
                                      title="Xóa chất liệu này"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {matMode === "ADD" && (
                      <div className="space-y-1.5">
                        <Input
                          value={subcategoryName}
                          onChange={(e) => setSubcategoryName(e.target.value)}
                          placeholder="Tên chất liệu / nguyên liệu mới..."
                          className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={customMatLetter}
                            onChange={(e) => setCustomMatLetter(e.target.value.toUpperCase().slice(0, 1))}
                            placeholder="Mã (1 chữ cái)"
                            maxLength={1}
                            className="h-9 w-24 text-center font-mono font-bold uppercase text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                            required
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const trimmedName = subcategoryName.trim();
                              const trimmedLet = customMatLetter.trim().toUpperCase() || getRandomCapitalLetter();
                              if (trimmedName) {
                                setMaterialsList([...materialsList, { name: trimmedName, letter: trimmedLet }]);
                                setSubcategoryName(trimmedName);
                              }
                              setMatMode("SELECT");
                            }}
                            className="h-9 text-xs px-3 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold ml-auto"
                          >
                            Thêm
                          </Button>
                        </div>
                      </div>
                    )}

                    {matMode === "EDIT" && (
                      <div className="space-y-1.5">
                        <Input
                          value={editMatName}
                          onChange={(e) => setEditMatName(e.target.value)}
                          placeholder="Tên chất liệu / nguyên liệu..."
                          className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          <Input
                            value={editMatLetter}
                            onChange={(e) => setEditMatLetter(e.target.value.toUpperCase().slice(0, 1))}
                            placeholder="Mã (1 chữ cái)"
                            maxLength={1}
                            className="h-9 w-24 text-center font-mono font-bold uppercase text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                            required
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const trimmedName = editMatName.trim();
                              const trimmedLet = editMatLetter.trim().toUpperCase() || getRandomCapitalLetter();
                              if (trimmedName) {
                                setMaterialsList(
                                  materialsList.map((m) =>
                                    m.name === subcategoryName ? { name: trimmedName, letter: trimmedLet } : m
                                  )
                                );
                                setSubcategoryName(trimmedName);
                              }
                              setMatMode("SELECT");
                            }}
                            className="h-9 text-xs px-3 bg-amber-600 text-white font-bold ml-auto"
                          >
                            Cập nhật
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Thiết lập Giá Vốn & Giá Bán (Tự nhập hoặc Để hệ thống tự tính từ NSX) */}
                <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#202024] border border-slate-200 dark:border-[#3C3C3C]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800 dark:text-[#E0E0E0] uppercase tracking-wider flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-amber-500" /> Thiết lập giá sản phẩm
                    </label>
                    <div className="inline-flex rounded-lg p-0.5 bg-slate-200 dark:bg-[#2D2D30] text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setAddPricingMode("MANUAL")}
                        className={cn(
                          "px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5",
                          addPricingMode === "MANUAL"
                            ? "bg-white dark:bg-[#1E1E1E] text-slate-900 dark:text-white shadow-xs font-bold"
                            : "text-slate-600 dark:text-[#9D9D9D] hover:text-slate-900 dark:hover:text-white"
                        )}
                      >
                        <Pencil className="h-3 w-3" /> Tự nhập giá ngay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddPricingMode("AUTO_FROM_PO");
                          setCostPrice("0");
                          setSellingPrice("0");
                        }}
                        className={cn(
                          "px-2.5 py-1 rounded-md transition-all flex items-center gap-1.5",
                          addPricingMode === "AUTO_FROM_PO"
                            ? "bg-amber-500 text-slate-950 shadow-xs font-bold"
                            : "text-slate-600 dark:text-[#9D9D9D] hover:text-slate-900 dark:hover:text-white"
                        )}
                      >
                        <Sparkles className="h-3 w-3" /> Tự động tính từ đơn NSX
                      </button>
                    </div>
                  </div>

                  {addPricingMode === "MANUAL" ? (
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                            Giá nhập cơ sở (VNĐ)
                          </label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={formatThousandDots(costPrice)}
                            onChange={(e) => setCostPrice(parseThousandDots(e.target.value))}
                            placeholder="0"
                            className="h-10 text-sm font-medium dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D] font-mono"
                          />
                          <p className="text-[11px] text-slate-500 dark:text-[#9D9D9D] mt-1">
                            Nhập giá vốn dự kiến để hệ thống tự tính giá bán các kênh ngay cả khi chưa nhập kho.
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                            Giá bán chính thức (VNĐ)
                          </label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={formatThousandDots(sellingPrice)}
                            onChange={(e) => setSellingPrice(parseThousandDots(e.target.value))}
                            placeholder="Để trống nếu dùng giá gợi ý bên dưới"
                            className="h-10 text-sm font-medium dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D] font-mono"
                          />
                          <p className="text-[11px] text-slate-500 dark:text-[#9D9D9D] mt-1">
                            Có thể bấm chọn nhanh mức giá gợi ý theo kênh ở bên dưới.
                          </p>
                        </div>
                      </div>

                      {addEstimatedPricing.baseCost > 0 && (
                        <div className="p-3 rounded-xl bg-white dark:bg-[#18181B] border border-indigo-200/80 dark:border-indigo-800/50 space-y-2.5 shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-neutral-800 pb-2">
                            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                              <Calculator className="h-3.5 w-3.5 text-indigo-500" />
                              Bảng tính giá bán tự động các kênh (từ giá nhập dự kiến {addEstimatedPricing.baseCost.toLocaleString("vi-VN")} ₫)
                            </span>
                            <div className="flex items-center gap-1.5 text-xs">
                              <span className="text-slate-500 dark:text-neutral-400 font-medium">Lợi nhuận kỳ vọng:</span>
                              <div className="relative w-20">
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  value={addTargetMarginStr}
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^\d.]/g, "");
                                    setAddTargetMarginStr(raw);
                                    const num = parseFloat(raw);
                                    if (!isNaN(num) && num > 0) {
                                      setAddTargetMargin(Math.min(85, Math.max(1, num)) / 100);
                                    }
                                  }}
                                  onBlur={() => {
                                    const num = parseFloat(addTargetMarginStr);
                                    const clamped = isNaN(num) || num <= 0 ? 30 : Math.min(85, Math.max(5, Math.round(num)));
                                    setAddTargetMarginStr(String(clamped));
                                    setAddTargetMargin(clamped / 100);
                                  }}
                                  placeholder="30"
                                  className="h-7 text-xs font-mono font-bold pr-5 text-right dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                                />
                                <span className="absolute right-1.5 top-1.5 text-[11px] font-bold text-slate-400">%</span>
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-col justify-between gap-1.5">
                              <div>
                                <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 block">
                                  🏪 Cửa hàng (POS) & Web (+{channelFeeSummary.posTaxPercent}% thuế)
                                </span>
                                <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400">
                                  {addEstimatedPricing.suggestedPosPrice.toLocaleString("vi-VN")} ₫
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-neutral-400 block">
                                  Đã gồm thuế {channelFeeSummary.posTaxPercent}%{unitFixedCost > 0 ? ` & +${unitFixedCost.toLocaleString("vi-VN")}đ phí cố định/cái` : ""}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSellingPrice(String(addEstimatedPricing.suggestedPosPrice))}
                                className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                              >
                                <Check className="h-3 w-3" /> Dùng làm giá bán chính
                              </button>
                            </div>

                            <div className="p-2.5 rounded-lg bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/50 flex flex-col justify-between gap-1.5">
                              <div>
                                <span className="text-[11px] font-semibold text-orange-800 dark:text-orange-300 block">
                                  🛒 Sàn Shopee (+{channelFeeSummary.shopeePercent}% phí)
                                </span>
                                <span className="text-sm font-black font-mono text-orange-700 dark:text-orange-400">
                                  {addEstimatedPricing.suggestedShopeePrice.toLocaleString("vi-VN")} ₫
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-neutral-400 block">
                                  Đã bù phí sàn, thuế & PiShip
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSellingPrice(String(addEstimatedPricing.suggestedShopeePrice))}
                                className="w-full py-1 px-2 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                              >
                                <Check className="h-3 w-3" /> Dùng giá Shopee
                              </button>
                            </div>

                            <div className="p-2.5 rounded-lg bg-slate-100/80 dark:bg-[#252529] border border-slate-200 dark:border-neutral-700 flex flex-col justify-between gap-1.5">
                              <div>
                                <span className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block">
                                  🎵 TikTok Shop (+{channelFeeSummary.tiktokPercent}% phí)
                                </span>
                                <span className="text-sm font-black font-mono text-slate-900 dark:text-white">
                                  {addEstimatedPricing.suggestedTiktokPrice.toLocaleString("vi-VN")} ₫
                                </span>
                                <span className="text-[10px] text-slate-500 dark:text-neutral-400 block">
                                  Đã bù phí sàn & thuế TMĐT
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSellingPrice(String(addEstimatedPricing.suggestedTiktokPrice))}
                                className="w-full py-1 px-2 rounded bg-slate-800 hover:bg-slate-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                              >
                                <Check className="h-3 w-3" /> Dùng giá TikTok
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                      <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="font-bold text-amber-800 dark:text-amber-300">
                          Chưa định giá - Hệ thống sẽ tự động tính từ đợt nhập NSX đầu tiên
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-[#CCCCCC]">
                          Bạn không cần nhập giá bây giờ. Khi bạn tạo <strong>Phiếu đặt NSX (nhập hàng)</strong> cho sản phẩm này, hệ thống sẽ tự động tính toán Giá vốn bình quân và đưa ra Giá bán gợi ý tối ưu (kèm chi phí mặt bằng, nhân sự, kho bãi) để bạn 1-click áp dụng tại Tab Sản phẩm.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Dynamic Classification Groups Section (Tối đa 3 nhóm phân loại, không giới hạn lựa chọn con) */}
                <div className="space-y-4 border-t border-slate-100 dark:border-[#333333] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-slate-800 dark:text-neutral-200" />
                      <label className="text-xs font-bold text-slate-800 dark:text-[#E0E0E0] uppercase tracking-wider">
                        Nhóm phân loại sản phẩm ({classificationGroups.length}/3 nhóm)
                      </label>
                    </div>

                    {classificationGroups.length < 3 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleAddClassificationGroup}
                        className="h-7 text-xs font-semibold gap-1 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#37373D]"
                      >
                        <Plus className="h-3.5 w-3.5 text-emerald-500" />
                        Thêm nhóm phân loại
                      </Button>
                    )}
                  </div>

                  {/* Classification Groups List */}
                  <div className="space-y-3.5">
                    {classificationGroups.map((group, groupIdx) => (
                      <div
                        key={group.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-slate-50/60 dark:bg-[#202022] space-y-3"
                      >
                        {/* Group Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-[#2D2D30] text-slate-700 dark:text-[#E0E0E0] shrink-0 font-mono">
                              Nhóm {groupIdx + 1}
                            </span>
                            <Input
                              value={group.name}
                              onChange={(e) => handleUpdateGroupName(group.id, e.target.value)}
                              placeholder="Tên nhóm (Màu sắc, Size, Chất liệu...)"
                              className="h-7 text-xs font-semibold max-w-[200px] dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                            />
                            <span className="text-[11px] text-slate-500 dark:text-[#888888]">
                              ({group.options.length} đã chọn)
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Input
                              value={group.inputVal}
                              onChange={(e) => handleUpdateGroupInputVal(group.id, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddChipToGroup(group.id);
                                }
                              }}
                              placeholder={`+ Nhập ${group.name.toLowerCase() || "phân loại"}...`}
                              className="h-7 text-xs w-32 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleAddChipToGroup(group.id)}
                              className="h-7 text-xs px-2.5 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]"
                            >
                              Thêm
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => handleRemoveClassificationGroup(group.id)}
                              className="h-7 w-7 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                              title="Xóa nhóm phân loại này"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        {/* Chips List */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {group.options.map((opt) => (
                            <div
                              key={opt}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-black border border-slate-900 dark:border-white shadow-sm"
                            >
                              <span>{opt}</span>
                              <div className="flex items-center gap-0.5 ml-1 border-l pl-1 border-slate-700 dark:border-neutral-300">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleEditChip(group.id, opt);
                                  }}
                                  className="p-0.5 text-slate-300 hover:text-white dark:text-neutral-600 dark:hover:text-black rounded"
                                  title="Sửa tên phân loại"
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteChip(group.id, opt);
                                  }}
                                  className="p-0.5 text-slate-300 hover:text-rose-400 dark:text-neutral-600 dark:hover:text-rose-600 rounded"
                                  title="Xóa phân loại này"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                          {group.options.length === 0 && (
                            <span className="text-[11px] text-slate-400 dark:text-neutral-500 italic py-1">
                              Chưa có phân loại nào. Nhập tên vào ô trên và bấm Thêm hoặc nhấn Enter.
                            </span>
                          )}
                        </div>
                      </div>
                    ))}

                    {classificationGroups.length === 0 && (
                      <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-[#3C3C3C] text-center text-xs text-slate-500 dark:text-[#9D9D9D] flex flex-col items-center justify-center gap-2">
                        <Layers className="h-6 w-6 text-slate-400 stroke-1" />
                        <p>
                          Sản phẩm này là <strong>Sản phẩm đơn (Không có biến thể)</strong>.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleAddClassificationGroup}
                          className="h-7 text-xs font-semibold gap-1 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#37373D] mt-1"
                        >
                          <Plus className="h-3.5 w-3.5 text-emerald-500" />
                          Thêm nhóm phân loại
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Variant Preview Table */}
                  {previewData.previewVariants && previewData.previewVariants.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#333333] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800 dark:text-[#E0E0E0] uppercase tracking-wider flex items-center gap-1.5">
                          <Eye className="h-3.5 w-3.5 text-blue-500" /> Bảng xem trước biến thể SKU ({previewData.previewVariants.length} mã)
                        </span>
                        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-[#9D9D9D]">
                          {addPricingMode === "MANUAL" && previewData.previewVariants.length > 1 && (
                            <span className="text-indigo-600 dark:text-indigo-300 font-medium">
                              💡 Nhập giá riêng cho từng phân loại (hoặc để trống để lấy theo giá chung)
                            </span>
                          )}
                          <span>
                            Độ dài SKU: <strong className="text-slate-900 dark:text-white">{previewData.skuLength} ký tự</strong>
                          </span>
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto hover-scrollbars rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1E1E1E]">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-[#252526] text-slate-600 dark:text-[#AAAAAA] sticky top-0 border-b border-slate-200 dark:border-[#333333] z-10">
                            <tr>
                              <th className="px-3 py-2 font-semibold">Tổ hợp phân loại</th>
                              <th className="px-3 py-2 font-semibold">Mã SKU</th>
                              {addPricingMode === "MANUAL" && previewData.previewVariants.length > 1 ? (
                                <>
                                  <th className="px-3 py-2 font-semibold w-40">Giá nhập riêng (VNĐ)</th>
                                  <th className="px-3 py-2 font-semibold w-48">Giá bán riêng / Gợi ý</th>
                                </>
                              ) : (
                                <th className="px-3 py-2 font-semibold text-right">Độ dài</th>
                              )}
                              <th className="px-3 py-2 font-semibold text-right">Mã vạch Barcode</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                            {previewData.previewVariants.map((v, i) => {
                              const vpEntry = addVariantPrices[v.combinationName] || { costPrice: "", sellingPrice: "" };
                              const effectiveCostNum =
                                vpEntry.costPrice !== "" ? parseFloat(vpEntry.costPrice) || 0 : parseFloat(costPrice) || 0;
                              const vEst = computeEstimatedChannelPricing(effectiveCostNum, addTargetMargin);
                              const defaultSellDisplay =
                                vpEntry.costPrice !== ""
                                  ? String(vEst.suggestedPosPrice || 0)
                                  : sellingPrice || (vEst.suggestedPosPrice ? String(vEst.suggestedPosPrice) : "0");

                              return (
                                <tr key={i} className="hover:bg-slate-50 dark:hover:bg-[#252526]">
                                  <td className="px-3 py-2 font-medium text-slate-800 dark:text-white">
                                    {v.combinationName || "Sản phẩm đơn"}
                                  </td>
                                  <td className="px-3 py-2 font-mono font-bold text-amber-600 dark:text-amber-400">
                                    {v.sku}
                                  </td>
                                  {addPricingMode === "MANUAL" && previewData.previewVariants.length > 1 ? (
                                    <>
                                      <td className="px-3 py-1.5">
                                        <Input
                                          type="text"
                                          inputMode="numeric"
                                          value={formatThousandDots(vpEntry.costPrice)}
                                          onChange={(e) => {
                                            const rawCost = parseThousandDots(e.target.value);
                                            const newCostNum = parseFloat(rawCost) || 0;
                                            const newEst = computeEstimatedChannelPricing(newCostNum, addTargetMargin);
                                            setAddVariantPrices((prev) => {
                                              const cur = prev[v.combinationName] || { costPrice: "", sellingPrice: "", isAutoSelling: true };
                                              const shouldAutoSell = cur.isAutoSelling !== false || cur.sellingPrice === "";
                                              return {
                                                ...prev,
                                                [v.combinationName]: {
                                                  costPrice: rawCost,
                                                  sellingPrice:
                                                    rawCost === ""
                                                      ? cur.isAutoSelling !== false
                                                        ? ""
                                                        : cur.sellingPrice
                                                      : shouldAutoSell && newEst.suggestedPosPrice > 0
                                                      ? String(newEst.suggestedPosPrice)
                                                      : cur.sellingPrice,
                                                  isAutoSelling: shouldAutoSell,
                                                },
                                              };
                                            });
                                          }}
                                          placeholder={costPrice ? `Chung: ${formatThousandDots(costPrice)}` : "0"}
                                          className="h-7 text-xs font-mono px-2 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                                        />
                                      </td>
                                      <td className="px-3 py-1.5">
                                        <div className="space-y-1">
                                          <Input
                                            type="text"
                                            inputMode="numeric"
                                            value={formatThousandDots(vpEntry.sellingPrice)}
                                            onChange={(e) => {
                                              const rawSell = parseThousandDots(e.target.value);
                                              setAddVariantPrices((prev) => {
                                                const cur = prev[v.combinationName] || { costPrice: "", sellingPrice: "" };
                                                return {
                                                  ...prev,
                                                  [v.combinationName]: {
                                                    ...cur,
                                                    sellingPrice: rawSell,
                                                    isAutoSelling: rawSell === "",
                                                  },
                                                };
                                              });
                                            }}
                                            placeholder={defaultSellDisplay && defaultSellDisplay !== "0" ? `Gợi ý: ${formatThousandDots(defaultSellDisplay)}` : "0"}
                                            className="h-7 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 px-2 dark:bg-[#2D2D30] dark:border-[#3C3C3C]"
                                          />
                                          {vEst.suggestedPosPrice > 0 && (
                                            <div className="flex items-center justify-between gap-1 text-[10px]">
                                              <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                                                POS: {vEst.suggestedPosPrice.toLocaleString("vi-VN")}đ • Sàn: {vEst.suggestedShopeePrice.toLocaleString("vi-VN")}đ
                                              </span>
                                              {vpEntry.sellingPrice !== String(vEst.suggestedPosPrice) && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setAddVariantPrices((prev) => ({
                                                      ...prev,
                                                      [v.combinationName]: {
                                                        ...(prev[v.combinationName] || { costPrice: vpEntry.costPrice }),
                                                        sellingPrice: String(vEst.suggestedPosPrice),
                                                        isAutoSelling: true,
                                                      },
                                                    }))
                                                  }
                                                  className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold shrink-0"
                                                >
                                                  Áp dụng
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </>
                                  ) : (
                                    <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-500 dark:text-[#888888]">
                                      {v.sku.length} ký tự
                                    </td>
                                  )}
                                  <td className="px-3 py-2 text-right font-mono text-slate-600 dark:text-[#CCCCCC]">
                                    {v.barcode}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer Bar */}
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-[#333333] bg-slate-50/50 dark:bg-[#1E1E1E] shrink-0">
                <Button type="button" variant="outline" onClick={() => setShowAddModal(false)} className="text-slate-600 dark:text-[#E0E0E0] dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:hover:bg-[#37373D]">
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold px-5 shadow-lg"
                >
                  {isSubmitting ? "Đang lưu..." : "Lưu Sản Phẩm & Sinh SKU"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm / Sửa Nhà sản xuất (NSX) */}
      {showMfrModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#252526] dark:border dark:border-[#333333] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-[#333333] bg-slate-50/50 dark:bg-[#1E1E1E]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-black">
                  <Building2 className="h-4 w-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingMfr ? "Sửa Nhà sản xuất" : "Thêm Nhà sản xuất mới"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMfrModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2D2D30]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddManufacturer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                  Tên Nhà sản xuất (Xưởng may) *
                </label>
                <Input
                  value={mfrName}
                  onChange={(e) => setMfrName(e.target.value)}
                  placeholder="Ví dụ: Xưởng may Thanh Nam"
                  className="h-10 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  required
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    Mã NSX (3 chữ số)
                  </label>
                  <Input
                    value={mfrCode}
                    onChange={(e) => setMfrCode(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    placeholder="VD: 893 (để trống tự sinh)"
                    maxLength={3}
                    className="h-10 text-sm font-mono dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider">
                      Quốc gia / Xuất xứ *
                    </label>
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                      ISO: {getCountryIsoCode(mfrCountry)}
                    </span>
                  </div>
                  <Input
                    value={mfrCountry}
                    onChange={(e) => setMfrCountry(e.target.value)}
                    placeholder="VD: Việt Nam, Trung Quốc..."
                    className="h-10 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                    required
                  />
                </div>
              </div>

              {/* Quick Country Presets + Origin Batch Preview */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {["Việt Nam", "Trung Quốc", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Mỹ"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setMfrCountry(c)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                        mfrCountry === c
                          ? "bg-slate-900 dark:bg-white text-white dark:text-black border-slate-900 dark:border-white font-bold"
                          : "bg-slate-50 dark:bg-[#2D2D30] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-[#3C3C3C] hover:bg-slate-100 dark:hover:bg-[#37373D]"
                      }`}
                    >
                      {c} ({getCountryIsoCode(c)})
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#9D9D9D]">
                  Mã Lô/Xuất xứ khi nhập hàng sẽ có dạng{" "}
                  <strong className="font-mono text-indigo-600 dark:text-indigo-400">
                    {getCountryIsoCode(mfrCountry)}-{(mfrCode || "893").padStart(3, "0")}-01
                  </strong>
                  . Không làm thay đổi Barcode bán lẻ cố định của sản phẩm.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    Số điện thoại
                  </label>
                  <Input
                    value={mfrPhone}
                    onChange={(e) => setMfrPhone(e.target.value)}
                    placeholder="090..."
                    className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    Mã số thuế
                  </label>
                  <Input
                    value={mfrTaxId}
                    onChange={(e) => setMfrTaxId(e.target.value)}
                    placeholder="MST..."
                    className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                  Địa chỉ xưởng / trụ sở
                </label>
                <Input
                  value={mfrAddress}
                  onChange={(e) => setMfrAddress(e.target.value)}
                  placeholder="Địa chỉ..."
                  className="h-9 text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#333333]">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowMfrModal(false)}
                  className="text-xs h-9 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]"
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={isMfrSubmitting}
                  className="text-xs h-9 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold"
                >
                  {isMfrSubmitting ? "Đang lưu..." : editingMfr ? "Cập nhật" : "Tạo Nhà sản xuất"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Quản lý Danh sách Nhà sản xuất (NSX) */}
      {showMfrListModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#252526] dark:border dark:border-[#333333] rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh] overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-[#333333] bg-slate-50/50 dark:bg-[#1E1E1E] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-black shadow-md">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Quản lý Nhà sản xuất / Xưởng may
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#2D2D30] text-slate-900 dark:text-white border border-slate-200 dark:border-[#3C3C3C] font-semibold">
                      {manufacturers.length} NSX
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#9D9D9D]">Khai báo xưởng may, nhà cung ứng & xuất xứ cho Mã Lô nhập hàng ([Quốc gia]-[Mã NSX]-[Đợt])</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingMfr(null);
                    setMfrName("");
                    setMfrCode("");
                    setMfrCountry("Việt Nam");
                    setMfrAddress("");
                    setMfrPhone("");
                    setMfrTaxId("");
                    setShowMfrModal(true);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-bold shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Thêm NSX mới
                </Button>
                <button
                  onClick={() => setShowMfrListModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#2D2D30] transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: Table of Manufacturers */}
            <div className="p-6 overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-[#333333]">
              {manufacturers.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="inline-flex p-3 rounded-2xl bg-slate-100 dark:bg-[#2D2D30] text-slate-900 dark:text-white mb-3">
                    <Building2 className="h-8 w-8 stroke-[1.5]" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-[#E0E0E0]">Chưa có Nhà sản xuất nào</p>
                  <p className="text-xs text-slate-400 dark:text-[#9D9D9D] mt-1 max-w-xs mx-auto">
                    Thêm các xưởng may hoặc đối tác sản xuất để quản lý đơn đặt hàng và Mã Lô/Xuất xứ.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingMfr(null);
                      setMfrName("");
                      setMfrCode("");
                      setMfrCountry("Việt Nam");
                      setMfrAddress("");
                      setMfrPhone("");
                      setMfrTaxId("");
                      setShowMfrModal(true);
                    }}
                    className="mt-4 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-bold"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Thêm Nhà sản xuất đầu tiên
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#3C3C3C]">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-[#1E1E1E] border-b dark:border-[#3C3C3C] text-slate-600 dark:text-[#E0E0E0] uppercase font-bold">
                        <th className="px-4 py-3">Mã NSX & Xuất xứ</th>
                        <th className="px-4 py-3">Tên Nhà sản xuất / Xưởng</th>
                        <th className="px-4 py-3">Điện thoại</th>
                        <th className="px-4 py-3">Địa chỉ / MST</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#333333]">
                      {manufacturers.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/80 dark:hover:bg-[#2D2D30] transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 px-2 py-0.5 rounded text-[11px]">
                                {getCountryIsoCode(m.country)}-{m.code}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-[#9D9D9D] mt-0.5">
                              {m.country || "Việt Nam"}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                            {m.name}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-[#CCCCCC]">
                            {m.phone || <span className="text-slate-400 dark:text-[#9D9D9D] italic">--</span>}
                          </td>
                          <td className="px-4 py-3 text-slate-500 dark:text-[#9D9D9D]">
                            <div>{m.address || <span className="text-slate-400 dark:text-[#9D9D9D] italic">Chưa có địa chỉ</span>}</div>
                            {m.taxId && <div className="text-[10px] text-slate-400 dark:text-[#9D9D9D]">MST: {m.taxId}</div>}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingMfr(m);
                                  setMfrName(m.name);
                                  setMfrCode(m.code);
                                  setMfrCountry(m.country || "Việt Nam");
                                  setMfrAddress(m.address || "");
                                  setMfrPhone(m.phone || "");
                                  setMfrTaxId(m.taxId || "");
                                  setShowMfrModal(true);
                                }}
                                className="h-7 text-[11px] px-2 text-slate-700 dark:text-[#E0E0E0] hover:text-slate-900 dark:hover:text-white border-slate-200 dark:border-[#3C3C3C] dark:bg-[#2D2D30] dark:hover:bg-[#37373D]"
                              >
                                <Pencil className="h-3 w-3 mr-1" /> Sửa
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: `Xóa Nhà sản xuất "${m.name}"?`,
                                    description: `Bạn có chắc muốn xóa NSX "${m.name}" (Mã: ${m.code})? Các sản phẩm liên kết với NSX này sẽ được chuyển về trạng thái không thuộc NSX nào.`,
                                    confirmLabel: "Xóa",
                                    cancelLabel: "Hủy",
                                    tone: "destructive",
                                  });
                                  if (ok) {
                                    try {
                                      const res = await fetch(`/api/manufacturers/${m.id}`, { method: "DELETE" });
                                      if (!res.ok) throw new Error("Lỗi xóa NSX");
                                      notify({ tone: "success", title: "Đã xóa NSX", body: `Đã xóa "${m.name}"` });
                                      mutate();
                                    } catch (e: any) {
                                      notify({ tone: "error", title: "Lỗi", body: e.message });
                                    }
                                  }
                                }}
                                className="h-7 text-[11px] px-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 dark:bg-rose-950/20"
                              >
                                <Trash2 className="h-3 w-3 mr-1" /> Xóa
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end px-6 py-3 border-t border-slate-100 dark:border-[#333333] bg-slate-50/50 dark:bg-[#1E1E1E] shrink-0">
              <Button variant="outline" size="sm" onClick={() => setShowMfrListModal(false)} className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]">
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Sửa Dòng Sản Phẩm / SKU (editingGroup) */}
      {editingGroup && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#252526] dark:border dark:border-[#333333] rounded-2xl shadow-2xl max-w-xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b dark:border-[#333333] pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Pencil className="h-5 w-5 text-slate-900 dark:text-white" /> Sửa Dòng Sản Phẩm & SKU
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#9D9D9D] font-mono">Mã SKU: {editingGroup.baseSku}</p>
              </div>
              <button onClick={() => setEditingGroup(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGroupEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">Tên sản phẩm *</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">Thương hiệu (Brand)</label>
                  <Input
                    value={editBrandName}
                    onChange={(e) => setEditBrandName(e.target.value)}
                    placeholder="VD: Dakblancy"
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">Đơn vị tính</label>
                  <Input
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-slate-700 dark:text-[#CCCCCC]" /> Bộ sưu tập / Mùa vụ
                </label>
                <Select
                  value={editCollectionId}
                  onChange={(e) => setEditCollectionId(e.target.value)}
                  className="w-full text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                >
                  <option value="">-- Không thuộc BST nào --</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      [{col.code}] {col.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    {editingGroup.tier1Label} (phân cách bởi dấu phẩy)
                  </label>
                  <Input
                    value={editColorsInput}
                    onChange={(e) => setEditColorsInput(e.target.value)}
                    placeholder={`Nhập ${editingGroup.tier1Label.toLowerCase()}...`}
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    {editingGroup.tier2Label} (phân cách bởi dấu phẩy)
                  </label>
                  <Input
                    value={editSizesInput}
                    onChange={(e) => setEditSizesInput(e.target.value)}
                    placeholder={`Nhập ${editingGroup.tier2Label.toLowerCase()}...`}
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                      Giá nhập cơ sở chung (VNĐ)
                    </label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandDots(editCostPrice)}
                      onChange={(e) => {
                        const rawCost = parseThousandDots(e.target.value);
                        const prevCostNum = parseFloat(editCostPrice) || 0;
                        const prevEst = computeEstimatedChannelPricing(prevCostNum, editTargetMargin);
                        const newCostNum = parseFloat(rawCost) || 0;
                        const newEst = computeEstimatedChannelPricing(newCostNum, editTargetMargin);

                        setEditCostPrice(rawCost);
                        if (
                          newEst.suggestedPosPrice > 0 &&
                          (editSellingPrice === "" ||
                            editSellingPrice === "0" ||
                            editSellingPrice === String(prevEst.suggestedPosPrice))
                        ) {
                          setEditSellingPrice(String(newEst.suggestedPosPrice));
                        }
                        if (editingGroup && editingGroup.variants.length > 0) {
                          setEditVariantPrices((prev) => {
                            const next = { ...prev };
                            for (const v of editingGroup.variants) {
                              const cur = next[v.id] || {
                                costPrice: String(v.costPrice || 0),
                                sellingPrice: String(v.sellingPrice || 0),
                              };
                              // Only auto-sync variants whose cost matched the previous common cost (or 0)
                              if (cur.costPrice === editCostPrice || cur.costPrice === "0" || cur.costPrice === "") {
                                next[v.id] = {
                                  costPrice: rawCost,
                                  sellingPrice:
                                    newEst.suggestedPosPrice > 0 &&
                                    (cur.sellingPrice === "" ||
                                      cur.sellingPrice === "0" ||
                                      cur.sellingPrice === String(prevEst.suggestedPosPrice) ||
                                      cur.sellingPrice === editSellingPrice)
                                      ? String(newEst.suggestedPosPrice)
                                      : cur.sellingPrice,
                                };
                              }
                            }
                            return next;
                          });
                        }
                      }}
                      placeholder="0"
                      className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                      Giá bán chính thức chung (VNĐ)
                    </label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandDots(editSellingPrice)}
                      onChange={(e) => {
                        const rawSell = parseThousandDots(e.target.value);
                        const prevSell = editSellingPrice;
                        setEditSellingPrice(rawSell);
                        if (editingGroup && editingGroup.variants.length > 0) {
                          setEditVariantPrices((prev) => {
                            const next = { ...prev };
                            for (const v of editingGroup.variants) {
                              const cur = next[v.id] || {
                                costPrice: String(v.costPrice || 0),
                                sellingPrice: String(v.sellingPrice || 0),
                              };
                              if (cur.sellingPrice === prevSell || cur.sellingPrice === "0" || cur.sellingPrice === "") {
                                next[v.id] = { ...cur, sellingPrice: rawSell };
                              }
                            }
                            return next;
                          });
                        }
                      }}
                      placeholder="0"
                      className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white font-mono"
                    />
                  </div>
                </div>

                {editEstimatedPricing.baseCost > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#1E1E22] border border-indigo-200/80 dark:border-indigo-800/50 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-2">
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                        <Calculator className="h-3.5 w-3.5 text-indigo-500" />
                        Giá bán tự động các kênh (từ giá nhập {editEstimatedPricing.baseCost.toLocaleString("vi-VN")} ₫)
                      </span>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-500 dark:text-neutral-400 font-medium">Lợi nhuận kỳ vọng:</span>
                        <div className="relative w-20">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={editTargetMarginStr}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/[^\d.]/g, "");
                              setEditTargetMarginStr(raw);
                              const num = parseFloat(raw);
                              if (!isNaN(num) && num > 0) {
                                setEditTargetMargin(Math.min(85, Math.max(1, num)) / 100);
                              }
                            }}
                            onBlur={() => {
                              const num = parseFloat(editTargetMarginStr);
                              const clamped = isNaN(num) || num <= 0 ? 30 : Math.min(85, Math.max(5, Math.round(num)));
                              setEditTargetMarginStr(String(clamped));
                              setEditTargetMargin(clamped / 100);
                            }}
                            placeholder="30"
                            className="h-7 text-xs font-mono font-bold pr-5 text-right bg-white dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                          />
                          <span className="absolute right-1.5 top-1.5 text-[11px] font-bold text-slate-400">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 block">
                            🏪 POS & Web (+{channelFeeSummary.posTaxPercent}% thuế)
                          </span>
                          <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400">
                            {editEstimatedPricing.suggestedPosPrice.toLocaleString("vi-VN")} ₫
                          </span>
                          {unitFixedCost > 0 && (
                            <span className="text-[10px] text-slate-500 dark:text-neutral-400 block">
                              (+{unitFixedCost.toLocaleString("vi-VN")}đ phí cố định/cái)
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditSellingPrice(String(editEstimatedPricing.suggestedPosPrice));
                            if (editingGroup && editingGroup.variants.length > 0) {
                              setEditVariantPrices((prev) => {
                                const next = { ...prev };
                                for (const v of editingGroup.variants) {
                                  const cur = next[v.id] || {
                                    costPrice: String(v.costPrice || 0),
                                    sellingPrice: String(v.sellingPrice || 0),
                                  };
                                  const vEst = computeEstimatedChannelPricing(parseFloat(cur.costPrice) || 0, editTargetMargin);
                                  next[v.id] = {
                                    ...cur,
                                    sellingPrice: String(vEst.suggestedPosPrice || editEstimatedPricing.suggestedPosPrice),
                                  };
                                }
                                return next;
                              });
                            }
                          }}
                          className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá POS/Web
                        </button>
                      </div>

                      <div className="p-2 rounded-lg bg-orange-50/80 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/50 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-orange-800 dark:text-orange-300 block">
                            🛒 Sàn Shopee
                          </span>
                          <span className="text-sm font-black font-mono text-orange-700 dark:text-orange-400">
                            {editEstimatedPricing.suggestedShopeePrice.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditSellingPrice(String(editEstimatedPricing.suggestedShopeePrice));
                            if (editingGroup && editingGroup.variants.length > 0) {
                              setEditVariantPrices((prev) => {
                                const next = { ...prev };
                                for (const v of editingGroup.variants) {
                                  const cur = next[v.id] || {
                                    costPrice: String(v.costPrice || 0),
                                    sellingPrice: String(v.sellingPrice || 0),
                                  };
                                  const vEst = computeEstimatedChannelPricing(parseFloat(cur.costPrice) || 0, editTargetMargin);
                                  next[v.id] = {
                                    ...cur,
                                    sellingPrice: String(vEst.suggestedShopeePrice || editEstimatedPricing.suggestedShopeePrice),
                                  };
                                }
                                return next;
                              });
                            }
                          }}
                          className="w-full py-1 px-2 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá Shopee
                        </button>
                      </div>

                      <div className="p-2 rounded-lg bg-white dark:bg-[#252529] border border-slate-200 dark:border-neutral-700 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block">
                            🎵 TikTok Shop
                          </span>
                          <span className="text-sm font-black font-mono text-slate-900 dark:text-white">
                            {editEstimatedPricing.suggestedTiktokPrice.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditSellingPrice(String(editEstimatedPricing.suggestedTiktokPrice));
                            if (editingGroup && editingGroup.variants.length > 0) {
                              setEditVariantPrices((prev) => {
                                const next = { ...prev };
                                for (const v of editingGroup.variants) {
                                  const cur = next[v.id] || {
                                    costPrice: String(v.costPrice || 0),
                                    sellingPrice: String(v.sellingPrice || 0),
                                  };
                                  const vEst = computeEstimatedChannelPricing(parseFloat(cur.costPrice) || 0, editTargetMargin);
                                  next[v.id] = {
                                    ...cur,
                                    sellingPrice: String(vEst.suggestedTiktokPrice || editEstimatedPricing.suggestedTiktokPrice),
                                  };
                                }
                                return next;
                              });
                            }
                          }}
                          className="w-full py-1 px-2 rounded bg-slate-800 hover:bg-slate-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá TikTok
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bảng thiết lập Giá nhập & Giá bán riêng cho từng phân loại trong cụm */}
                {editingGroup.variants.length > 1 && (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-[#3C3C3C] bg-slate-50/60 dark:bg-[#1E1E22] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-[#E0E0E0] uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5 text-indigo-500" />
                        Giá nhập & Giá bán riêng theo từng phân loại ({editingGroup.variants.length} biến thể)
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                        Nhập giá nhập riêng → Tự động tính giá bán gợi ý
                      </span>
                    </div>
                    <div className="max-h-56 overflow-y-auto hover-scrollbars rounded-lg border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#252526]">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-[#202022] text-slate-600 dark:text-neutral-300 sticky top-0 border-b border-slate-200 dark:border-[#333333] z-10">
                          <tr>
                            <th className="px-2.5 py-2 font-semibold">Phân loại / SKU</th>
                            <th className="px-2.5 py-2 font-semibold w-36">Giá nhập (VNĐ)</th>
                            <th className="px-2.5 py-2 font-semibold w-44">Giá bán (VNĐ)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#333333]">
                          {editingGroup.variants.map((v) => {
                            const vp = editVariantPrices[v.id] || {
                              costPrice: String(v.costPrice || 0),
                              sellingPrice: String(v.sellingPrice || 0),
                            };
                            const vCostNum = parseFloat(vp.costPrice) || 0;
                            const vEst = computeEstimatedChannelPricing(vCostNum, editTargetMargin);
                            const variantLabel =
                              [v.colorName, v.sizeName].filter(Boolean).join(" • ") || v.sku;

                            return (
                              <tr key={v.id} className="hover:bg-slate-50/70 dark:hover:bg-[#2A2A2D]">
                                <td className="px-2.5 py-2">
                                  <div className="font-semibold text-slate-800 dark:text-white">{variantLabel}</div>
                                  <div className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400">{v.sku}</div>
                                </td>
                                <td className="px-2.5 py-2">
                                  <Input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatThousandDots(vp.costPrice)}
                                    onChange={(e) => {
                                      const rawCost = parseThousandDots(e.target.value);
                                      const prevCostNum = parseFloat(vp.costPrice) || 0;
                                      const prevEst = computeEstimatedChannelPricing(prevCostNum, editTargetMargin);
                                      const nextCostNum = parseFloat(rawCost) || 0;
                                      const nextEst = computeEstimatedChannelPricing(nextCostNum, editTargetMargin);

                                      setEditVariantPrices((prev) => {
                                        const cur = prev[v.id] || {
                                          costPrice: String(v.costPrice || 0),
                                          sellingPrice: String(v.sellingPrice || 0),
                                        };
                                        const shouldAutoUpdateSelling =
                                          nextEst.suggestedPosPrice > 0 &&
                                          (cur.sellingPrice === "" ||
                                            cur.sellingPrice === "0" ||
                                            cur.sellingPrice === String(prevEst.suggestedPosPrice) ||
                                            cur.sellingPrice === String(v.suggestedPrice || 0));

                                        return {
                                          ...prev,
                                          [v.id]: {
                                            costPrice: rawCost,
                                            sellingPrice: shouldAutoUpdateSelling
                                              ? String(nextEst.suggestedPosPrice)
                                              : cur.sellingPrice,
                                          },
                                        };
                                      });
                                    }}
                                    placeholder="0"
                                    className="h-7 text-xs font-mono px-2 dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                                  />
                                </td>
                                <td className="px-2.5 py-2">
                                  <div className="space-y-1">
                                    <Input
                                      type="text"
                                      inputMode="numeric"
                                      value={formatThousandDots(vp.sellingPrice)}
                                      onChange={(e) => {
                                        const rawSell = parseThousandDots(e.target.value);
                                        setEditVariantPrices((prev) => ({
                                          ...prev,
                                          [v.id]: {
                                            ...(prev[v.id] || { costPrice: String(v.costPrice || 0) }),
                                            sellingPrice: rawSell,
                                          },
                                        }));
                                      }}
                                      placeholder="0"
                                      className="h-7 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 px-2 dark:bg-[#2D2D30] dark:border-[#3C3C3C]"
                                    />
                                    {vEst.suggestedPosPrice > 0 && (
                                      <div className="flex items-center justify-between gap-1 text-[10px]">
                                        <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                                          💡 POS: {vEst.suggestedPosPrice.toLocaleString("vi-VN")}đ
                                        </span>
                                        {vp.sellingPrice !== String(vEst.suggestedPosPrice) && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditVariantPrices((prev) => ({
                                                ...prev,
                                                [v.id]: {
                                                  ...(prev[v.id] || { costPrice: vp.costPrice }),
                                                  sellingPrice: String(vEst.suggestedPosPrice),
                                                },
                                              }))
                                            }
                                            className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold shrink-0"
                                          >
                                            Dùng giá này
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t dark:border-[#333333] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    if (!editingGroup) return;
                    const groupTitle = editingGroup.colorName ? `${editingGroup.name} - ${editingGroup.tier1ShortLabel} ${editingGroup.colorName}` : editingGroup.name;
                    const ok = await confirm({
                      title: `Xác nhận xóa cụm sản phẩm?`,
                      description: `Bạn có chắc muốn xóa vĩnh viễn cụm sản phẩm "${groupTitle}" (Mã SKU: ${editingGroup.baseSku}) cùng toàn bộ ${editingGroup.variants.length} biến thể của cụm này?`,
                      confirmLabel: "Xóa toàn bộ",
                      cancelLabel: "Hủy",
                      tone: "destructive",
                    });
                    if (ok) {
                      try {
                        const res = await fetch("/api/products/batch-update", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            categoryId: editingGroup.category.id,
                            subcategoryId: editingGroup.subcategory.id,
                            itemCode: editingGroup.itemCode,
                            colorCode: editingGroup.colorCode || undefined,
                          }),
                        });
                        const resJson = await res.json();
                        if (!res.ok) throw new Error(resJson.error || "Lỗi xóa cụm sản phẩm");
                        notify({ tone: "success", title: "Đã xóa", body: `Đã xóa cụm sản phẩm "${groupTitle}"` });
                        setEditingGroup(null);
                        mutate();
                      } catch (err: any) {
                        notify({ tone: "error", title: "Lỗi", body: err.message });
                      }
                    }
                  }}
                  className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 dark:bg-rose-950/20 text-xs font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa cụm này
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setEditingGroup(null)} className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]">
                    Hủy
                  </Button>
                  <Button type="submit" disabled={isEditSubmitting} className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold">
                    {isEditSubmitting ? "Đang lưu..." : "Lưu Cập Nhật SKU"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Sửa Biến Thể Đơn Lẻ (editingVariant) */}
      {editingVariant && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#252526] dark:border dark:border-[#333333] rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b dark:border-[#333333] pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Pencil className="h-5 w-5 text-slate-900 dark:text-white" /> Sửa Biến Thể SKU
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#9D9D9D] font-mono">Mã SKU: {editingVariant.sku}</p>
              </div>
              <button onClick={() => setEditingVariant(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVariantEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">Tên sản phẩm</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-slate-700 dark:text-[#CCCCCC]" /> Bộ sưu tập / Mùa vụ
                </label>
                <Select
                  value={editCollectionId}
                  onChange={(e) => setEditCollectionId(e.target.value)}
                  className="w-full text-sm dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                >
                  <option value="">-- Không thuộc BST nào --</option>
                  {collections.map((col) => (
                    <option key={col.id} value={col.id}>
                      [{col.code}] {col.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    {getProductTierLabels(editingVariant).tier1Label}
                  </label>
                  <Input
                    value={editColorName}
                    onChange={(e) => setEditColorName(e.target.value)}
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                    {getProductTierLabels(editingVariant).tier2Label}
                  </label>
                  <Input
                    value={editSizeName}
                    onChange={(e) => setEditSizeName(e.target.value)}
                    className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white dark:placeholder:text-[#9D9D9D]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                      Giá nhập cơ sở (VNĐ)
                    </label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandDots(editCostPrice)}
                      onChange={(e) => {
                        const rawCost = parseThousandDots(e.target.value);
                        const prevCostNum = parseFloat(editCostPrice) || 0;
                        const prevEst = computeEstimatedChannelPricing(prevCostNum, editTargetMargin);
                        const nextCostNum = parseFloat(rawCost) || 0;
                        const nextEst = computeEstimatedChannelPricing(nextCostNum, editTargetMargin);

                        setEditCostPrice(rawCost);
                        if (
                          nextEst.suggestedPosPrice > 0 &&
                          (editSellingPrice === "" ||
                            editSellingPrice === "0" ||
                            editSellingPrice === String(prevEst.suggestedPosPrice) ||
                            editSellingPrice === String(editingVariant?.suggestedPrice || 0))
                        ) {
                          setEditSellingPrice(String(nextEst.suggestedPosPrice));
                        }
                      }}
                      placeholder="0"
                      className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-[#E0E0E0] uppercase tracking-wider mb-1">
                      Giá bán chính thức (VNĐ)
                    </label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={formatThousandDots(editSellingPrice)}
                      onChange={(e) => setEditSellingPrice(parseThousandDots(e.target.value))}
                      placeholder="0"
                      className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white font-mono"
                    />
                  </div>
                </div>

                {editEstimatedPricing.baseCost > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#1E1E22] border border-indigo-200/80 dark:border-indigo-800/50 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-neutral-800 pb-2">
                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                        <Calculator className="h-3.5 w-3.5 text-indigo-500" />
                        Giá bán tự động các kênh (từ giá nhập {editEstimatedPricing.baseCost.toLocaleString("vi-VN")} ₫)
                      </span>
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-500 dark:text-neutral-400 font-medium">Lợi nhuận kỳ vọng:</span>
                        <div className="relative w-20">
                          <Input
                            type="text"
                            inputMode="numeric"
                            value={editTargetMarginStr}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/[^\d.]/g, "");
                              setEditTargetMarginStr(raw);
                              const num = parseFloat(raw);
                              if (!isNaN(num) && num > 0) {
                                setEditTargetMargin(Math.min(85, Math.max(1, num)) / 100);
                              }
                            }}
                            onBlur={() => {
                              const num = parseFloat(editTargetMarginStr);
                              const clamped = isNaN(num) || num <= 0 ? 30 : Math.min(85, Math.max(5, Math.round(num)));
                              setEditTargetMarginStr(String(clamped));
                              setEditTargetMargin(clamped / 100);
                            }}
                            placeholder="30"
                            className="h-7 text-xs font-mono font-bold pr-5 text-right bg-white dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-white"
                          />
                          <span className="absolute right-1.5 top-1.5 text-[11px] font-bold text-slate-400">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 block">
                            🏪 POS & Web (+{channelFeeSummary.posTaxPercent}% thuế)
                          </span>
                          <span className="text-sm font-black font-mono text-emerald-700 dark:text-emerald-400">
                            {editEstimatedPricing.suggestedPosPrice.toLocaleString("vi-VN")} ₫
                          </span>
                          {unitFixedCost > 0 && (
                            <span className="text-[10px] text-slate-500 dark:text-neutral-400 block">
                              (+{unitFixedCost.toLocaleString("vi-VN")}đ phí cố định/cái)
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditSellingPrice(String(editEstimatedPricing.suggestedPosPrice))}
                          className="w-full py-1 px-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá POS/Web
                        </button>
                      </div>

                      <div className="p-2 rounded-lg bg-orange-50/80 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-800/50 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-orange-800 dark:text-orange-300 block">
                            🛒 Sàn Shopee
                          </span>
                          <span className="text-sm font-black font-mono text-orange-700 dark:text-orange-400">
                            {editEstimatedPricing.suggestedShopeePrice.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditSellingPrice(String(editEstimatedPricing.suggestedShopeePrice))}
                          className="w-full py-1 px-2 rounded bg-orange-600 hover:bg-orange-700 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá Shopee
                        </button>
                      </div>

                      <div className="p-2 rounded-lg bg-white dark:bg-[#252529] border border-slate-200 dark:border-neutral-700 flex flex-col justify-between gap-1.5">
                        <div>
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 block">
                            🎵 TikTok Shop
                          </span>
                          <span className="text-sm font-black font-mono text-slate-900 dark:text-white">
                            {editEstimatedPricing.suggestedTiktokPrice.toLocaleString("vi-VN")} ₫
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditSellingPrice(String(editEstimatedPricing.suggestedTiktokPrice))}
                          className="w-full py-1 px-2 rounded bg-slate-800 hover:bg-slate-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-white font-bold text-[11px] transition-colors flex items-center justify-center gap-1"
                        >
                          <Check className="h-3 w-3" /> Dùng giá TikTok
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t dark:border-[#333333] pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    if (!editingVariant) return;
                    const { tier1ShortLabel, tier2Label } = getProductTierLabels(editingVariant);
                    const ok = await confirm({
                      title: `Xóa biến thể SKU "${editingVariant.sku}"?`,
                      description: `Bạn có chắc muốn xóa biến thể SKU "${editingVariant.sku}" (${editingVariant.colorName ? `${tier1ShortLabel}: ${editingVariant.colorName}` : "Đơn"}${editingVariant.sizeName ? ` - ${tier2Label}: ${editingVariant.sizeName}` : ""})?`,
                      confirmLabel: "Xóa biến thể",
                      cancelLabel: "Hủy",
                      tone: "destructive",
                    });
                    if (ok) {
                      try {
                        const res = await fetch(`/api/products/${editingVariant.id}`, { method: "DELETE" });
                        if (!res.ok) throw new Error("Lỗi xóa biến thể");
                        notify({ tone: "success", title: "Đã xóa", body: `Đã xóa biến thể SKU "${editingVariant.sku}"` });
                        setEditingVariant(null);
                        mutate();
                      } catch (err: any) {
                        notify({ tone: "error", title: "Lỗi", body: err.message });
                      }
                    }
                  }}
                  className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-200 dark:border-rose-800/60 dark:bg-rose-950/20 text-xs font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa biến thể
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setEditingVariant(null)} className="dark:bg-[#2D2D30] dark:border-[#3C3C3C] dark:text-[#E0E0E0] dark:hover:bg-[#37373D]">
                    Hủy
                  </Button>
                  <Button type="submit" disabled={isEditSubmitting} className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-bold">
                    {isEditSubmitting ? "Đang lưu..." : "Lưu Thay Đổi"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cảnh Báo Chênh Lệch Giá Nhập Thực Tế so với Giá Nhập Cơ Sở */}
      {poPriceVarianceAlerts.length > 0 && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#1E1E22] border border-rose-200 dark:border-rose-800/60 rounded-2xl shadow-2xl max-w-3xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-neutral-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Cảnh báo chênh lệch giá nhập thực tế ({poPriceVarianceAlerts.length} biến thể SKU)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                    Giá nhập thực tế trên phiếu đặt hàng chênh lệch đáng kể so với giá nhập cơ sở ban đầu. Hệ thống đã tính toán lại giá bán gợi ý mới cho các kênh.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPoPriceVarianceAlerts([])}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-neutral-800">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#252529] border-b border-slate-200 dark:border-neutral-800 text-slate-600 dark:text-neutral-300 font-bold uppercase">
                    <th className="px-3 py-2.5">Sản phẩm / SKU</th>
                    <th className="px-3 py-2.5 text-right">Giá nhập cơ sở</th>
                    <th className="px-3 py-2.5 text-right">Giá nhập thực tế</th>
                    <th className="px-3 py-2.5 text-right">Chênh lệch</th>
                    <th className="px-3 py-2.5 text-right">Giá mới POS/Web</th>
                    <th className="px-3 py-2.5 text-right">Giá mới Sàn TMĐT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                  {poPriceVarianceAlerts.map((al, idx) => {
                    const isIncrease = al.diffAmount > 0;
                    return (
                      <tr key={al.productId || idx} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 dark:text-white">{al.productName}</div>
                          <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">{al.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-neutral-400 line-through">
                          {al.oldCostPrice.toLocaleString("vi-VN")} ₫
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {al.newCostPrice.toLocaleString("vi-VN")} ₫
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          <span
                            className={cn(
                              "inline-flex items-center px-1.5 py-0.5 rounded font-bold text-[11px]",
                              isIncrease
                                ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
                                : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                            )}
                          >
                            {isIncrease ? "+" : ""}
                            {al.diffAmount.toLocaleString("vi-VN")} ₫ ({isIncrease ? "+" : ""}
                            {al.diffPercent}%)
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {al.newSuggestedPrice.toLocaleString("vi-VN")} ₫
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-orange-600 dark:text-orange-400">
                          {al.newSuggestedShopeePrice.toLocaleString("vi-VN")} ₫
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500 dark:text-neutral-400">
                💡 Bạn có thể cập nhật ngay giá bán chính thức theo mức giá mới hoặc giữ nguyên để xem xét tại Tab Sản phẩm.
              </p>
              <div className="flex items-center flex-wrap gap-2">
                {pendingPoForLabelPrint && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const target = pendingPoForLabelPrint;
                      setPoPriceVarianceAlerts([]);
                      setPendingPoForLabelPrint(null);
                      openBatchLabelModal(target);
                    }}
                    className="text-xs font-bold border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/50 hover:bg-indigo-100"
                  >
                    <Printer className="h-3.5 w-3.5 mr-1.5" /> In Tem Dán Lô ({pendingPoForLabelPrint.batchCode})
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPoPriceVarianceAlerts([]);
                    setPendingPoForLabelPrint(null);
                  }}
                  className="text-xs font-semibold dark:bg-[#252529] dark:border-neutral-700 dark:text-neutral-200"
                >
                  Để sau (Xem ở Tab Sản phẩm)
                </Button>
                <Button
                  type="button"
                  onClick={async () => {
                    try {
                      for (const al of poPriceVarianceAlerts) {
                        if (al.productId && al.newSuggestedPrice > 0) {
                          const targetProd = products.find((p) => p.id === al.productId);
                          const cleanedBreakdown =
                            targetProd?.costBreakdown && typeof targetProd.costBreakdown === "object"
                              ? { ...targetProd.costBreakdown, hasCostVarianceAlert: false }
                              : undefined;
                          await fetch(`/api/products/${al.productId}`, {
                            method: "PUT",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              sellingPrice: al.newSuggestedPrice,
                              ...(cleanedBreakdown ? { costBreakdown: cleanedBreakdown } : {}),
                            }),
                          });
                        }
                      }
                      await mutate();
                      notify({
                        tone: "success",
                        title: "Đã áp dụng giá bán mới",
                        body: `Đã cập nhật giá bán mới cho ${poPriceVarianceAlerts.length} biến thể theo giá nhập thực tế.`,
                      });
                      const poToPrint = pendingPoForLabelPrint;
                      setPoPriceVarianceAlerts([]);
                      setPendingPoForLabelPrint(null);
                      if (poToPrint) {
                        openBatchLabelModal(poToPrint);
                      }
                    } catch (err: any) {
                      notify({ tone: "error", title: "Lỗi", body: err.message || "Không thể áp dụng giá mới" });
                    }
                  }}
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
                >
                  <Check className="h-3.5 w-3.5 mr-1.5" /> Áp dụng giá mới & In Tem Lô
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal In Lại Tem Dự Phòng (Tab Tồn kho — Chỉ hiển thị hàng sẵn tồn, Lọc theo NSX & Bắt buộc lý do) */}
      <ProductTagPrintModal
        products={reprintTarget?.products ?? []}
        groupTitle={reprintTarget?.title}
        factoryOrders={reprintBatchSources}
        manufacturers={manufacturers}
        isOpen={!!reprintTarget}
        onClose={() => setReprintTarget(null)}
        onLogPrint={handleRecordLabelPrint}
        onPrinted={async (productId) => {
          try {
            await fetch(`/api/products/${productId}/mark-printed`, { method: "POST" });
            mutate();
          } catch (err: any) {
            console.error("Mark printed error:", err);
          }
        }}
      />

      {/* Modal Lịch sử In Tem & Kiểm soát Nội bộ (Không thể xóa / sửa) */}
      <PrintHistoryModal
        isOpen={showPrintHistoryModal}
        onClose={() => setShowPrintHistoryModal(false)}
        logs={printLogs}
        summary={printLogsSummary}
        isLoading={isPrintLogsLoading}
        onRefresh={() => mutatePrintLogs()}
      />

      {/* Modal Phóng to Xem Ảnh & Chỉnh sửa / Cắt xén Ảnh Sản phẩm */}
      {imageEditorState && (
        <ProductImageEditorModal
          isOpen={!!imageEditorState}
          initialMode={imageEditorState.mode}
          imageUrl={imageEditorState.imageUrl}
          productTitle={
            imageEditorState.group.colorName
              ? `${imageEditorState.group.name} (${imageEditorState.group.tier1ShortLabel}: ${imageEditorState.group.colorName})`
              : imageEditorState.group.name
          }
          canEdit={canEdit}
          onClose={() => setImageEditorState(null)}
          onSaveFile={async (file) => {
            await handleUploadGroupImage(imageEditorState.group, file);
          }}
        />
      )}
    </div>
  );
}
