import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { verifyCompanyAccess } from "@/lib/dal";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";
import StoresClient from "./stores-client";

export default async function StoresPage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);
  const permissions = access.permissions as any;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (
    !hasPermission(access.role, permissions, "store", "EDIT") &&
    !hasPermission(access.role, permissions, "store", "VIEW") &&
    !hasPermission(access.role, permissions, "store", "DELETE")
  ) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("store", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  const canEdit = hasPermission(access.role, permissions, "store", "EDIT");
  const canDelete = hasPermission(access.role, permissions, "store", "DELETE");

  return <StoresClient canEdit={canEdit} canDelete={canDelete} />;
}
