import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-logger";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "EDIT" });
  if (error || !companyId) return error;

  const { id } = await params;

  try {
    const body = await request.json();
    const {
      name,
      brandName,
      manufacturerId,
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
      imageUrl,
      description,
      collectionId,
      collectionName,
      collectionCode,
    } = body;

    const existing = await prisma.product.findUnique({
      where: { id, companyId },
      include: { category: true, subcategory: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    const {
      getColorCode,
      getSizeCode,
      generateSku,
      generateDynamicSku,
      getClassificationOptionCode,
      generateEan8Barcode,
    } = await import("@/lib/sku-engine");

    const newColorName = colorName !== undefined ? (colorName ? colorName.trim() : null) : existing.colorName;
    const newSizeName = sizeName !== undefined ? (sizeName ? sizeName.trim() : null) : existing.sizeName;

    const existingAttrs =
      existing.classificationAttributes && Array.isArray(existing.classificationAttributes)
        ? ([...(existing.classificationAttributes as any[])] as Array<{
            groupName: string;
            optionName: string;
            code: string;
          }>)
        : null;

    let colorCode = existing.colorCode || getColorCode(newColorName || "");
    let sizeCode = existing.sizeCode || getSizeCode(newSizeName || "");
    let updatedClassificationAttrs: any = existing.classificationAttributes;

    if (existingAttrs && existingAttrs.length > 0) {
      const nextAttrs = existingAttrs.map((a) => ({ ...a }));
      if (newColorName !== existing.colorName) {
        const g1Name = nextAttrs[0]?.groupName || "Màu sắc";
        colorCode = newColorName ? getClassificationOptionCode(g1Name, newColorName, 0) : "00";
        if (nextAttrs[0]) {
          nextAttrs[0].optionName = newColorName || "";
          nextAttrs[0].code = colorCode;
        }
      }
      if (newSizeName !== existing.sizeName) {
        if (nextAttrs.length >= 2) {
          const g2Name = nextAttrs[1]?.groupName || "Size";
          sizeCode = newSizeName ? getClassificationOptionCode(g2Name, newSizeName, 0) : "00";
          nextAttrs[1].optionName = newSizeName || "";
          nextAttrs[1].code = sizeCode;
        } else if (newSizeName) {
          sizeCode = getClassificationOptionCode("Size", newSizeName, 0);
          nextAttrs.push({ groupName: "Size", optionName: newSizeName, code: sizeCode });
        }
      }
      updatedClassificationAttrs = nextAttrs;
    } else {
      if (newColorName !== existing.colorName) {
        colorCode = getColorCode(newColorName || "");
      }
      if (newSizeName !== existing.sizeName) {
        sizeCode = getSizeCode(newSizeName || "");
      }
    }

    let newSku = existing.sku;
    if (body.sku && typeof body.sku === "string" && body.sku.trim()) {
      newSku = body.sku.trim();
    } else if (newColorName !== existing.colorName || newSizeName !== existing.sizeName) {
      if (updatedClassificationAttrs && Array.isArray(updatedClassificationAttrs) && updatedClassificationAttrs.length > 0) {
        const tierCodes = updatedClassificationAttrs.map((a: any) => a.code || "01");
        newSku = generateDynamicSku(existing.category.codeLetter, existing.subcategory.codeLetter, existing.itemCode, tierCodes);
      } else {
        newSku = generateSku(
          existing.category.codeLetter,
          existing.subcategory.codeLetter,
          existing.itemCode,
          colorCode,
          sizeCode
        );
      }
    }

    let newBarcode = existing.barcode;
    let needsReprint = existing.barcodeNeedsReprint;

    const targetMfrId = manufacturerId !== undefined ? (manufacturerId || null) : existing.manufacturerId;
    if (targetMfrId !== existing.manufacturerId) {
      let mCode = "000";
      if (targetMfrId) {
        const m = await prisma.manufacturer.findUnique({ where: { id: targetMfrId } });
        if (m) mCode = m.code;
      }
      newBarcode = generateEan8Barcode(mCode, existing.itemCode);
      needsReprint = true;
    }

    // Resolve Collection updates
    let targetCollectionId = existing.collectionId;
    let targetCollectionName = existing.collectionName;
    let targetCollectionCode = existing.collectionCode;

    if (collectionId !== undefined) {
      if (collectionId === null || collectionId === "") {
        targetCollectionId = null;
        targetCollectionName = null;
        targetCollectionCode = null;
      } else {
        const col = await prisma.productCollection.findFirst({
          where: { id: collectionId, companyId },
        });
        if (col) {
          targetCollectionId = col.id;
          targetCollectionName = col.name;
          targetCollectionCode = col.code;
        }
      }
    } else if (collectionName !== undefined) {
      const trimmedColName = (collectionName || "").trim();
      if (!trimmedColName) {
        targetCollectionId = null;
        targetCollectionName = null;
        targetCollectionCode = null;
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
        targetCollectionId = col.id;
        targetCollectionName = col.name;
        targetCollectionCode = col.code;
      }
    }

    const updated = await prisma.product.update({
      where: { id, companyId },
      data: {
        name: name !== undefined ? name.trim() : existing.name,
        brandName: brandName !== undefined ? (brandName ? brandName.trim() : null) : existing.brandName,
        manufacturerId: targetMfrId,
        collectionId: targetCollectionId,
        collectionName: targetCollectionName,
        collectionCode: targetCollectionCode,
        colorName: newColorName,
        colorCode,
        sizeName: newSizeName,
        sizeCode,
        classificationAttributes: updatedClassificationAttrs !== undefined ? updatedClassificationAttrs : existing.classificationAttributes,
        sku: newSku,
        barcode: newBarcode,
        barcodeNeedsReprint: needsReprint,
        unit: unit ? unit.trim() : existing.unit,
        costPrice: costPrice !== undefined ? parseFloat(costPrice) : existing.costPrice,
        sellingPrice: sellingPrice !== undefined ? parseFloat(sellingPrice) : existing.sellingPrice,
        costType: costType !== undefined ? costType : existing.costType,
        costBreakdown: costBreakdown !== undefined ? costBreakdown : existing.costBreakdown,
        targetMargin: targetMargin !== undefined ? (targetMargin !== null ? parseFloat(targetMargin) : null) : existing.targetMargin,
        pricingStrategy: pricingStrategy !== undefined ? pricingStrategy : existing.pricingStrategy,
        suggestedPrice: suggestedPrice !== undefined ? (suggestedPrice !== null ? parseFloat(suggestedPrice) : 0) : existing.suggestedPrice,
        channelPrices: channelPrices !== undefined ? channelPrices : existing.channelPrices,
        imageUrl: imageUrl !== undefined ? (imageUrl ? imageUrl.trim() : null) : existing.imageUrl,
        description: description !== undefined ? (description ? description.trim() : null) : existing.description,
      },
      include: {
        category: true,
        subcategory: true,
        manufacturer: true,
        collection: true,
      },
    });

    if (user) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "UPDATE",
        module: "products",
        targetType: "Product",
        targetId: updated.id,
        targetName: updated.name,
        description: `Đã cập nhật sản phẩm: ${updated.name} (SKU: ${updated.sku})`,
        details: {
          name: updated.name,
          sku: updated.sku,
          sellingPrice: updated.sellingPrice,
          costPrice: updated.costPrice,
        },
      });
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: "Lỗi cập nhật sản phẩm: " + err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "DELETE" });
  if (error || !companyId) return error;

  const { id } = await params;

  try {
    const existing = await prisma.product.findUnique({
      where: { id, companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }

    await prisma.factoryOrderItem.deleteMany({
      where: { companyId, productId: id },
    });

    await prisma.product.delete({
      where: { id, companyId },
    });

    if (user) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "DELETE",
        module: "products",
        targetType: "Product",
        targetId: existing.id,
        targetName: existing.name,
        description: `Đã xoá biến thể sản phẩm: ${existing.name} (SKU: ${existing.sku})`,
      });
    }

    return NextResponse.json({ success: true, message: "Đã xóa biến thể sản phẩm thành công" });
  } catch (err: any) {
    return NextResponse.json({ error: "Lỗi xoá sản phẩm: " + err.message }, { status: 500 });
  }
}
