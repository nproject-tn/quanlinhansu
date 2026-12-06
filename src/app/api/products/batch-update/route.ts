import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import {
  getColorCode,
  getSizeCode,
  generateAdidasSku,
  generateFixedRetailBarcode,
  isAdidasStyleSku,
  getClassificationOptionCode,
  generateBrandCode,
} from "@/lib/sku-engine";

export const dynamic = "force-dynamic";

// PUT: Batch Update all variants in a product line & add new colors/sizes
export async function PUT(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "EDIT" });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const {
      categoryId,
      subcategoryId,
      itemCode,
      colorCode,
      name,
      brandName,
      manufacturerId,
      collectionId,
      collectionName,
      collectionCode,
      unit,
      costPrice,
      sellingPrice,
      costType,
      costBreakdown,
      targetMargin,
      pricingStrategy,
      suggestedPrice,
      channelPrices,
      variantPricing,
      imageUrl,
      description,
      colorsInput,
      sizesInput,
    } = body;

    if (!categoryId || !subcategoryId || !itemCode) {
      return NextResponse.json({ error: "Thiếu thông tin định danh nhóm sản phẩm" }, { status: 400 });
    }

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    const subcategory = await prisma.subcategory.findUnique({ where: { id: subcategoryId } });

    if (!category || !subcategory) {
      return NextResponse.json({ error: "Loại hàng hoặc chủng loại không tồn tại" }, { status: 400 });
    }

    const updateData: any = {};
    if (name && name.trim()) updateData.name = name.trim();
    if (brandName !== undefined) {
      const bObj = generateBrandCode(brandName);
      updateData.brandName = bObj.brandName || null;
      updateData.brandCode = bObj.brandCode || null;
    }
    if (unit && unit.trim()) updateData.unit = unit.trim();
    if (costPrice !== undefined) updateData.costPrice = parseFloat(costPrice) || 0;
    if (sellingPrice !== undefined) updateData.sellingPrice = parseFloat(sellingPrice) || 0;
    if (costType !== undefined) updateData.costType = costType;
    if (costBreakdown !== undefined) updateData.costBreakdown = costBreakdown;
    if (targetMargin !== undefined) updateData.targetMargin = targetMargin !== null ? parseFloat(targetMargin) : null;
    if (pricingStrategy !== undefined) updateData.pricingStrategy = pricingStrategy;
    if (suggestedPrice !== undefined) updateData.suggestedPrice = suggestedPrice !== null ? parseFloat(suggestedPrice) : 0;
    if (channelPrices !== undefined) updateData.channelPrices = channelPrices;
    if (imageUrl !== undefined) updateData.imageUrl = imageUrl ? imageUrl.trim() : null;
    if (description !== undefined) updateData.description = description ? description.trim() : null;

    if (manufacturerId !== undefined) {
      updateData.manufacturerId = manufacturerId || null;
    }

    if (collectionId !== undefined) {
      if (collectionId === null || collectionId === "") {
        updateData.collectionId = null;
        updateData.collectionName = null;
        updateData.collectionCode = null;
      } else {
        const col = await prisma.productCollection.findFirst({
          where: { id: collectionId, companyId },
        });
        if (col) {
          updateData.collectionId = col.id;
          updateData.collectionName = col.name;
          updateData.collectionCode = col.code;
        }
      }
    } else if (collectionName !== undefined) {
      const trimmedColName = (collectionName || "").trim();
      if (!trimmedColName) {
        updateData.collectionId = null;
        updateData.collectionName = null;
        updateData.collectionCode = null;
      } else {
        let col = await prisma.productCollection.findFirst({
          where: { companyId, name: { equals: trimmedColName, mode: "insensitive" } },
        });
        if (!col) {
          const existingCols = await prisma.productCollection.findMany({
            where: { companyId },
            select: { code: true },
          });
          const existingCodes = existingCols.map((c) => c.code);
          const { generateCollectionCode } = await import("@/lib/sku-engine");
          let cCode = (collectionCode || "").trim().toUpperCase();
          if (!cCode || !/^\/[A-Z0-9]{3}$/.test(cCode)) {
            cCode = generateCollectionCode(existingCodes, trimmedColName.charAt(0));
          } else if (!cCode.startsWith("/")) {
            cCode = `/${cCode}`;
          }
          col = await prisma.productCollection.create({
            data: {
              companyId,
              name: trimmedColName,
              code: cCode,
            },
          });
        }
        updateData.collectionId = col.id;
        updateData.collectionName = col.name;
        updateData.collectionCode = col.code;
      }
    }

    const targetWhere: any = {
      companyId,
      categoryId,
      subcategoryId,
      itemCode,
    };
    if (colorCode) {
      targetWhere.colorCode = colorCode;
    }

    // 1. Update existing variants
    const updateResult = await prisma.product.updateMany({
      where: targetWhere,
      data: updateData,
    });

    // 1b. If individual per-variant pricing overrides are provided, apply each variant's specific cost/selling/suggested/channel prices
    if (Array.isArray(variantPricing) && variantPricing.length > 0) {
      for (const vp of variantPricing) {
        if (!vp || !vp.id) continue;
        const vData: any = {};
        if (vp.costPrice !== undefined) vData.costPrice = parseFloat(String(vp.costPrice)) || 0;
        if (vp.sellingPrice !== undefined) vData.sellingPrice = parseFloat(String(vp.sellingPrice)) || 0;
        if (vp.suggestedPrice !== undefined) vData.suggestedPrice = parseFloat(String(vp.suggestedPrice)) || 0;
        if (vp.channelPrices !== undefined) vData.channelPrices = vp.channelPrices;
        if (vp.costBreakdown !== undefined) vData.costBreakdown = vp.costBreakdown;

        if (Object.keys(vData).length > 0) {
          await prisma.product.updateMany({
            where: { id: String(vp.id), companyId },
            data: vData,
          });
        }
      }
    }

    // Retail barcodes remain fixed per variant regardless of manufacturer changes.
    // Manufacturer & Origin are tracked independently via FactoryOrder Batch/Origin Codes ([Country]-[MfrCode]-[Seq]).

    // 2. Handle adding NEW colors and sizes dynamically
    let newCreatedCount = 0;
    if (colorsInput !== undefined || sizesInput !== undefined) {
      const existingVariants = await prisma.product.findMany({
        where: { companyId, categoryId, subcategoryId, itemCode },
      });

      const allCompanyProducts = await prisma.product.findMany({
        where: { companyId },
        select: { sku: true, barcode: true },
      });
      const usedSkus = new Set(allCompanyProducts.map((p) => p.sku.trim().toUpperCase()));
      const usedBarcodes = new Set(allCompanyProducts.map((p) => p.barcode.trim()));

      // Prefer reusing the cluster's existing 2-letter Adidas prefix if present
      const existingAdidasSample = existingVariants.find((v) => isAdidasStyleSku(v.sku));
      const preferredPrefix = existingAdidasSample ? existingAdidasSample.sku.slice(0, 2).toUpperCase() : undefined;

      const existingSet = new Set(
        existingVariants.map((v) => `${(v.colorName || "").trim().toLowerCase()}|${(v.sizeName || "").trim().toLowerCase()}`)
      );

      const parsedColors = colorsInput
        ? colorsInput
            .split(",")
            .map((c: string) => c.trim())
            .filter(Boolean)
        : Array.from(new Set(existingVariants.map((v) => v.colorName || "")));

      const parsedSizes = sizesInput
        ? sizesInput
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean)
        : Array.from(new Set(existingVariants.map((v) => v.sizeName || "")));

      const finalColors = parsedColors.length > 0 ? parsedColors : [""];
      const finalSizes = parsedSizes.length > 0 ? parsedSizes : [""];

      const finalName = name && name.trim() ? name.trim() : existingVariants[0]?.name || "Sản phẩm";
      const finalUnit = unit && unit.trim() ? unit.trim() : existingVariants[0]?.unit || "Cái";
      const finalCostPrice = costPrice !== undefined ? (parseFloat(costPrice) || 0) : (existingVariants[0]?.costPrice || 0);
      const finalSellingPrice = sellingPrice !== undefined ? (parseFloat(sellingPrice) || 0) : (existingVariants[0]?.sellingPrice || 0);
      const finalImage = imageUrl !== undefined ? (imageUrl ? imageUrl.trim() : null) : existingVariants[0]?.imageUrl;
      const finalDesc = description !== undefined ? (description ? description.trim() : null) : existingVariants[0]?.description;
      const finalMfrId = manufacturerId !== undefined ? (manufacturerId || null) : existingVariants[0]?.manufacturerId;
      const bObj = generateBrandCode(brandName !== undefined ? brandName : existingVariants[0]?.brandName);
      const finalCollectionId = updateData.collectionId !== undefined ? updateData.collectionId : existingVariants[0]?.collectionId;
      const finalCollectionName = updateData.collectionName !== undefined ? updateData.collectionName : existingVariants[0]?.collectionName;
      const finalCollectionCode = updateData.collectionCode !== undefined ? updateData.collectionCode : existingVariants[0]?.collectionCode;

      const sampleVariant = existingVariants.find(
        (v) => v.classificationAttributes && Array.isArray(v.classificationAttributes) && (v.classificationAttributes as any[]).length > 0
      );
      const sampleAttrs = sampleVariant ? (sampleVariant.classificationAttributes as Array<{ groupName: string; optionName: string; code: string }>) : null;
      const tier1GroupName = sampleAttrs?.[0]?.groupName || "Màu sắc";
      const tier2GroupName = sampleAttrs?.[1]?.groupName || "Size";

      const newColorSkuMap = new Map<string, string>();

      for (let cIdx = 0; cIdx < finalColors.length; cIdx++) {
        const cName = finalColors[cIdx];
        const cNorm = cName.trim().toLowerCase();
        const existingColorVariant = existingVariants.find(
          (v) => (v.colorName || "").trim().toLowerCase() === cNorm
        );

        // Adidas Standard: All sizes/conditions under the SAME Tier-1 option share 1 single 6-char SKU
        // and are differentiated by their unique EAN-8 Barcode!
        let clusterSkuForColor =
          existingColorVariant && isAdidasStyleSku(existingColorVariant.sku)
            ? existingColorVariant.sku
            : newColorSkuMap.get(cNorm);

        if (!clusterSkuForColor) {
          clusterSkuForColor = generateAdidasSku(usedSkus, preferredPrefix);
          usedSkus.add(clusterSkuForColor);
          newColorSkuMap.set(cNorm, clusterSkuForColor);
        }

        for (let sIdx = 0; sIdx < finalSizes.length; sIdx++) {
          const sName = finalSizes[sIdx];
          const key = `${cNorm}|${sName.trim().toLowerCase()}`;
          if (!existingSet.has(key)) {
            // Check if any existing variant already has this colorName or sizeName to reuse its code
            const matchedColorVariant = existingVariants.find(
              (v) => (v.colorName || "").trim().toLowerCase() === cNorm && v.colorCode
            );
            const matchedSizeVariant = existingVariants.find(
              (v) => (v.sizeName || "").trim().toLowerCase() === sName.trim().toLowerCase() && v.sizeCode
            );

            let cCode = matchedColorVariant?.colorCode || "";
            if (!cCode) {
              cCode = sampleAttrs
                ? (cName ? getClassificationOptionCode(tier1GroupName, cName, existingVariants.length + cIdx) : "00")
                : getColorCode(cName);
            }

            let sCode = matchedSizeVariant?.sizeCode || "";
            if (!sCode) {
              sCode = sampleAttrs
                ? (sName ? getClassificationOptionCode(tier2GroupName, sName, existingVariants.length + sIdx) : "00")
                : getSizeCode(sName);
            }

            let newClassificationAttrs: any = undefined;
            if (sampleAttrs) {
              if (sName) {
                newClassificationAttrs = [
                  { groupName: tier1GroupName, optionName: cName, code: cCode },
                  { groupName: tier2GroupName, optionName: sName, code: sCode },
                ];
              } else if (cName) {
                newClassificationAttrs = [
                  { groupName: tier1GroupName, optionName: cName, code: cCode },
                ];
              } else {
                newClassificationAttrs = [];
              }
            }

            // Share the cluster's single 6-char SKU; differentiate each sub-variant by unique fixed EAN-8 Barcode!
            const sku = clusterSkuForColor;
            const barcode = generateFixedRetailBarcode(usedBarcodes);
            usedBarcodes.add(barcode);

            await prisma.product.create({
              data: {
                companyId,
                categoryId,
                subcategoryId,
                manufacturerId: finalMfrId,
                collectionId: finalCollectionId,
                collectionName: finalCollectionName,
                collectionCode: finalCollectionCode,
                name: finalName,
                brandName: bObj.brandName || null,
                brandCode: bObj.brandCode || null,
                itemCode,
                colorName: cName || null,
                colorCode: cCode,
                sizeName: sName || null,
                sizeCode: sCode,
                classificationAttributes: newClassificationAttrs,
                sku,
                barcode,
                unit: finalUnit,
                costPrice: finalCostPrice,
                sellingPrice: finalSellingPrice,
                imageUrl: finalImage,
                description: finalDesc,
              },
            });
            existingSet.add(key);
            newCreatedCount++;
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      updatedCount: updateResult.count,
      newCreatedCount,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Lỗi cập nhật dòng sản phẩm: " + err.message }, { status: 500 });
  }
}

// DELETE: Delete an entire product line or a specific color cluster
export async function DELETE(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "DELETE" });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const { categoryId, subcategoryId, itemCode, colorCode } = body;

    if (!categoryId || !subcategoryId || !itemCode) {
      return NextResponse.json({ error: "Thiếu thông tin định danh nhóm sản phẩm" }, { status: 400 });
    }

    const whereClause: any = { companyId, categoryId, subcategoryId, itemCode };
    if (colorCode) {
      whereClause.colorCode = colorCode;
    }

    // Unlink or delete factory order items if any
    const productsToDelete = await prisma.product.findMany({
      where: whereClause,
      select: { id: true },
    });
    const productIds = productsToDelete.map((p) => p.id);

    if (productIds.length > 0) {
      await prisma.factoryOrderItem.deleteMany({
        where: { companyId, productId: { in: productIds } },
      });
    }

    const deleted = await prisma.product.deleteMany({
      where: whereClause,
    });

    return NextResponse.json({
      success: true,
      deletedCount: deleted.count,
      message: `Đã xóa ${deleted.count} biến thể sản phẩm`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: "Lỗi xóa dòng sản phẩm: " + err.message }, { status: 500 });
  }
}
