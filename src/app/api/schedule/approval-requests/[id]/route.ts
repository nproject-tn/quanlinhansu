import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { hasPermission } from "@/lib/permissions";
import {
  moveAssignment,
  updateAssignment,
  type MoveAssignmentInput,
  type UpdateAssignmentInput,
} from "@/lib/assignment-service";
import { logActivity } from "@/lib/activity-logger";

type ApprovalPayload = {
  input?: UpdateAssignmentInput;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, permissions, error, companyId } = await requireAuth(["OWNER"], { module: "schedule", action: "EDIT" });
  if (error || !companyId) return error;

  const { id } = await context.params;
  const body = asRecord(await request.json().catch(() => ({})));
  const action = body.action === "REJECT" ? "REJECT" : body.action === "CANCEL" ? "CANCEL" : "APPROVE";

  const approvalRequest = await prisma.scheduleApprovalRequest.findUnique({
    where: { id, companyId },
  });

  if (!approvalRequest) {
    return NextResponse.json({ error: "Không tìm thấy yêu cầu duyệt" }, { status: 404 });
  }

  if (approvalRequest.status !== "PENDING") {
    return NextResponse.json({ error: "Yêu cầu này đã được xử lý" }, { status: 409 });
  }

  const isApprover = session!.user.role === "OWNER" || hasPermission(session!.user.role, permissions, "schedule", "APPROVE");
  
  if (!isApprover) {
    return NextResponse.json({ error: "Không có quyền duyệt hoặc từ chối yêu cầu" }, { status: 403 });
  }

  if (action === "REJECT") {
    await prisma.scheduleApprovalRequest.delete({
      where: { id },
    });

    await logActivity({
      companyId,
      userId: session!.user.id,
      userName: session!.user.name,
      userEmail: session!.user.email,
      userRole: session!.user.role,
      action: "REJECT",
      module: "schedule",
      targetType: "ScheduleApprovalRequest",
      targetId: id,
      description: `Đã từ chối yêu cầu xếp/đổi ca (${approvalRequest.actionType})`,
      details: {
        actionType: approvalRequest.actionType,
        message: approvalRequest.message,
      },
    });

    return NextResponse.json({ success: true, message: "Đã từ chối yêu cầu" });
  }

  let result;
  if (approvalRequest.actionType === "ASSIGN_EMPLOYEE") {
    result = await updateAssignment({
      ...((approvalRequest.payload as ApprovalPayload).input ?? {}),
      companyId,
      confirmOverCapacity: true,
    } as UpdateAssignmentInput);
  } else if (approvalRequest.actionType === "MOVE_ASSIGNMENT") {
    result = await moveAssignment({
      ...(approvalRequest.payload as unknown as MoveAssignmentInput),
      companyId,
      confirmOverCapacity: true,
    });
  } else if (approvalRequest.actionType === "DELETE_FAULT") {
    const faultId = (approvalRequest.payload as any).faultId;
    try {
      await prisma.shiftFault.delete({ where: { id: faultId } });
      result = { success: true, message: "Đã xoá lỗi thành công" };
    } catch (e: any) {
      if (e.code === 'P2025') { // Record to delete does not exist
        result = { success: true, message: "Lỗi đã bị xoá trước đó" };
      } else {
        result = { error: "Không thể xoá lỗi", status: 500 };
      }
    }
  } else if (approvalRequest.actionType === "ADD_OVERTIME") {
    const payload = approvalRequest.payload as any;
    try {
      await prisma.shiftOvertime.create({
        data: {
          companyId,
          storeId: payload.storeId,
          shiftTemplateId: payload.shiftTemplateId,
          date: new Date(payload.date),
          employeeId: payload.employeeId,
          hours: Number(payload.hours),
        },
      });
      result = {
        success: true,
        message: Number(payload.hours) > 0 ? "Đã duyệt thêm giờ làm thêm (tăng ca)" : "Đã duyệt giảm trừ giờ làm",
      };
    } catch (e: any) {
      result = { error: "Không thể điều chỉnh giờ làm", status: 500 };
    }
  } else if (approvalRequest.actionType === "UPDATE_OVERTIME") {
    const payload = approvalRequest.payload as any;
    try {
      await prisma.shiftOvertime.update({
        where: { id: payload.id },
        data: { hours: Number(payload.hours) },
      });
      result = {
        success: true,
        message: Number(payload.hours) > 0 ? "Đã duyệt cập nhật tăng ca" : "Đã duyệt cập nhật giảm trừ giờ làm",
      };
    } catch (e: any) {
      result = { error: "Không thể cập nhật điều chỉnh giờ làm", status: 500 };
    }
  } else if (approvalRequest.actionType === "DELETE_OVERTIME") {
    const payload = approvalRequest.payload as any;
    try {
      await prisma.shiftOvertime.delete({
        where: { id: payload.id },
      });
      result = { success: true, message: "Đã duyệt xóa điều chỉnh giờ làm" };
    } catch (e: any) {
      if (e.code === 'P2025') {
        result = { success: true, message: "Bản ghi điều chỉnh giờ đã bị xóa trước đó" };
      } else {
        result = { error: "Không thể xóa điều chỉnh giờ làm", status: 500 };
      }
    }
  } else {
    result = { error: "Loại yêu cầu không hợp lệ", status: 400 };
  }

  if ("error" in result && !("success" in result)) {
    // Tự động xoá yêu cầu nếu duyệt bị lỗi (ví dụ ca đã được điền, người dùng không thể nhận thêm)
    await prisma.scheduleApprovalRequest.delete({
      where: { id },
    });
    return NextResponse.json(result, { status: result.status });
  }

  try {
    // Delete the request instead of updating it to APPROVED, to match the behavior of REJECT
    // and to avoid foreign key constraints if the admin's session is stale.
    await prisma.scheduleApprovalRequest.delete({
      where: { id },
    });

    await logActivity({
      companyId,
      userId: session!.user.id,
      userName: session!.user.name,
      userEmail: session!.user.email,
      userRole: session!.user.role,
      action: "APPROVE",
      module: "schedule",
      targetType: "ScheduleApprovalRequest",
      targetId: id,
      description: `Đã phê duyệt yêu cầu xếp/đổi ca (${approvalRequest.actionType})`,
      details: {
        actionType: approvalRequest.actionType,
        message: approvalRequest.message,
      },
    });

    return NextResponse.json({
      success: true,
      message: result.message ?? "Đã duyệt và áp dụng yêu cầu",
    });
  } catch (err: any) {
    return NextResponse.json({ error: `Không thể xoá yêu cầu: ${err.message}` }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, error, companyId } = await requireAuth(["OWNER"], { module: "schedule", action: "EDIT" });
  if (error || !companyId) return error;

  const { id } = await context.params;

  const approvalRequest = await prisma.scheduleApprovalRequest.findUnique({
    where: { id, companyId },
  });

  if (!approvalRequest) {
    return NextResponse.json({ error: "Không tìm thấy yêu cầu" }, { status: 404 });
  }

  if (
    session!.user.role !== "ADMIN" && session!.user.role !== "OWNER" &&
    approvalRequest.requestedById !== session!.user.id
  ) {
    return NextResponse.json({ error: "Không có quyền huỷ yêu cầu này" }, { status: 403 });
  }

  await prisma.scheduleApprovalRequest.delete({
    where: { id },
  });

  return NextResponse.json({ success: true, message: "Đã huỷ yêu cầu" });
}
