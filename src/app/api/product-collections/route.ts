import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { generateCollectionCode } from "@/lib/sku-engine";

export const dynamic = "force-dynamic";

// GET: Lấy danh sách Bộ sưu tập / Mùa vụ
export async function GET() {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], { module: "products", action: "VIEW" });
  if (error || !companyId) return error;

  try {
    const collections = await prisma.productCollection.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json({ collections });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST: Tạo Bộ sưu tập / Mùa vụ mới
export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "EDIT" });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const { name, code, description } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Tên bộ sưu tập / mùa vụ không được để trống" }, { status: 400 });
    }

    const trimmedName = name.trim();

    // Check duplicate name
    const existingName = await prisma.productCollection.findFirst({
      where: {
        companyId,
        name: { equals: trimmedName, mode: "insensitive" },
      },
    });
    if (existingName) {
      return NextResponse.json({ error: `Bộ sưu tập "${trimmedName}" đã tồn tại` }, { status: 400 });
    }

    // Determine code
    let finalCode = (code || "").trim().toUpperCase();
    const existingCollections = await prisma.productCollection.findMany({
      where: { companyId },
      select: { code: true },
    });
    const existingCodes = existingCollections.map((c) => c.code);

    if (!finalCode || !/^\/[A-Z0-9]{3}$/.test(finalCode)) {
      // Auto generate random /[Chữ][Số][Số]
      const preferredChar = trimmedName.charAt(0);
      finalCode = generateCollectionCode(existingCodes, preferredChar);
    } else {
      // Ensure it starts with /
      if (!finalCode.startsWith("/")) {
        finalCode = `/${finalCode}`;
      }
      if (existingCodes.includes(finalCode)) {
        return NextResponse.json({ error: `Mã bộ sưu tập "${finalCode}" đã được sử dụng` }, { status: 400 });
      }
    }

    const newCollection = await prisma.productCollection.create({
      data: {
        companyId,
        name: trimmedName,
        code: finalCode,
        description: description?.trim() || null,
      },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    return NextResponse.json({ collection: newCollection }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
