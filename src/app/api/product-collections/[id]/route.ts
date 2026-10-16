import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { generateCollectionCode } from "@/lib/sku-engine";

export const dynamic = "force-dynamic";

// PUT: Cập nhật Bộ sưu tập / Mùa vụ
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "EDIT" });
  if (error || !companyId) return error;

  try {
    const existing = await prisma.productCollection.findFirst({
      where: { id, companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy bộ sưu tập" }, { status: 404 });
    }

    const body = await request.json();
    const { name, code, description } = body;

    const updateData: any = {};

    if (name !== undefined) {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return NextResponse.json({ error: "Tên bộ sưu tập không được để trống" }, { status: 400 });
      }
      // Check duplicate name with other records
      const duplicateName = await prisma.productCollection.findFirst({
        where: {
          companyId,
          name: { equals: trimmedName, mode: "insensitive" },
          id: { not: id },
        },
      });
      if (duplicateName) {
        return NextResponse.json({ error: `Bộ sưu tập "${trimmedName}" đã tồn tại` }, { status: 400 });
      }
      updateData.name = trimmedName;
    }

    if (code !== undefined) {
      let trimmedCode = code.trim().toUpperCase();
      if (trimmedCode) {
        if (!trimmedCode.startsWith("/")) {
          trimmedCode = `/${trimmedCode}`;
        }
        // Check duplicate code
        const duplicateCode = await prisma.productCollection.findFirst({
          where: {
            companyId,
            code: trimmedCode,
            id: { not: id },
          },
        });
        if (duplicateCode) {
          return NextResponse.json({ error: `Mã bộ sưu tập "${trimmedCode}" đã được sử dụng` }, { status: 400 });
        }
        updateData.code = trimmedCode;
      }
    }

    if (description !== undefined) {
      updateData.description = description?.trim() || null;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const col = await tx.productCollection.update({
        where: { id },
        data: updateData,
        include: {
          _count: {
            select: { products: true },
          },
        },
      });

      // Synchronize collectionName & collectionCode on products if changed
      if (updateData.name || updateData.code) {
        await tx.product.updateMany({
          where: { companyId, collectionId: id },
          data: {
            ...(updateData.name ? { collectionName: updateData.name } : {}),
            ...(updateData.code ? { collectionCode: updateData.code } : {}),
          },
        });
      }

      return col;
    });

    return NextResponse.json({ collection: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// DELETE: Xóa Bộ sưu tập
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], { module: "products", action: "DELETE" });
  if (error || !companyId) return error;

  try {
    const existing = await prisma.productCollection.findFirst({
      where: { id, companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy bộ sưu tập" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Clear collection metadata on products
      await tx.product.updateMany({
        where: { companyId, collectionId: id },
        data: {
          collectionId: null,
          collectionName: null,
          collectionCode: null,
        },
      });

      // Delete collection
      await tx.productCollection.delete({
        where: { id },
      });
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
