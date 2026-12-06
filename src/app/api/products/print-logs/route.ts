import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

type PrintLogItemInput = {
  productId?: string | null;
  productName: string;
  sku: string;
  barcode?: string | null;
  variantLabel?: string | null;
  orderQuantity?: number | null;
  printedQuantity: number;
};

type PrintLogDetails = {
  source: "IMPORT_PO" | "INVENTORY_REPRINT";
  labelType: "BATCH_STICKER" | "RETAIL_3CODE" | "RETAIL_HANGTAG";
  labelSize: string;
  factoryOrderId?: string | null;
  poCode?: string | null;
  batchCode?: string | null;
  manufacturerName?: string | null;
  reason?: string | null;
  totalPrinted: number;
  totalOrdered?: number | null;
  cumulativePrintedForPo?: number | null;
  isExcessivePrint: boolean;
  items: PrintLogItemInput[];
};

export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const { searchParams } = new URL(request.url);
    const sourceFilter = (searchParams.get("source") || "ALL").toUpperCase();
    const search = (searchParams.get("search") || "").trim().toLowerCase();
    const factoryOrderIdFilter = (searchParams.get("factoryOrderId") || "").trim();
    const skuFilter = (searchParams.get("sku") || "").trim().toLowerCase();
    const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "200", 10) || 200, 1), 500);

    const rawLogs = await prisma.activityLog.findMany({
      where: {
        companyId,
        module: "products",
        targetType: "LabelPrint",
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    const printedByPo: Record<string, { totalPrinted: number; printCount: number; lastPrintedAt: string; lastPrintedBy: string }> = {};
    const printedBySku: Record<string, { totalPrinted: number; reprintCount: number; reprintQty: number }> = {};

    let totalPrintEvents = 0;
    let totalLabelsPrinted = 0;
    let reprintEvents = 0;
    let reprintLabels = 0;
    let excessivePrintEvents = 0;

    const normalizedLogs = rawLogs.map((log) => {
      const details = (log.details && typeof log.details === "object" && !Array.isArray(log.details)
        ? (log.details as unknown as PrintLogDetails)
        : null);

      const totalPrinted = Number(details?.totalPrinted) || 0;
      const source = details?.source || "IMPORT_PO";
      const isExcessive = Boolean(details?.isExcessivePrint);
      const poId = details?.factoryOrderId || null;

      totalPrintEvents += 1;
      totalLabelsPrinted += totalPrinted;
      if (source === "INVENTORY_REPRINT") {
        reprintEvents += 1;
        reprintLabels += totalPrinted;
      }
      if (isExcessive) {
        excessivePrintEvents += 1;
      }

      if (poId) {
        if (!printedByPo[poId]) {
          printedByPo[poId] = {
            totalPrinted: 0,
            printCount: 0,
            lastPrintedAt: log.createdAt.toISOString(),
            lastPrintedBy: log.userName,
          };
        }
        printedByPo[poId].totalPrinted += totalPrinted;
        printedByPo[poId].printCount += 1;
      }

      if (Array.isArray(details?.items)) {
        for (const it of details.items) {
          const skuKey = (it.sku || "").trim().toUpperCase();
          if (!skuKey) continue;
          if (!printedBySku[skuKey]) {
            printedBySku[skuKey] = { totalPrinted: 0, reprintCount: 0, reprintQty: 0 };
          }
          const qty = Number(it.printedQuantity) || 0;
          printedBySku[skuKey].totalPrinted += qty;
          if (source === "INVENTORY_REPRINT") {
            printedBySku[skuKey].reprintCount += 1;
            printedBySku[skuKey].reprintQty += qty;
          }
        }
      }

      return {
        id: log.id,
        createdAt: log.createdAt.toISOString(),
        userId: log.userId,
        userName: log.userName,
        userEmail: log.userEmail,
        userRole: log.userRole,
        targetId: log.targetId,
        targetName: log.targetName,
        description: log.description,
        details: details || {
          source: "IMPORT_PO" as const,
          labelType: "BATCH_STICKER" as const,
          labelSize: "",
          totalPrinted: 0,
          isExcessivePrint: false,
          items: [],
        },
      };
    });

    const filteredLogs = normalizedLogs.filter((entry) => {
      const d = entry.details;
      if (sourceFilter === "IMPORT_PO" && d.source !== "IMPORT_PO") return false;
      if (sourceFilter === "INVENTORY_REPRINT" && d.source !== "INVENTORY_REPRINT") return false;
      if (sourceFilter === "EXCESSIVE" && !d.isExcessivePrint) return false;
      if (factoryOrderIdFilter && d.factoryOrderId !== factoryOrderIdFilter) return false;
      if (skuFilter) {
        const hasSku = (d.items || []).some((it) => (it.sku || "").toLowerCase() === skuFilter);
        if (!hasSku) return false;
      }
      if (search) {
        const inHeader =
          entry.userName.toLowerCase().includes(search) ||
          entry.userEmail.toLowerCase().includes(search) ||
          entry.description.toLowerCase().includes(search) ||
          (d.batchCode || "").toLowerCase().includes(search) ||
          (d.poCode || "").toLowerCase().includes(search) ||
          (d.reason || "").toLowerCase().includes(search) ||
          (d.manufacturerName || "").toLowerCase().includes(search);
        const inItems = (d.items || []).some(
          (it) =>
            (it.sku || "").toLowerCase().includes(search) ||
            (it.barcode || "").toLowerCase().includes(search) ||
            (it.productName || "").toLowerCase().includes(search)
        );
        if (!inHeader && !inItems) return false;
      }
      return true;
    });

    return NextResponse.json({
      logs: filteredLogs,
      summary: {
        totalPrintEvents,
        totalLabelsPrinted,
        reprintEvents,
        reprintLabels,
        excessivePrintEvents,
      },
      printedByPo,
      printedBySku,
    });
  } catch (err: any) {
    console.error("GET /api/products/print-logs error:", err);
    return NextResponse.json(
      { error: "Lỗi tải lịch sử in tem: " + err.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId || !user) return error;

  try {
    const body = await request.json();
    const {
      source = "IMPORT_PO",
      labelType = "BATCH_STICKER",
      labelSize = "35x25mm",
      factoryOrderId = null,
      poCode = null,
      batchCode = null,
      manufacturerName = null,
      reason = null,
      items = [],
    } = body as {
      source?: "IMPORT_PO" | "INVENTORY_REPRINT";
      labelType?: "BATCH_STICKER" | "RETAIL_3CODE" | "RETAIL_HANGTAG";
      labelSize?: string;
      factoryOrderId?: string | null;
      poCode?: string | null;
      batchCode?: string | null;
      manufacturerName?: string | null;
      reason?: string | null;
      items?: PrintLogItemInput[];
    };

    const sanitizedItems: PrintLogItemInput[] = Array.isArray(items)
      ? items
          .map((it) => ({
            productId: it.productId || null,
            productName: String(it.productName || "").trim(),
            sku: String(it.sku || "").trim().toUpperCase(),
            barcode: it.barcode ? String(it.barcode).trim() : null,
            variantLabel: it.variantLabel ? String(it.variantLabel).trim() : null,
            orderQuantity:
              it.orderQuantity !== undefined && it.orderQuantity !== null
                ? Number(it.orderQuantity) || 0
                : null,
            printedQuantity: Math.max(0, Math.floor(Number(it.printedQuantity) || 0)),
          }))
          .filter((it) => it.printedQuantity > 0)
      : [];

    if (sanitizedItems.length === 0) {
      return NextResponse.json(
        { error: "Số lượng tem bấm in phải lớn hơn 0" },
        { status: 400 }
      );
    }

    const totalPrinted = sanitizedItems.reduce((acc, it) => acc + it.printedQuantity, 0);

    // Check PO order quantity & cumulative historical prints to detect excess printing (anti-fraud safeguard)
    let totalOrdered: number | null = null;
    let previousPrintedForPo = 0;

    if (factoryOrderId) {
      const [poRecord, prevLogs] = await Promise.all([
        prisma.factoryOrder.findFirst({
          where: { id: factoryOrderId, companyId },
          select: { id: true, orderQuantity: true, batchCode: true, code: true },
        }),
        prisma.activityLog.findMany({
          where: {
            companyId,
            module: "products",
            targetType: "LabelPrint",
            targetId: factoryOrderId,
          },
          select: { details: true },
        }),
      ]);

      if (poRecord) {
        totalOrdered = poRecord.orderQuantity;
        // Mark PO as having printed batch labels
        await prisma.factoryOrder.update({
          where: { id: poRecord.id },
          data: { batchLabelsPrinted: true },
        });
      }

      for (const prev of prevLogs) {
        const d = prev.details as Record<string, any> | null;
        previousPrintedForPo += Number(d?.totalPrinted) || 0;
      }
    }

    const cumulativePrintedForPo = factoryOrderId ? previousPrintedForPo + totalPrinted : null;
    const isExcessivePrint =
      (totalOrdered !== null && cumulativePrintedForPo !== null && cumulativePrintedForPo > totalOrdered) ||
      (source === "INVENTORY_REPRINT" && totalPrinted >= 20);

    const skuSummary = sanitizedItems
      .slice(0, 3)
      .map((it) => `${it.sku} (${it.printedQuantity})`)
      .join(", ") + (sanitizedItems.length > 3 ? ` +${sanitizedItems.length - 3} mã` : "");

    const sourceLabel = source === "INVENTORY_REPRINT" ? "In lại tem dự phòng (Tồn kho)" : "In tem theo lô (Nhập hàng)";
    const batchText = batchCode ? ` • Lô ${batchCode}` : "";
    const reasonText = reason && reason.trim() ? ` • Lý do: ${reason.trim()}` : "";
    const description = `${sourceLabel}: ${totalPrinted.toLocaleString("vi-VN")} tem [${skuSummary}]${batchText}${reasonText}`;

    const detailsPayload: PrintLogDetails = {
      source,
      labelType,
      labelSize: String(labelSize || ""),
      factoryOrderId: factoryOrderId || null,
      poCode: poCode ? String(poCode).trim() : null,
      batchCode: batchCode ? String(batchCode).trim() : null,
      manufacturerName: manufacturerName ? String(manufacturerName).trim() : null,
      reason: reason ? String(reason).trim() : null,
      totalPrinted,
      totalOrdered,
      cumulativePrintedForPo,
      isExcessivePrint,
      items: sanitizedItems,
    };

    const createdLog = await logActivity({
      companyId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userRole: user.role,
      action: "PRINT_LABEL",
      module: "products",
      targetType: "LabelPrint",
      targetId: factoryOrderId || sanitizedItems[0]?.productId || null,
      targetName: batchCode || sanitizedItems[0]?.sku || sanitizedItems[0]?.productName || "In tem sản phẩm",
      description,
      details: detailsPayload,
    });

    return NextResponse.json({
      log: createdLog,
      summary: {
        totalPrinted,
        totalOrdered,
        cumulativePrintedForPo,
        isExcessivePrint,
      },
    });
  } catch (err: any) {
    console.error("POST /api/products/print-logs error:", err);
    return NextResponse.json(
      { error: "Lỗi ghi nhận lịch sử in tem: " + err.message },
      { status: 500 }
    );
  }
}
