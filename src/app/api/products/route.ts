import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import {
  generateFixedRetailBarcode,
  getColorCode,
  getSizeCode,
  indexToLetter,
  isAdidasStyleSku,
  isSubVariantGroupName,
  isValidRetailBarcode,
} from "@/lib/sku-engine";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], { module: "products", action: "VIEW" });
  if (error || !companyId) return error;

  try {
    const [products, categories, manufacturers, collections] = await Promise.all([
      prisma.product.findMany({
        where: { companyId, isArchived: false },
        include: {
          category: true,
          subcategory: true,
          manufacturer: true,
          collection: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.category.findMany({
        where: { companyId },
        include: { subcategories: true },
        orderBy: { name: "asc" },
      }),
      prisma.manufacturer.findMany({
        where: { companyId },
        orderBy: { code: "asc" },
      }),
      prisma.productCollection.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    // Auto-heal / backfill fixed retail EAN-8 barcodes for any existing product variant
    // that is missing a barcode, has an invalid/duplicate barcode, or still holds a legacy "000..." placeholder.
    const seenValidBarcodes = new Set<string>();
    const toFix: Array<{ id: string; index: number }> = [];

    for (let i = 0; i < products.length; i++) {
      const bc = (products[i].barcode || "").trim();
      if (isValidRetailBarcode(bc) && !seenValidBarcodes.has(bc)) {
        seenValidBarcodes.add(bc);
      } else {
        toFix.push({ id: products[i].id, index: i });
      }
    }

    if (toFix.length > 0) {
      // Include archived barcodes too so newly assigned retail barcodes never collide company-wide
      const allBarcodes = await prisma.product.findMany({
        where: { companyId },
        select: { barcode: true },
      });
      const usedBarcodes = new Set<string>(seenValidBarcodes);
      for (const row of allBarcodes) {
        const b = (row.barcode || "").trim();
        if (b) usedBarcodes.add(b);
      }

      const updates: Array<{ id: string; index: number; barcode: string }> = [];
      for (const item of toFix) {
        const freshBarcode = generateFixedRetailBarcode(usedBarcodes);
        usedBarcodes.add(freshBarcode);
        updates.push({ ...item, barcode: freshBarcode });
      }

      await prisma.$transaction(
        updates.map((u) =>
          prisma.product.update({
            where: { id: u.id },
            data: { barcode: u.barcode, barcodeNeedsReprint: false },
          })
        )
      );

      for (const u of updates) {
        products[u.index].barcode = u.barcode;
        products[u.index].barcodeNeedsReprint = false;
      }
    }

    // Auto-unify modern 6-char Adidas clusters where sub-variants (e.g. Unseal & Newseal of the same character)
    // accidentally got separate SKUs previously -> unify to 1 single 6-char SKU per cluster, differentiated by unique EAN-8 Barcode!
    const clusterIndices = new Map<string, number[]>();
    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      if (!isAdidasStyleSku(p.sku)) continue;
      const clusterKey = `${p.categoryId}_${p.subcategoryId}_${p.itemCode || ""}_${p.colorCode || p.colorName || "default"}`;
      const list = clusterIndices.get(clusterKey) || [];
      list.push(i);
      clusterIndices.set(clusterKey, list);
    }

    const skuUnifyUpdates: Array<{ id: string; index: number; sku: string }> = [];
    for (const idxList of clusterIndices.values()) {
      if (idxList.length <= 1) continue;
      const distinctSkus = Array.from(new Set(idxList.map((i) => products[i].sku.trim().toUpperCase())));
      if (distinctSkus.length <= 1) continue;

      const sortedSkus = [...distinctSkus].sort();
      const firstItemCode = (products[idxList[0]].itemCode || "").trim().toUpperCase();
      const canonicalSku = distinctSkus.includes(firstItemCode) ? firstItemCode : sortedSkus[0];

      for (const i of idxList) {
        if (products[i].sku.trim().toUpperCase() !== canonicalSku) {
          skuUnifyUpdates.push({ id: products[i].id, index: i, sku: canonicalSku });
        }
      }
    }

    if (skuUnifyUpdates.length > 0) {
      await prisma.$transaction(
        skuUnifyUpdates.map((u) =>
          prisma.product.update({
            where: { id: u.id },
            data: { sku: u.sku },
          })
        )
      );
      for (const u of skuUnifyUpdates) {
        products[u.index].sku = u.sku;
      }
    }

    return NextResponse.json({ products, categories, manufacturers, collections });
  } catch (err: any) {
    return NextResponse.json({ error: "Lỗi tải danh sách sản phẩm: " + err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
    const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "EDIT" });
    if (error || !companyId) return error;

  try {
    const body = await request.json();
    const {
      name,
      brandName,
      categoryName,
      categoryCodeLetter,
      subcategoryName,
      subcategoryCodeLetter,
      manufacturerId,
      collectionId,
      collectionName,
      collectionCode,
      colorName,
      sizeName,
      unit,
      costPrice,
      sellingPrice,
      costType,
      costBreakdown,
      targetMargin,
      pricingStrategy,
      suggestedPrice,
      channelPrices,
      variantPrices,
      imageUrl,
      description,
    } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Tên sản phẩm không được để trống" }, { status: 400 });
    }
    if (!categoryName || !categoryName.trim()) {
      return NextResponse.json({ error: "Loại hàng không được để trống" }, { status: 400 });
    }
    if (!subcategoryName || !subcategoryName.trim()) {
      return NextResponse.json({ error: "Chủng loại sản phẩm không được để trống" }, { status: 400 });
    }

    const catNameTrimmed = categoryName.trim();
    const subcatNameTrimmed = subcategoryName.trim();

    // 1. Find or create Category
    let category = await prisma.category.findUnique({
      where: { companyId_name: { companyId, name: catNameTrimmed } },
    });

    if (!category) {
      const catCount = await prisma.category.count({ where: { companyId } });
      const codeLetter = categoryCodeLetter && String(categoryCodeLetter).trim()
        ? String(categoryCodeLetter).trim().slice(0, 1).toUpperCase()
        : indexToLetter(catCount);
      const codeNumeric = String((catCount % 9) + 1);

      category = await prisma.category.create({
        data: {
          companyId,
          name: catNameTrimmed,
          codeLetter,
          codeNumeric,
        },
      });
    }

    // 2. Find or create Subcategory
    let subcategory = await prisma.subcategory.findUnique({
      where: { categoryId_name: { categoryId: category.id, name: subcatNameTrimmed } },
    });

    if (!subcategory) {
      const subcatCount = await prisma.subcategory.count({ where: { categoryId: category.id } });
      const codeLetter = subcategoryCodeLetter && String(subcategoryCodeLetter).trim()
        ? String(subcategoryCodeLetter).trim().slice(0, 1).toUpperCase()
        : indexToLetter(subcatCount);
      const codeNumeric = String((subcatCount % 9) + 1);

      subcategory = await prisma.subcategory.create({
        data: {
          companyId,
          categoryId: category.id,
          name: subcatNameTrimmed,
          codeLetter,
          codeNumeric,
        },
      });
    }

    // 3. Find Manufacturer
    let manufacturerCode = "000";
    let selectedManufacturerId = manufacturerId || null;

    if (selectedManufacturerId) {
      const m = await prisma.manufacturer.findUnique({
        where: { id: selectedManufacturerId },
      });
      if (m) {
        manufacturerCode = m.code;
      }
    }

    // 3b. Resolve Collection / Season
    let selectedCollectionId = collectionId || null;
    let finalCollectionName: string | null = null;
    let finalCollectionCode: string | null = null;

    if (selectedCollectionId) {
      const col = await prisma.productCollection.findFirst({
        where: { id: selectedCollectionId, companyId },
      });
      if (col) {
        finalCollectionName = col.name;
        finalCollectionCode = col.code;
      } else {
        selectedCollectionId = null;
      }
    } else if (collectionName && collectionName.trim()) {
      const trimmedColName = collectionName.trim();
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
      selectedCollectionId = col.id;
      finalCollectionName = col.name;
      finalCollectionCode = col.code;
    }

    // 4. Parse Variants from Dynamic Classification Groups OR Legacy Colors/Sizes
    const { classificationGroups, previewSkus, previewBarcodes } = body as {
      classificationGroups?: Array<{
        id?: string;
        name: string;
        options: string[];
      }>;
      previewSkus?: Record<string, string>;
      previewBarcodes?: Record<string, string>;
    };

    // Fetch all existing SKUs & Barcodes to guarantee 100% uniqueness (Adidas 6-char SKU + Fixed Retail EAN-8 Barcode)
    const existingProducts = await prisma.product.findMany({
      where: { companyId },
      select: { sku: true, barcode: true },
    });
    const usedSkus = new Set(existingProducts.map((p) => p.sku.trim().toUpperCase()).filter(Boolean));
    const usedBarcodes = new Set(existingProducts.map((p) => p.barcode.trim()).filter(Boolean));

    const {
      generateAdidasSkus,
      generateAdidasSku,
      generateFixedRetailBarcode,
      isAdidasStyleSku,
      getClassificationOptionCode,
      generateBrandCode,
    } = await import("@/lib/sku-engine");

    const createdProducts = [];
    const bObj = generateBrandCode(brandName);

    // Check if dynamic classification groups were submitted
    const validGroups = Array.isArray(classificationGroups)
      ? classificationGroups
          .map((g) => ({
            name: (g.name || "").trim(),
            options: Array.isArray(g.options)
              ? Array.from(new Set(g.options.map((o) => (o || "").trim()).filter(Boolean)))
              : [],
          }))
          .filter((g) => g.name && g.options.length > 0)
          .slice(0, 3)
      : null;

    if (validGroups && validGroups.length > 0) {
      // DYNAMIC TIERS GENERATION (1 to 3 groups)
      // Adidas Standard: 1 single 6-char SKU per Product/Style-Character cluster (Tier 1),
      // while all sub-variants (e.g., Unseal/Newseal, S/M/L) SHARE that exact 1 SKU and are differentiated by their unique EAN-8 Barcode!
      type VariantCombo = {
        skuGroupKey: string;
        tierAttrs: Array<{ groupName: string; optionName: string; code: string }>;
        tierCodes: string[];
        colorName: string | null;
        colorCode: string | null;
        sizeName: string | null;
        sizeCode: string | null;
      };

      const combos: VariantCombo[] = [];

      if (validGroups.length === 1) {
        const g1 = validGroups[0];
        const isSubOnly = isSubVariantGroupName(g1.name);
        g1.options.forEach((opt1, idx1) => {
          const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
          combos.push({
            skuGroupKey: isSubOnly ? "__SHARED_SINGLE__" : opt1,
            tierAttrs: [{ groupName: g1.name, optionName: opt1, code: c1 }],
            tierCodes: [c1],
            colorName: isSubOnly ? null : opt1,
            colorCode: isSubOnly ? null : c1,
            sizeName: isSubOnly ? opt1 : null,
            sizeCode: isSubOnly ? c1 : null,
          });
        });
      } else if (validGroups.length === 2) {
        const [g1, g2] = validGroups;
        g1.options.forEach((opt1, idx1) => {
          const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
          g2.options.forEach((opt2, idx2) => {
            const c2 = getClassificationOptionCode(g2.name, opt2, idx2);
            combos.push({
              skuGroupKey: opt1,
              tierAttrs: [
                { groupName: g1.name, optionName: opt1, code: c1 },
                { groupName: g2.name, optionName: opt2, code: c2 },
              ],
              tierCodes: [c1, c2],
              colorName: opt1,
              colorCode: c1,
              sizeName: opt2,
              sizeCode: c2,
            });
          });
        });
      } else if (validGroups.length === 3) {
        const [g1, g2, g3] = validGroups;
        g1.options.forEach((opt1, idx1) => {
          const c1 = getClassificationOptionCode(g1.name, opt1, idx1);
          g2.options.forEach((opt2, idx2) => {
            const c2 = getClassificationOptionCode(g2.name, opt2, idx2);
            g3.options.forEach((opt3, idx3) => {
              const c3 = getClassificationOptionCode(g3.name, opt3, idx3);
              combos.push({
                skuGroupKey: opt1,
                tierAttrs: [
                  { groupName: g1.name, optionName: opt1, code: c1 },
                  { groupName: g2.name, optionName: opt2, code: c2 },
                  { groupName: g3.name, optionName: opt3, code: c3 },
                ],
                tierCodes: [c1, c2, c3],
                colorName: opt1,
                colorCode: c1,
                sizeName: `${opt2} • ${opt3}`,
                sizeCode: c2,
              });
            });
          });
        });
      }

      // Generate 1 unique 6-char Adidas SKU per distinct skuGroupKey (Tier-1 cluster), shared by all its sub-variants!
      const distinctGroupKeys = Array.from(new Set(combos.map((c) => c.skuGroupKey)));
      const fallbackBlock = generateAdidasSkus(distinctGroupKeys.length, usedSkus);
      const skuByGroupKey = new Map<string, string>();

      distinctGroupKeys.forEach((gKey, gIdx) => {
        const firstComboForGroup = combos.find((c) => c.skuGroupKey === gKey);
        const firstComboKey = firstComboForGroup
          ? firstComboForGroup.tierAttrs.map((a) => a.optionName).join(" • ")
          : "";
        const candidatePreview =
          previewSkus?.[gKey]?.trim().toUpperCase() ||
          (firstComboKey ? previewSkus?.[firstComboKey]?.trim().toUpperCase() : undefined);

        let chosenSku: string;
        if (candidatePreview && isAdidasStyleSku(candidatePreview) && !usedSkus.has(candidatePreview)) {
          chosenSku = candidatePreview;
        } else if (fallbackBlock[gIdx] && !usedSkus.has(fallbackBlock[gIdx])) {
          chosenSku = fallbackBlock[gIdx];
        } else {
          chosenSku = generateAdidasSku(usedSkus);
        }
        usedSkus.add(chosenSku);
        skuByGroupKey.set(gKey, chosenSku);
      });

      const assignedSkus: string[] = combos.map((combo) => skuByGroupKey.get(combo.skuGroupKey) || generateAdidasSku(usedSkus));

      // Use the first generated 6-char SKU as the permanent unique itemCode for grouping this product line
      const itemCode = assignedSkus[0];

      for (let idx = 0; idx < combos.length; idx++) {
        const combo = combos[idx];
        const sku = assignedSkus[idx];
        const comboKey = combo.tierAttrs.map((a) => a.optionName).join(" • ");
        const candidateBarcode = previewBarcodes?.[comboKey]?.trim();
        const barcode =
          candidateBarcode && isValidRetailBarcode(candidateBarcode) && !usedBarcodes.has(candidateBarcode)
            ? candidateBarcode
            : generateFixedRetailBarcode(usedBarcodes);
        usedBarcodes.add(barcode);
        const vPrice =
          variantPrices && typeof variantPrices === "object"
            ? variantPrices[comboKey] ||
              (combo.sizeName ? variantPrices[combo.sizeName] : null) ||
              (combo.colorName ? variantPrices[combo.colorName] : null) ||
              variantPrices[sku]
            : null;

        const finalVariantCost =
          vPrice && vPrice.costPrice !== undefined && vPrice.costPrice !== null && vPrice.costPrice !== ""
            ? parseFloat(String(vPrice.costPrice)) || 0
            : parseFloat(costPrice) || 0;
        const finalVariantSelling =
          vPrice && vPrice.sellingPrice !== undefined && vPrice.sellingPrice !== null && vPrice.sellingPrice !== ""
            ? parseFloat(String(vPrice.sellingPrice)) || 0
            : parseFloat(sellingPrice) || 0;
        const finalVariantSuggested =
          vPrice && vPrice.suggestedPrice !== undefined && vPrice.suggestedPrice !== null
            ? parseFloat(String(vPrice.suggestedPrice)) || 0
            : suggestedPrice !== undefined && suggestedPrice !== null
            ? parseFloat(suggestedPrice)
            : 0;
        const finalVariantChannels =
          vPrice && vPrice.channelPrices ? vPrice.channelPrices : channelPrices ? channelPrices : undefined;

        const product = await prisma.product.create({
          data: {
            companyId,
            categoryId: category.id,
            subcategoryId: subcategory.id,
            manufacturerId: selectedManufacturerId,
            collectionId: selectedCollectionId,
            collectionName: finalCollectionName,
            collectionCode: finalCollectionCode,
            name: name.trim(),
            brandName: bObj.brandName || null,
            brandCode: bObj.brandCode || null,
            itemCode,
            colorName: combo.colorName,
            colorCode: combo.colorCode,
            sizeName: combo.sizeName,
            sizeCode: combo.sizeCode,
            classificationAttributes: combo.tierAttrs as any,
            sku,
            barcode,
            unit: unit ? unit.trim() : "Cái",
            costPrice: finalVariantCost,
            sellingPrice: finalVariantSelling,
            costType: costType || "PURCHASED",
            costBreakdown: costBreakdown ? costBreakdown : undefined,
            targetMargin: targetMargin !== undefined && targetMargin !== null ? parseFloat(targetMargin) : null,
            pricingStrategy: pricingStrategy || "MARGIN",
            suggestedPrice: finalVariantSuggested,
            channelPrices: finalVariantChannels,
            imageUrl: imageUrl ? imageUrl.trim() : null,
            description: description ? description.trim() : null,
          },
          include: {
            category: true,
            subcategory: true,
            manufacturer: true,
            collection: true,
          },
        });
        createdProducts.push(product);
      }
    } else if (validGroups && validGroups.length === 0) {
      // 0 GROUPS: SINGLE ITEM (6-CHARACTER ADIDAS SKU + FIXED RETAIL BARCODE)
      const singlePreview = previewSkus?.["__SINGLE__"]?.trim().toUpperCase();
      const sku =
        singlePreview && isAdidasStyleSku(singlePreview) && !usedSkus.has(singlePreview)
          ? singlePreview
          : generateAdidasSku(usedSkus);
      usedSkus.add(sku);
      const itemCode = sku;
      const singlePreviewBarcode = previewBarcodes?.["__SINGLE__"]?.trim();
      const barcode =
        singlePreviewBarcode && isValidRetailBarcode(singlePreviewBarcode) && !usedBarcodes.has(singlePreviewBarcode)
          ? singlePreviewBarcode
          : generateFixedRetailBarcode(usedBarcodes);
      usedBarcodes.add(barcode);

      const product = await prisma.product.create({
        data: {
          companyId,
          categoryId: category.id,
          subcategoryId: subcategory.id,
          manufacturerId: selectedManufacturerId,
          collectionId: selectedCollectionId,
          collectionName: finalCollectionName,
          collectionCode: finalCollectionCode,
          name: name.trim(),
          brandName: bObj.brandName || null,
          brandCode: bObj.brandCode || null,
          itemCode,
          colorName: null,
          colorCode: null,
          sizeName: null,
          sizeCode: null,
          classificationAttributes: [],
          sku,
          barcode,
          unit: unit ? unit.trim() : "Cái",
          costPrice: parseFloat(costPrice) || 0,
          sellingPrice: parseFloat(sellingPrice) || 0,
          costType: costType || "PURCHASED",
          costBreakdown: costBreakdown ? costBreakdown : undefined,
          targetMargin: targetMargin !== undefined && targetMargin !== null ? parseFloat(targetMargin) : null,
          pricingStrategy: pricingStrategy || "MARGIN",
          suggestedPrice: suggestedPrice !== undefined && suggestedPrice !== null ? parseFloat(suggestedPrice) : 0,
          channelPrices: channelPrices ? channelPrices : undefined,
          imageUrl: imageUrl ? imageUrl.trim() : null,
          description: description ? description.trim() : null,
        },
        include: {
          category: true,
          subcategory: true,
          manufacturer: true,
          collection: true,
        },
      });
      createdProducts.push(product);
    } else {
      // LEGACY FALLBACK (rawColors & rawSizes) -> 1 6-char Adidas SKU per color, shared across sizes, unique EAN-8 Barcode per variant
      const rawColors = (colorName || "").split(",").map((c: string) => c.trim()).filter(Boolean);
      const rawSizes = (sizeName || "").split(",").map((s: string) => s.trim()).filter(Boolean);
      const colors = rawColors.length > 0 ? rawColors : [""];
      const sizes = rawSizes.length > 0 ? rawSizes : [""];

      const skuBlock = generateAdidasSkus(colors.length, usedSkus);
      const itemCode = skuBlock[0];

      for (let cIdx = 0; cIdx < colors.length; cIdx++) {
        const cName = colors[cIdx];
        const colorSku = skuBlock[cIdx] || generateAdidasSku(usedSkus);
        usedSkus.add(colorSku);

        for (const sName of sizes) {
          const colorCode = getColorCode(cName);
          const sizeCode = getSizeCode(sName);
          const sku = colorSku;
          const barcode = generateFixedRetailBarcode(usedBarcodes);
          usedBarcodes.add(barcode);

          const product = await prisma.product.create({
            data: {
              companyId,
              categoryId: category.id,
              subcategoryId: subcategory.id,
              manufacturerId: selectedManufacturerId,
              collectionId: selectedCollectionId,
              collectionName: finalCollectionName,
              collectionCode: finalCollectionCode,
              name: name.trim(),
              brandName: bObj.brandName || null,
              brandCode: bObj.brandCode || null,
              itemCode,
              colorName: cName || null,
              colorCode,
              sizeName: sName || null,
              sizeCode,
              sku,
              barcode,
              unit: unit ? unit.trim() : "Cái",
              costPrice: parseFloat(costPrice) || 0,
              sellingPrice: parseFloat(sellingPrice) || 0,
              costType: costType || "PURCHASED",
              costBreakdown: costBreakdown ? costBreakdown : undefined,
              targetMargin: targetMargin !== undefined && targetMargin !== null ? parseFloat(targetMargin) : null,
              pricingStrategy: pricingStrategy || "MARGIN",
              suggestedPrice: suggestedPrice !== undefined && suggestedPrice !== null ? parseFloat(suggestedPrice) : 0,
              channelPrices: channelPrices ? channelPrices : undefined,
              imageUrl: imageUrl ? imageUrl.trim() : null,
              description: description ? description.trim() : null,
            },
            include: {
              category: true,
              subcategory: true,
              manufacturer: true,
              collection: true,
            },
          });
          createdProducts.push(product);
        }
      }
    }

    if (user && createdProducts.length > 0) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "CREATE",
        module: "products",
        targetType: "Product",
        targetId: createdProducts[0].id,
        targetName: createdProducts[0].name,
        description: `Đã tạo ${createdProducts.length} biến thể sản phẩm: ${createdProducts[0].name}`,
        details: {
          count: createdProducts.length,
          name: createdProducts[0].name,
          category: categoryName,
          brand: brandName,
        },
      });
    }

    return NextResponse.json({
      count: createdProducts.length,
      product: createdProducts[0],
      products: createdProducts,
      message: `Đã tạo ${createdProducts.length} biến thể sản phẩm thành công`,
    });
  } catch (err: any) {
    console.error("POST /api/products error:", err);
    return NextResponse.json({ error: "Lỗi tạo sản phẩm: " + err.message }, { status: 500 });
  }
}
