import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

// GET /api/ecommerce/connections - List all connected platforms
export async function GET(_request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const connections = await prisma.ecommerceConnection.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(connections);
  } catch (err: any) {
    console.error("GET /api/ecommerce/connections error:", err);
    return NextResponse.json({ error: "Lỗi tải kết nối sàn TMĐT: " + err.message }, { status: 500 });
  }
}

// POST /api/ecommerce/connections - Connect a new store / platform
export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const { platform, shopId, shopName, accessToken, autoSyncStock, autoSyncOrders, isActive } = body;

    if (!platform || !shopId || !shopName) {
      return NextResponse.json({ error: "Thiếu thông tin sàn TMĐT hoặc Shop ID" }, { status: 400 });
    }

    const connection = await prisma.ecommerceConnection.upsert({
      where: {
        companyId_platform_shopId: {
          companyId,
          platform,
          shopId: shopId.trim(),
        },
      },
      create: {
        companyId,
        platform,
        shopId: shopId.trim(),
        shopName: shopName.trim(),
        accessToken: accessToken || null,
        autoSyncStock: autoSyncStock ?? true,
        autoSyncOrders: autoSyncOrders ?? true,
        isActive: isActive !== undefined ? isActive : true,
      },
      update: {
        shopName: shopName.trim(),
        accessToken: accessToken || undefined,
        autoSyncStock: autoSyncStock !== undefined ? autoSyncStock : true,
        autoSyncOrders: autoSyncOrders !== undefined ? autoSyncOrders : true,
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    return NextResponse.json({ success: true, connection });
  } catch (err: any) {
    console.error("POST /api/ecommerce/connections error:", err);
    return NextResponse.json({ error: "Lỗi lưu kết nối sàn TMĐT: " + err.message }, { status: 500 });
  }
}

// DELETE /api/ecommerce/connections?id=xxx - Disconnect a shop
export async function DELETE(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "DELETE",
  });
  if (error || !companyId) return error;

  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Thiếu ID kết nối sàn" }, { status: 400 });
    }

    const existing = await prisma.ecommerceConnection.findFirst({
      where: { id, companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy kết nối sàn TMĐT" }, { status: 404 });
    }

    await prisma.ecommerceConnection.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Đã ngắt kết nối gian hàng thành công" });
  } catch (err: any) {
    console.error("DELETE /api/ecommerce/connections error:", err);
    return NextResponse.json({ error: "Lỗi ngắt kết nối sàn TMĐT: " + err.message }, { status: 500 });
  }
}

