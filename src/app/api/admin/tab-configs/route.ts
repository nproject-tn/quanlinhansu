import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdminSession } from "@/lib/super-admin";
import { getSystemTabConfigs } from "@/lib/tab-config";

export async function GET() {
  const session = await requireSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Forbidden: Bạn không có quyền truy cập Super Admin." },
      { status: 403 }
    );
  }

  try {
    const configs = await getSystemTabConfigs();
    return NextResponse.json({ success: true, configs });
  } catch (error) {
    console.error("[GET /api/admin/tab-configs] Error:", error);
    return NextResponse.json(
      { error: "Lỗi tải cấu hình tab hệ thống" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await requireSuperAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Forbidden: Bạn không có quyền truy cập Super Admin." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { tabKey, status, badgeText, message, testerEmails } = body;

    if (!tabKey || !status) {
      return NextResponse.json(
        { error: "Thiếu thông tin tabKey hoặc status" },
        { status: 400 }
      );
    }

    if (!["ACTIVE", "HIDDEN", "MAINTENANCE"].includes(status)) {
      return NextResponse.json(
        { error: "Trạng thái status không hợp lệ (ACTIVE, HIDDEN, MAINTENANCE)" },
        { status: 400 }
      );
    }

    // Chuẩn hóa danh sách tester emails: trim, lowercase, loại bỏ rỗng và trùng lặp
    const cleanedTesterEmails = Array.isArray(testerEmails)
      ? Array.from(
          new Set(
            testerEmails
              .map((e: string) => (typeof e === "string" ? e.trim().toLowerCase() : ""))
              .filter(Boolean)
          )
        )
      : [];

    const updated = await prisma.systemTabConfig.upsert({
      where: { tabKey },
      update: {
        status,
        badgeText: status === "MAINTENANCE" ? badgeText?.trim() || "Đang bảo trì" : null,
        message: status === "MAINTENANCE" ? message?.trim() || null : null,
        testerEmails: cleanedTesterEmails,
      },
      create: {
        tabKey,
        label: body.label || tabKey,
        group: body.group || "MAIN",
        parentKey: body.parentKey || null,
        route: body.route || null,
        status,
        badgeText: status === "MAINTENANCE" ? badgeText?.trim() || "Đang bảo trì" : null,
        message: status === "MAINTENANCE" ? message?.trim() || null : null,
        testerEmails: cleanedTesterEmails,
        order: body.order || 99,
      },
    });

    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error("[PATCH /api/admin/tab-configs] Error:", error);
    return NextResponse.json(
      { error: "Lỗi cập nhật cấu hình tab" },
      { status: 500 }
    );
  }
}
