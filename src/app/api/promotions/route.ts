import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { logActivity } from "@/lib/activity-logger";
import type { PromotionType } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "products",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") as PromotionType | null;
    const status = searchParams.get("status"); // ALL | UPCOMING | ACTIVE | EXPIRED | PAUSED
    const search = searchParams.get("search")?.trim().toLowerCase();

    const where: any = { companyId };
    if (type && ["DISCOUNT", "COMBO", "ADDON_DEAL"].includes(type)) {
      where.type = type;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        {
          items: {
            some: {
              product: {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { sku: { contains: search, mode: "insensitive" } },
                ],
              },
            },
          },
        },
      ];
    }

    const promotions = await prisma.promotion.findMany({
      where,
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
        _count: {
          select: { items: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const formatted = promotions.map((p) => {
      let computedStatus: "UPCOMING" | "ACTIVE" | "EXPIRED" | "PAUSED" = "ACTIVE";
      if (!p.isActive) {
        computedStatus = "PAUSED";
      } else if (now < new Date(p.startDate)) {
        computedStatus = "UPCOMING";
      } else if (now > new Date(p.endDate)) {
        computedStatus = "EXPIRED";
      } else {
        computedStatus = "ACTIVE";
      }

      return {
        ...p,
        computedStatus,
      };
    });

    const filtered = status && status !== "ALL"
      ? formatted.filter((p) => p.computedStatus === status)
      : formatted;

    return NextResponse.json({ promotions: filtered });
  } catch (err: any) {
    console.error("GET /api/promotions error:", err);
    return NextResponse.json(
      { error: "Lỗi tải danh sách khuyến mãi: " + err.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { error, companyId, user } = await requireAuth(["OWNER", "ADMIN"], {
    module: "products",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const {
      name,
      type,
      subType,
      startDate,
      endDate,
      orderLimit,
      addonLimit,
      tiers,
      description,
      items,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên chương trình khuyến mãi" },
        { status: 400 }
      );
    }

    if (!type || !["DISCOUNT", "COMBO", "ADDON_DEAL"].includes(type)) {
      return NextResponse.json(
        { error: "Loại khuyến mãi không hợp lệ" },
        { status: 400 }
      );
    }

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "Vui lòng chọn thời gian bắt đầu và kết thúc chương trình" },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: "Thời gian áp dụng không đúng định dạng ngày giờ" },
        { status: 400 }
      );
    }

    if (start >= end) {
      return NextResponse.json(
        { error: "Thời gian kết thúc phải sau thời gian bắt đầu" },
        { status: 400 }
      );
    }

    const validItems: any[] = Array.isArray(items) ? items : [];

    const createdPromotion = await prisma.promotion.create({
      data: {
        companyId,
        name: name.trim(),
        type: type as PromotionType,
        subType: subType || null,
        startDate: start,
        endDate: end,
        isActive: true,
        orderLimit: orderLimit !== undefined && orderLimit !== null ? Number(orderLimit) : 10,
        addonLimit: addonLimit !== undefined && addonLimit !== null ? Number(addonLimit) : 1,
        tiers: tiers ? tiers : null,
        description: description || null,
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

    if (user) {
      const typeLabel =
        type === "DISCOUNT"
          ? "Chương trình giảm giá"
          : type === "COMBO"
          ? "Combo khuyến mãi"
          : "Mua kèm deal sốc";

      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "CREATE",
        module: "products",
        targetType: "Promotion",
        targetId: createdPromotion.id,
        targetName: createdPromotion.name,
        description: `Đã tạo ${typeLabel}: "${createdPromotion.name}" (${validItems.length} sản phẩm)`,
      });
    }

    return NextResponse.json(createdPromotion, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/promotions error:", err);
    return NextResponse.json(
      { error: "Lỗi tạo khuyến mãi: " + err.message },
      { status: 500 }
    );
  }
}

