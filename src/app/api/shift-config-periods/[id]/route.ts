import { NextResponse } from "next/server";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { shiftConfigPeriodUpdateSchema } from "@/lib/validations";
import { logActivity } from "@/lib/activity-logger";
import { formatDateOnly, parseDateOnly, formatDateVN, formatDateRangeVN } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  const { error, companyId, user, permissions } = await requireAuth(["OWNER"], {
    module: "shift_config",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  const body = await request.json();
  const parsed = shiftConfigPeriodUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existingPeriod = await prisma.shiftConfigPeriod.findFirst({
    where: { id, companyId },
  });
  if (!existingPeriod) {
    return NextResponse.json({ error: "Bảng cấu hình ca không tồn tại" }, { status: 404 });
  }

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const canEditPast = user?.role === "OWNER" || user?.role === "ADMIN" || hasPermission(user?.role || "", permissions, "shift_config", "EDIT_PAST");
  if (!canEditPast && (formatDateOnly(existingPeriod.startDate) < todayStr || (parsed.data.startDate && parsed.data.startDate < todayStr) || formatDateOnly(existingPeriod.endDate) < todayStr || (parsed.data.endDate && parsed.data.endDate < todayStr))) {
    return NextResponse.json({ error: "Lưu không thành công vì bạn không có quyền chỉnh sửa bảng cấu hình ca trong quá khứ." }, { status: 403 });
  }

  const newStartDate = parsed.data.startDate
    ? parseDateOnly(parsed.data.startDate)
    : existingPeriod.startDate;
  const newEndDate = parsed.data.endDate
    ? parseDateOnly(parsed.data.endDate)
    : existingPeriod.endDate;

  if (newStartDate > newEndDate) {
    return NextResponse.json(
      { error: "Ngày bắt đầu không được lớn hơn ngày kết thúc." },
      { status: 400 }
    );
  }

  // Bắt buộc khoảng ngày phải nằm trọn trong 1 tháng duy nhất (không xuyên tháng)
  const newStartStr = formatDateOnly(newStartDate);
  const newEndStr = formatDateOnly(newEndDate);
  if (newStartStr.slice(0, 7) !== newEndStr.slice(0, 7)) {
    return NextResponse.json(
      {
        error: `Khoảng ngày (${formatDateVN(newStartStr)} - ${formatDateVN(newEndStr)}) không hợp lệ. Bảng cấu hình ca phải nằm trọn trong 1 tháng duy nhất, không được chọn xuyên tháng.`,
      },
      { status: 400 }
    );
  }

  // Kiểm tra chống trùng ngày với các bảng cấu hình khác của cửa hàng
  const overlapping = await prisma.shiftConfigPeriod.findFirst({
    where: {
      companyId,
      storeId: existingPeriod.storeId,
      id: { not: id },
      startDate: { lte: newEndDate },
      endDate: { gte: newStartDate },
    },
    select: { id: true, name: true, startDate: true, endDate: true },
  });

  if (overlapping) {
    return NextResponse.json(
      {
        error: `Khoảng ngày ${formatDateVN(formatDateOnly(newStartDate))} - ${formatDateVN(formatDateOnly(newEndDate))} không hợp lệ vì bị trùng ngày với bảng cấu hình "${overlapping.name}" (${formatDateVN(formatDateOnly(overlapping.startDate))} - ${formatDateVN(formatDateOnly(overlapping.endDate))}) của cửa hàng.`,
      },
      { status: 400 }
    );
  }

  // Kiểm tra nếu thu hẹp hoặc dịch khoảng ngày khiến có các ca đã xếp rơi ra ngoài
  const orphanedAssignmentsCount = await prisma.shiftAssignment.count({
    where: {
      companyId,
      shiftTemplate: { periodId: id },
      OR: [
        { date: { lt: newStartDate } },
        { date: { gt: newEndDate } },
      ],
    },
  });

  const confirmDeleteAssignments = Boolean(body.confirmDeleteAssignments);
  if (orphanedAssignmentsCount > 0 && !confirmDeleteAssignments) {
    const cutOffParts: string[] = [];
    if (newStartDate > existingPeriod.startDate) {
      const prevEnd = new Date(newStartDate);
      prevEnd.setDate(prevEnd.getDate() - 1);
      cutOffParts.push(`${formatDateVN(formatDateOnly(existingPeriod.startDate))} đến ${formatDateVN(formatDateOnly(prevEnd))}`);
    }
    if (newEndDate < existingPeriod.endDate) {
      const nextStart = new Date(newEndDate);
      nextStart.setDate(nextStart.getDate() + 1);
      cutOffParts.push(`${formatDateVN(formatDateOnly(nextStart))} đến ${formatDateVN(formatDateOnly(existingPeriod.endDate))}`);
    }
    const cutOffStr = cutOffParts.length > 0 ? ` (các ngày bị cắt bỏ: ${cutOffParts.join(", ")})` : "";

    return NextResponse.json(
      {
        warning: true,
        requiresConfirmation: true,
        assignmentCount: orphanedAssignmentsCount,
        orphanedCount: orphanedAssignmentsCount,
        cutOffDates: cutOffParts.join(", "),
        message: `Có ${orphanedAssignmentsCount} lượt xếp ca của nhân viên nằm ngoài khoảng ngày mới (${formatDateRangeVN(newStartStr, newEndStr)})${cutOffStr}. Nếu tiếp tục, toàn bộ ${orphanedAssignmentsCount} ca này sẽ bị xóa hoàn toàn khỏi "Lịch xếp ca" để tránh ca vô hình. Bạn có chắc chắn muốn tiếp tục?`,
      },
      { status: 409 }
    );
  }

  // Nếu người dùng đã đồng ý xoá các ca rơi ra ngoài khoảng ngày mới (hoặc không có ca phân công nhưng có thể còn sót overtime / override ngoài khoảng ngày mới)
  if (orphanedAssignmentsCount > 0 && confirmDeleteAssignments) {
    await prisma.shiftAssignment.deleteMany({
      where: {
        companyId,
        shiftTemplate: { periodId: id },
        OR: [
          { date: { lt: newStartDate } },
          { date: { gt: newEndDate } },
        ],
      },
    });
  }

  await prisma.shiftOvertime.deleteMany({
    where: {
      companyId,
      shiftTemplate: { periodId: id },
      OR: [
        { date: { lt: newStartDate } },
        { date: { gt: newEndDate } },
      ],
    },
  });

  await prisma.staffingOverride.deleteMany({
    where: {
      companyId,
      shiftTemplate: { periodId: id },
      OR: [
        { date: { lt: newStartDate } },
        { date: { gt: newEndDate } },
      ],
    },
  });

  const updated = await prisma.shiftConfigPeriod.update({
    where: { id },
    data: {
      name: parsed.data.name ?? existingPeriod.name,
      startDate: newStartDate,
      endDate: newEndDate,
    },
    include: {
      shiftTemplates: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      store: { select: { id: true, name: true, logoUrl: true } },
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
      module: "shift_config",
      targetType: "ShiftConfigPeriod",
      targetId: id,
      targetName: updated.name,
      description: `Đã cập nhật bảng cấu hình ca "${updated.name}" (${formatDateVN(formatDateOnly(newStartDate))} - ${formatDateVN(formatDateOnly(newEndDate))})`,
      details: {
        oldStartDate: formatDateOnly(existingPeriod.startDate),
        oldEndDate: formatDateOnly(existingPeriod.endDate),
        newStartDate: formatDateOnly(newStartDate),
        newEndDate: formatDateOnly(newEndDate),
        cleanedOrphanedAssignments: orphanedAssignmentsCount,
      },
    });
  }

  return NextResponse.json({
    success: true,
    period: {
      ...updated,
      startDate: formatDateOnly(updated.startDate),
      endDate: formatDateOnly(updated.endDate),
    },
    cleanedAssignmentsCount: orphanedAssignmentsCount,
  });
}

export async function DELETE(request: Request, { params }: Params) {
  const { error, companyId, user, permissions } = await requireAuth(["OWNER"], {
    module: "shift_config",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  const { id } = await params;
  const existingPeriod = await prisma.shiftConfigPeriod.findUnique({
    where: { id, companyId },
  });
  if (!existingPeriod) {
    return NextResponse.json({ error: "Bảng cấu hình ca không tồn tại" }, { status: 404 });
  }

  const now = new Date();
  now.setUTCHours(now.getUTCHours() + 7);
  const todayStr = format(now, "yyyy-MM-dd");
  const todayDate = parseDateOnly(todayStr);

  const canEditPast = user?.role === "OWNER" || user?.role === "ADMIN" || hasPermission(user?.role || "", permissions, "shift_config", "EDIT_PAST");
  if (!canEditPast && formatDateOnly(existingPeriod.endDate) < todayStr) {
    return NextResponse.json({ error: "Bạn không có quyền xoá bảng cấu hình ca hoàn toàn trong quá khứ." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  let confirmCascade = searchParams.get("confirmCascade") === "true";

  if (!confirmCascade) {
    try {
      const cloned = request.clone();
      const body = await cloned.json();
      if (body?.confirmCascade) confirmCascade = true;
    } catch {
      // ignore
    }
  }

  // Lấy toàn bộ shift template thuộc kỳ cấu hình này
  const templatesInPeriod = await prisma.shiftTemplate.findMany({
    where: { periodId: id, companyId },
    select: { id: true, name: true },
  });
  const templateIds = templatesInPeriod.map((t) => t.id);

  // Đếm ca trong quá khứ có nhân viên làm (date <= todayDate và employeeId != null)
  const pastAssignmentsCount = await prisma.shiftAssignment.count({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
      date: { lte: todayDate },
      employeeId: { not: null },
    },
  });

  // Đếm ca trong tương lai (date > todayDate)
  const futureAssignmentsCount = await prisma.shiftAssignment.count({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
      date: { gt: todayDate },
    },
  });

  if (futureAssignmentsCount > 0 && !confirmCascade) {
    return NextResponse.json(
      {
        warning: true,
        requiresConfirmation: true,
        assignmentCount: futureAssignmentsCount,
        pastAssignmentsCount,
        message: `Bảng cấu hình ca "${existingPeriod.name}" đang có ${futureAssignmentsCount} lượt phân công nhân viên ở tương lai. Nếu xoá bảng này, các ca ở tương lai sẽ bị làm sạch.${pastAssignmentsCount > 0 ? ` Toàn bộ ${pastAssignmentsCount} ca đã làm trong quá khứ sẽ được bảo tồn nguyên vẹn trên Lịch xếp ca và Bảng giờ làm.` : ""} Bạn có chắc chắn muốn xoá?`,
      },
      { status: 409 }
    );
  }

  // 1. Xoá các ca làm việc và giờ làm thêm trong tương lai của các ca thuộc kỳ này
  if (futureAssignmentsCount > 0) {
    await prisma.shiftAssignment.deleteMany({
      where: {
        companyId,
        shiftTemplateId: { in: templateIds },
        date: { gt: todayDate },
      },
    });
  }

  await prisma.shiftOvertime.deleteMany({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
      date: { gt: todayDate },
    },
  });

  // 2. Xoá các slot trống chưa có người làm (employeeId: null)
  await prisma.shiftAssignment.deleteMany({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
      employeeId: null,
    },
  });

  // 3. Xoá staffing overrides và staffing rules cho các template trong kỳ này
  await prisma.staffingOverride.deleteMany({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
    },
  });
  await prisma.staffingRule.deleteMany({
    where: {
      shiftTemplateId: { in: templateIds },
    },
  });

  // 4. Tìm các template có phân công thực tế trong quá khứ
  const templatesWithPast = await prisma.shiftAssignment.findMany({
    where: {
      companyId,
      shiftTemplateId: { in: templateIds },
      date: { lte: todayDate },
      employeeId: { not: null },
    },
    select: { shiftTemplateId: true },
    distinct: ["shiftTemplateId"],
  });
  const pastTemplateIds = templatesWithPast.map((t) => t.shiftTemplateId);
  const noPastTemplateIds = templateIds.filter((tId) => !pastTemplateIds.includes(tId));

  // 5. Đối với các template có ca quá khứ: ngắt liên kết khỏi period (periodId = null) và đặt isActive = false
  // Nhờ đó, khi period bị xoá, Prisma/DB cascade sẽ KHÔNG xoá các template này cũng như các ca phân công quá khứ!
  if (pastTemplateIds.length > 0) {
    await prisma.shiftTemplate.updateMany({
      where: { id: { in: pastTemplateIds }, companyId },
      data: {
        periodId: null,
        isActive: false,
      },
    });
  }

  // 6. Đối với các template không có ca quá khứ nào, xoá bỏ
  if (noPastTemplateIds.length > 0) {
    await prisma.shiftTemplate.deleteMany({
      where: { id: { in: noPastTemplateIds }, companyId },
    });
  }

  // 7. Xoá bảng cấu hình ca (không còn cascade vào các template lịch sử đã được ngắt ở bước 5)
  await prisma.shiftConfigPeriod.delete({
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
      module: "shift_config",
      targetType: "ShiftConfigPeriod",
      targetId: id,
      targetName: existingPeriod.name,
      description: pastAssignmentsCount > 0
        ? `Đã xóa bảng cấu hình ca "${existingPeriod.name}", làm sạch ${futureAssignmentsCount} ca tương lai và bảo tồn ${pastAssignmentsCount} ca quá khứ trên Lịch xếp ca`
        : `Đã xóa bảng cấu hình ca "${existingPeriod.name}"`,
      details: {
        pastAssignmentsPreserved: pastAssignmentsCount,
        futureAssignmentsDeleted: futureAssignmentsCount,
      },
    });
  }

  return NextResponse.json({
    success: true,
    message: pastAssignmentsCount > 0
      ? `Đã xóa bảng cấu hình ca "${existingPeriod.name}". Đã bảo tồn ${pastAssignmentsCount} ca làm việc trong quá khứ trên Lịch xếp ca.`
      : `Đã xóa bảng cấu hình ca "${existingPeriod.name}"`,
    preservedPastCount: pastAssignmentsCount,
    deletedFutureCount: futureAssignmentsCount,
  });
}
