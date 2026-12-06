import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import {
  generateAdidasSku,
  generateFixedRetailBarcode,
  isAdidasStyleSku,
  isValidRetailBarcode,
} from "@/lib/sku-engine";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/products/migrate-sku-barcode
 * Safely migrates all legacy/non-standard products of the authenticated company to the modern Adidas standard:
 * - 1 single unique 6-char SKU ([2 Letters][4 Digits]) per Product/Tier-1 cluster (e.g. Cheers to Us -> CX1185)
 * - Every sub-variant (Unseal/Newseal, Size S/M/L...) shares that 1 SKU and holds its own permanent unique EAN-8 Barcode (GS1 prefix "2")
 * - Syncs linked FactoryOrderItem.sku & FactoryOrder.sku (by productId) so batch/inventory history remains 100% consistent
 */
export async function POST() {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const allProducts = await prisma.product.findMany({
      where: { companyId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    const activeProducts = allProducts.filter((p) => !p.isArchived);

    const usedSkus = new Set<string>();
    const usedBarcodes = new Set<string>();

    // Track already-valid barcodes and modern Adidas SKUs to prevent collisions
    for (const p of allProducts) {
      const bc = (p.barcode || "").trim();
      if (isValidRetailBarcode(bc)) {
        usedBarcodes.add(bc);
      }
      const s = (p.sku || "").trim().toUpperCase();
      if (isAdidasStyleSku(s)) {
        usedSkus.add(s);
      }
    }

    // Count legacy SKU frequencies so we can safely backfill productId on orphaned legacy FactoryOrderItems
    const oldSkuFreq = new Map<string, number>();
    for (const p of allProducts) {
      const s = (p.sku || "").trim().toUpperCase();
      if (s) oldSkuFreq.set(s, (oldSkuFreq.get(s) || 0) + 1);
    }

    // Group active products into exact Product/Tier-1 clusters (matches Tab Sản phẩm / Tab Tồn kho parent rows)
    const clusters = new Map<string, typeof activeProducts>();
    for (const p of activeProducts) {
      const clusterKey = `${p.categoryId}_${p.subcategoryId}_${p.itemCode || "01"}_${p.colorCode || p.colorName || "default"}`;
      const list = clusters.get(clusterKey) || [];
      list.push(p);
      clusters.set(clusterKey, list);
    }

    const seenValidBarcodes = new Set<string>();
    const productUpdates: Array<{
      id: string;
      oldSku: string;
      newSku: string;
      newItemCode: string;
      oldBarcode: string;
      newBarcode: string;
      skuChanged: boolean;
      barcodeChanged: boolean;
    }> = [];

    let updatedClusters = 0;
    let updatedBarcodes = 0;

    for (const variants of clusters.values()) {
      const distinctSkus = Array.from(new Set(variants.map((v) => (v.sku || "").trim().toUpperCase()).filter(Boolean)));
      const allAdidas = distinctSkus.length > 0 && distinctSkus.every((s) => isAdidasStyleSku(s));

      // Determine the single canonical 6-char Adidas SKU for this entire cluster
      let targetClusterSku: string;
      let needsClusterSkuUpdate = false;

      if (allAdidas && distinctSkus.length === 1) {
        // Already follows 1 single 6-char Adidas SKU standard
        targetClusterSku = distinctSkus[0];
      } else if (allAdidas && distinctSkus.length > 1) {
        // Modern cluster whose sub-variants had split 6-char SKUs -> unify to 1 single SKU
        const firstItemCode = (variants[0].itemCode || "").trim().toUpperCase();
        targetClusterSku = distinctSkus.includes(firstItemCode) ? firstItemCode : [...distinctSkus].sort()[0];
        needsClusterSkuUpdate = true;
      } else {
        // Legacy 4/8/10-char structured SKU -> migrate cleanly to a fresh unique 6-char Adidas SKU
        targetClusterSku = generateAdidasSku(usedSkus);
        usedSkus.add(targetClusterSku);
        needsClusterSkuUpdate = true;
      }

      if (needsClusterSkuUpdate) {
        updatedClusters += 1;
      }

      for (const v of variants) {
        const curSku = (v.sku || "").trim().toUpperCase();
        const curItemCode = (v.itemCode || "").trim().toUpperCase();
        const curBarcode = (v.barcode || "").trim();

        const skuChanged = curSku !== targetClusterSku;
        const itemCodeChanged = needsClusterSkuUpdate && curItemCode !== targetClusterSku;

        let nextBarcode = curBarcode;
        let barcodeChanged = false;
        if (isValidRetailBarcode(curBarcode) && !seenValidBarcodes.has(curBarcode)) {
          seenValidBarcodes.add(curBarcode);
        } else {
          nextBarcode = generateFixedRetailBarcode(usedBarcodes);
          usedBarcodes.add(nextBarcode);
          seenValidBarcodes.add(nextBarcode);
          barcodeChanged = true;
          updatedBarcodes += 1;
        }

        if (skuChanged || itemCodeChanged || barcodeChanged) {
          productUpdates.push({
            id: v.id,
            oldSku: curSku,
            newSku: targetClusterSku,
            newItemCode: needsClusterSkuUpdate ? targetClusterSku : v.itemCode,
            oldBarcode: curBarcode,
            newBarcode: nextBarcode,
            skuChanged,
            barcodeChanged,
          });
        }
      }
    }

    if (productUpdates.length > 0) {
      await prisma.$transaction(
        async (tx) => {
          for (const u of productUpdates) {
            await tx.product.update({
              where: { id: u.id },
              data: {
                sku: u.newSku,
                itemCode: u.newItemCode,
                barcode: u.newBarcode,
                barcodeNeedsReprint: false,
              },
            });

            if (u.skuChanged) {
              await tx.factoryOrderItem.updateMany({
                where: { companyId, productId: u.id },
                data: { sku: u.newSku },
              });
              await tx.factoryOrder.updateMany({
                where: { companyId, productId: u.id },
                data: { sku: u.newSku },
              });
              // Safely reconnect any legacy PO lines created before productId was stored, only when oldSku was unique
              if (u.oldSku && oldSkuFreq.get(u.oldSku) === 1) {
                await tx.factoryOrderItem.updateMany({
                  where: { companyId, productId: null, sku: u.oldSku },
                  data: { sku: u.newSku, productId: u.id },
                });
                await tx.factoryOrder.updateMany({
                  where: { companyId, productId: null, sku: u.oldSku },
                  data: { sku: u.newSku, productId: u.id },
                });
              }
            }
          }
        },
        { maxWait: 10000, timeout: 60000 }
      );
    }

    if (user && productUpdates.length > 0) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "UPDATE",
        module: "products",
        targetType: "Product",
        targetName: "Chuẩn hóa đồng loạt SKU 6 ký tự & Barcode EAN-8",
        description: `Đã chuẩn hóa đồng loạt ${updatedClusters} dòng sản phẩm (${productUpdates.length} biến thể) sang chuẩn 1 SKU 6 ký tự / dòng sản phẩm và Barcode bán lẻ cố định EAN-8`,
        details: {
          updatedClusters,
          updatedVariants: productUpdates.length,
          updatedBarcodes,
          sampleChanges: productUpdates.slice(0, 10).map((u) => ({
            oldSku: u.oldSku,
            newSku: u.newSku,
            barcode: u.newBarcode,
          })),
        },
      });
    }

    return NextResponse.json({
      updatedClusters,
      updatedVariants: productUpdates.length,
      updatedBarcodes,
      message:
        productUpdates.length > 0
          ? `Đã chuẩn hóa thành công ${updatedClusters} dòng sản phẩm (${productUpdates.length} biến thể) sang chuẩn SKU 6 ký tự & Barcode cố định!`
          : "Toàn bộ sản phẩm đã đạt chuẩn SKU 6 ký tự & Barcode bán lẻ cố định.",
    });
  } catch (err: any) {
    console.error("POST /api/products/migrate-sku-barcode error:", err);
    return NextResponse.json(
      { error: "Lỗi chuẩn hóa mã SKU & Barcode: " + err.message },
      { status: 500 }
    );
  }
}
