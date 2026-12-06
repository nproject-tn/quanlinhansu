import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import type { FactoryOrderStatus } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const orders = await prisma.factoryOrder.findMany({
      where: { companyId },
      include: {
        items: {
          include: {
            product: true,
          },
          orderBy: { createdAt: "asc" },
        },
        manufacturer: true,
        product: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ orders });
  } catch (err: any) {
    console.error("GET /api/factory-orders error:", err);
    return NextResponse.json(
      { error: "Lỗi tải danh sách đơn đặt NSX: " + err.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const {
      code,
      batchCode,
      manufacturerId,
      manufacturerName,
      productId,
      productName,
      sku,
      colorName,
      sizeName,
      orderQuantity,
      qcPassedQuantity = 0,
      qcFailedQuantity = 0,
      costType = "PURCHASED",
      costBreakdown,
      targetMargin = 0.25,
      suggestedPrice = 0,
      unitCost = 0,
      shippingCost = 0,
      otherCost = 0,
      totalCost = 0,
      orderDate,
      expectedDate,
      receivedDate,
      qcNotes,
      failReasonNotes,
      status = "IN_PRODUCTION",
      batchLabelsPrinted = false,
      items = [],
    } = body;

    if (!code || !code.trim()) {
      return NextResponse.json({ error: "Mã PO không được để trống" }, { status: 400 });
    }
    if (!batchCode || !batchCode.trim()) {
      return NextResponse.json({ error: "Mã lô hàng không được để trống" }, { status: 400 });
    }

    const order = await prisma.factoryOrder.create({
      data: {
        companyId,
        code: code.trim(),
        batchCode: batchCode.trim(),
        manufacturerId: manufacturerId || null,
        manufacturerName: manufacturerName || "Chưa xác định",
        productId: productId || null,
        productName: productName || "",
        sku: sku || null,
        colorName: colorName || null,
        sizeName: sizeName || null,
        orderQuantity: Number(orderQuantity) || 0,
        qcPassedQuantity: Number(qcPassedQuantity) || 0,
        qcFailedQuantity: Number(qcFailedQuantity) || 0,
        costType: costType || "PURCHASED",
        costBreakdown: costBreakdown || null,
        targetMargin: Number(targetMargin) || 0.25,
        unitCost: Number(unitCost) || 0,
        shippingCost: Number(shippingCost) || 0,
        otherCost: Number(otherCost) || 0,
        totalCost: Number(totalCost) || (Number(orderQuantity) * Number(unitCost) + Number(shippingCost) + Number(otherCost)),
        suggestedPrice: Number(suggestedPrice) || 0,
        orderDate: orderDate || new Date().toISOString().slice(0, 10),
        expectedDate: expectedDate || new Date().toISOString().slice(0, 10),
        receivedDate: receivedDate || null,
        qcNotes: qcNotes || null,
        failReasonNotes: failReasonNotes || null,
        status: status as FactoryOrderStatus,
        batchLabelsPrinted: Boolean(batchLabelsPrinted),
        items: {
          create: items.map((item: any) => ({
            companyId,
            productId: item.productId || null,
            productName: item.productName || "",
            sku: item.sku || "",
            colorName: item.colorName || null,
            sizeName: item.sizeName || null,
            orderQuantity: Number(item.orderQuantity) || 0,
            qcPassedQuantity: Number(item.qcPassedQuantity) || 0,
            qcFailedQuantity: Number(item.qcFailedQuantity) || 0,
            unitCost: Number(item.unitCost ?? unitCost) || 0,
            totalCost: Number(item.totalCost) || (Number(item.orderQuantity) * Number(item.unitCost ?? unitCost)),
            suggestedPrice: Number(item.suggestedPrice ?? suggestedPrice) || 0,
          })),
        },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        manufacturer: true,
      },
    });

    // Cập nhật giá bán gợi ý (suggestedPrice), giá các kênh (channelPrices) và đối chiếu giá vốn dự kiến với giá nhập thực tế
    const priceAlerts: Array<{
      productId: string;
      sku: string;
      productName: string;
      oldCostPrice: number;
      newCostPrice: number;
      diffAmount: number;
      diffPercent: number;
      newSuggestedPrice: number;
      newSuggestedShopeePrice: number;
    }> = [];

    try {
      for (const item of items) {
        const itemSuggPrice = Number(item.suggestedPrice ?? suggestedPrice) || 0;
        const itemUnitCost = Number(item.unitCost ?? unitCost) || 0;
        const itemChannelPrices = item.channelPrices || undefined;

        const targetProducts = item.productId
          ? await prisma.product.findMany({ where: { id: item.productId, companyId } })
          : item.sku && item.sku.trim()
          ? await prisma.product.findMany({
              where: {
                companyId,
                sku: item.sku.trim(),
                ...(item.colorName ? { colorName: item.colorName } : {}),
                ...(item.sizeName ? { sizeName: item.sizeName } : {}),
              },
            })
          : [];

        for (const prod of targetProducts) {
          const prevCost = Number(prod.costPrice) || 0;
          const prevBreakdown =
            prod.costBreakdown && typeof prod.costBreakdown === "object" && !Array.isArray(prod.costBreakdown)
              ? (prod.costBreakdown as Record<string, any>)
              : {};

          const diffAmount = itemUnitCost > 0 && prevCost > 0 ? itemUnitCost - prevCost : 0;
          const diffPercent =
            itemUnitCost > 0 && prevCost > 0 ? Math.round((diffAmount / prevCost) * 1000) / 10 : 0;
          const hasLargeVariance =
            prevCost > 0 && itemUnitCost > 0 && (Math.abs(diffPercent) >= 5 || Math.abs(diffAmount) >= 15000);

          const shopeePrice =
            itemChannelPrices?.SHOPEE ||
            Math.ceil(((itemUnitCost + 5700) / Math.max(0.1, 1 - (0.235 + (Number(targetMargin) || 0.3)))) / 1000) * 1000;

          if (hasLargeVariance) {
            priceAlerts.push({
              productId: prod.id,
              sku: prod.sku,
              productName: prod.name,
              oldCostPrice: prevCost,
              newCostPrice: itemUnitCost,
              diffAmount,
              diffPercent,
              newSuggestedPrice: itemSuggPrice,
              newSuggestedShopeePrice: shopeePrice,
            });
          }

          const mergedBreakdown = {
            ...prevBreakdown,
            ...(costBreakdown && typeof costBreakdown === "object" ? costBreakdown : {}),
            ...(prevCost > 0 && prevCost !== itemUnitCost
              ? {
                  previousEstimatedCost: prevCost,
                  actualImportCost: itemUnitCost,
                  costVarianceAmount: diffAmount,
                  costVariancePercent: diffPercent,
                  hasCostVarianceAlert: hasLargeVariance,
                  updatedFromPoCode: code.trim(),
                  updatedAt: new Date().toISOString(),
                }
              : {
                  hasCostVarianceAlert: false,
                }),
          };

          const mergedChannelPrices = {
            ...(prod.channelPrices && typeof prod.channelPrices === "object" ? (prod.channelPrices as Record<string, number>) : {}),
            ...(itemSuggPrice > 0 ? { POS_STORE: itemSuggPrice, WEBSITE: itemSuggPrice } : {}),
            ...(shopeePrice > 0 ? { SHOPEE: shopeePrice } : {}),
            ...(itemChannelPrices && typeof itemChannelPrices === "object" ? itemChannelPrices : {}),
          };

          await prisma.product.update({
            where: { id: prod.id },
            data: {
              ...(itemSuggPrice > 0 && { suggestedPrice: itemSuggPrice }),
              ...(itemUnitCost > 0 && { costPrice: itemUnitCost }),
              ...(costType && { costType }),
              costBreakdown: mergedBreakdown,
              channelPrices: mergedChannelPrices,
            },
          });
        }
      }
    } catch (prodUpdateErr) {
      console.error("Lỗi cập nhật suggestedPrice vào Product:", prodUpdateErr);
    }

    return NextResponse.json({ order, priceAlerts, message: "Tạo đơn đặt NSX thành công" });
  } catch (err: any) {
    console.error("POST /api/factory-orders error:", err);
    return NextResponse.json(
      { error: "Lỗi tạo đơn đặt NSX: " + err.message },
      { status: 500 }
    );
  }
}
