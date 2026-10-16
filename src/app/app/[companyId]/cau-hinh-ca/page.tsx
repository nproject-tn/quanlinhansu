import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { verifyCompanyAccess } from "@/lib/dal";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";
import ShiftConfigClient from "./shift-config-client";

export default async function ShiftConfigPage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);
  const permissions = access.permissions as any;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (!hasPermission(access.role, permissions, "shift_config", "EDIT") && !hasPermission(access.role, permissions, "shift_config", "VIEW")) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("cau-hinh-ca", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  const canEdit = hasPermission(access.role, permissions, "shift_config", "EDIT");
  const canEditPast = access.role === "OWNER" || access.role === "ADMIN" || hasPermission(access.role, permissions, "shift_config", "EDIT_PAST");

  return <ShiftConfigClient canEdit={canEdit} canEditPast={canEditPast} companyId={companyId} />;
}
