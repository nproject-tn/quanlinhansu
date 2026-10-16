import { NextResponse } from "next/server";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { retryStoreMutationWithoutLogo } from "@/lib/store-logo-fallback";
import { storeSchema } from "@/lib/validations";
import { logActivity } from "@/lib/activity-logger";
import { parseDateOnly } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const authCheck = await requireAuth(["OWNER"], { module: "store", action: "EDIT" });
  if (authCheck.error || !authCheck.companyId) return authCheck.error;

  const { companyId, user } = authCheck;
  const { id } = await params;
  const body = await request.json();
  const parsed = storeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const { logoUrl: _logoUrl, ...dataWithoutLogo } = parsed.data;
    const { result: store, logoPendingMigration } = await retryStoreMutationWithoutLogo(
      Boolean(parsed.data.logoUrl),
      () =>
        prisma.store.update({
          where: { id, companyId },
          data: parsed.data,
        }),
      () =>
        prisma.store.update({
          where: { id, companyId },
          data: dataWithoutLogo,
        })
    );

    if (user) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "UPDATE",
        module: "store",
        targetType: "Store",
        targetId: store.id,
        targetName: store.name,
        description: `Đã cập nhật thông tin cửa hàng: ${store.name}`,
        details: {
          name: store.name,
          address: store.address,
        },
      });
    }

    return NextResponse.json({ ...store, logoPendingMigration });
  } catch (updateError) {
    console.error("PUT /api/stores/[id] failed", updateError);
    return NextResponse.json({ error: "Không cập nhật được cửa hàng" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const authCheck = await requireAuth(["OWNER"], { module: "store", action: "DELETE" });
  if (authCheck.error || !authCheck.companyId) return authCheck.error;

  const { companyId, user } = authCheck;
  const { id } = await params;

  const existingStore = await prisma.store.findUnique({
    where: { id, companyId },
    select: { name: true }
  });
  if (!existingStore) {
    return NextResponse.json({ error: "Cửa hàng không tồn tại" }, { status: 404 });
  }

  const now = new Date();
  now.setUTCHours(now.getUTCHours() + 7);
  const todayStr = format(now, "yyyy-MM-dd");
  const todayDate = parseDateOnly(todayStr);

  const pastAssignmentsCount = await prisma.shiftAssignment.count({
    where: {
      storeId: id,
      companyId,
      date: { lte: todayDate },
      employeeId: { not: null },
    },
  });

  const futureAssignmentsCount = await prisma.shiftAssignment.count({
    where: {
      storeId: id,
      companyId,
      date: { gt: todayDate },
    },
  });

  // 1. Xoá toàn bộ ca phân công ở tương lai của cửa hàng này
  if (futureAssignmentsCount > 0) {
    await prisma.shiftAssignment.deleteMany({
      where: {
        storeId: id,
        companyId,
        date: { gt: todayDate },
      },
    });
  }

  // 2. Xoá toàn bộ ca trống chưa có người làm (employeeId: null)
  await prisma.shiftAssignment.deleteMany({
    where: {
      storeId: id,
      companyId,
      employeeId: null,
    },
  });

  // 3. Nếu có ca trong quá khứ đã có nhân viên làm:
  // Giữ lại dữ liệu lịch sử -> ẩn cửa hàng (isActive = false) và đánh dấu tất cả template của cửa hàng isActive = false
  if (pastAssignmentsCount > 0) {
    await prisma.shiftTemplate.updateMany({
      where: { storeId: id, companyId },
      data: { isActive: false },
    });

    await prisma.store.update({
      where: { id, companyId },
      data: { isActive: false },
    });

    if (user) {
      await logActivity({
        companyId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userRole: user.role,
        action: "DELETE",
        module: "store",
        targetType: "Store",
        targetId: id,
        targetName: existingStore.name,
        description: `Đã ngừng hoạt động cửa hàng: ${existingStore.name} (Bảo tồn ${pastAssignmentsCount} ca làm việc quá khứ trên Lịch xếp ca)`,
        details: {
          name: existingStore.name,
          softDeleted: true,
          preservedPastAssignments: pastAssignmentsCount,
          deletedFutureAssignments: futureAssignmentsCount,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: `Cửa hàng đã được ngừng hoạt động. Bảo tồn ${pastAssignmentsCount} ca đã làm trong quá khứ trên Lịch xếp ca.`,
      softDeleted: true,
      preservedPastCount: pastAssignmentsCount,
      deletedFutureCount: futureAssignmentsCount,
    });
  }

  // Nếu không có bất kỳ ca làm việc nào trong quá khứ, xoá hoàn toàn cửa hàng và các cấu hình liên quan
  await prisma.shiftAssignment.deleteMany({ where: { storeId: id, companyId } });
  await prisma.staffingRule.deleteMany({ where: { storeId: id } });
  await prisma.staffingOverride.deleteMany({ where: { storeId: id } });
  await prisma.shiftConfigPeriod.deleteMany({ where: { storeId: id, companyId } });
  await prisma.shiftTemplate.deleteMany({ where: { storeId: id, companyId } });
  await prisma.employeeStore.deleteMany({ where: { storeId: id } });
  await prisma.store.delete({ where: { id, companyId } });

  if (user) {
    await logActivity({
      companyId,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userRole: user.role,
      action: "DELETE",
      module: "store",
      targetType: "Store",
      targetId: id,
      targetName: existingStore.name,
      description: `Đã xoá hoàn toàn cửa hàng: ${existingStore.name}`,
      details: {
        name: existingStore.name,
      },
    });
  }

  return NextResponse.json({ success: true, message: `Đã xóa cửa hàng "${existingStore.name}"` });
}
