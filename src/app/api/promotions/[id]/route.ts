import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-logger";
import type { PromotionType } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  try {
    const promotion = await prisma.promotion.findFirst({
      where: { id, companyId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                barcode: true,
                sellingPrice: true,
                costPrice: true,
                imageUrl: true,
                stockQuantity: true,
                colorName: true,
                sizeName: true,
                classificationAttributes: true,
                category: { select: { id: true, name: true } },
                subcategory: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!promotion) {
      return NextResponse.json({ error: "Không tìm thấy chương trình khuyến mãi" }, { status: 404 });
    }

    const now = new Date();
    let computedStatus: "UPCOMING" | "ACTIVE" | "EXPIRED" | "PAUSED" = "ACTIVE";
    if (!promotion.isActive) {
      computedStatus = "PAUSED";
    } else if (now < new Date(promotion.startDate)) {
      computedStatus = "UPCOMING";
    } else if (now > new Date(promotion.endDate)) {
      computedStatus = "EXPIRED";
    }

    return NextResponse.json({ promotion: { ...promotion, computedStatus } });
  } catch (err: any) {
    console.error("GET /api/promotions/[id] error:", err);
    return NextResponse.json({ error: "Lỗi tải thông tin khuyến mãi: " + err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Params) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  try {
    const existing = await prisma.promotion.findFirst({
      where: { id, companyId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy chương trình khuyến mãi" }, { status: 404 });
    }

    const body = await request.json();
    const {
      name,
      type,
      subType,
      startDate,
      endDate,
      isActive,
      orderLimit,
      addonLimit,
      tiers,
      description,
      items,
    } = body;

    const start = startDate ? new Date(startDate) : existing.startDate;
    const end = endDate ? new Date(endDate) : existing.endDate;

    if (start >= end) {
      return NextResponse.json(
        { error: "Thời gian kết thúc phải sau thời gian bắt đầu" },
        { status: 400 }
      );
    }

    const validItems: any[] = Array.isArray(items) ? items : [];

    // Transaction to update promotion & replace items
    const updated = await prisma.$transaction(async (tx) => {
      // 1. Delete existing items
      await tx.promotionItem.deleteMany({
        where: { promotionId: id, companyId },
      });

      // 2. Update promotion
      const promo = await tx.promotion.update({
        where: { id },
        data: {
          name: name ? String(name).trim() : existing.name,
          type: type && ["DISCOUNT", "COMBO", "ADDON_DEAL"].includes(type) ? (type as PromotionType) : existing.type,
          subType: subType !== undefined ? subType : existing.subType,
          startDate: start,
          endDate: end,
          isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
          orderLimit: orderLimit !== undefined && orderLimit !== null ? Number(orderLimit) : existing.orderLimit,
          addonLimit: addonLimit !== undefined && addonLimit !== null ? Number(addonLimit) : existing.addonLimit,
          tiers: tiers !== undefined ? tiers : existing.tiers,
          description: description !== undefined ? description : existing.description,
          items: {
            create: validItems.map((item: any) => ({
              companyId,
              productId: item.productId,
              itemType: item.itemType || "DISCOUNT",
              originalPrice: Number(item.originalPrice) || 0,
              discountType: item.discountType || null,
              discountValue: item.discountValue !== undefined && item.discountValue !== null ? Number(item.discountValue) : null,
              specialPrice: item.specialPrice !== undefined && item.specialPrice !== null ? Number(item.specialPrice) : null,
              promoStock: item.promoStock !== undefined && item.promoStock !== null ? Number(item.promoStock) : null,
              purchaseLimit: item.purchaseLimit !== undefined && item.purchaseLimit !== null ? Number(item.purchaseLimit) : null,
              isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      return promo;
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
        targetType: "Promotion",
        targetId: updated.id,
        targetName: updated.name,
        description: `Đã cập nhật khuyến mãi: "${updated.name}" (${validItems.length} sản phẩm)`,
      });
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PUT /api/promotions/[id] error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật khuyến mãi: " + err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  try {
    const existing = await prisma.promotion.findFirst({
      where: { id, companyId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy chương trình khuyến mãi" }, { status: 404 });
    }

    const body = await request.json();
    const updated = await prisma.promotion.update({
      where: { id },
      data: {
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : !existing.isActive,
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
        targetType: "Promotion",
        targetId: updated.id,
        targetName: updated.name,
        description: `Đã ${updated.isActive ? "bật" : "tạm dừng"} khuyến mãi "${updated.name}"`,
      });
    }

    return NextResponse.json(updated);
  } catch (err: any) {
    console.error("PATCH /api/promotions/[id] error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật trạng thái khuyến mãi: " + err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "DELETE",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  try {
    const existing = await prisma.promotion.findFirst({
      where: { id, companyId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy chương trình khuyến mãi" }, { status: 404 });
    }

    await prisma.promotion.delete({
      where: { id },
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
        targetType: "Promotion",
        targetId: existing.id,
        targetName: existing.name,
        description: `Đã xoá khuyến mãi: "${existing.name}"`,
      });
    }

    return NextResponse.json({ success: true, message: `Đã xoá khuyến mãi "${existing.name}"` });
  } catch (err: any) {
    console.error("DELETE /api/promotions/[id] error:", err);
    return NextResponse.json({ error: "Lỗi xoá khuyến mãi: " + err.message }, { status: 500 });
  }
}

