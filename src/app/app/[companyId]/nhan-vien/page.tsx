import { auth } from "@/lib/auth";
import { verifyCompanyAccess } from "@/lib/dal";
import { EmployeePageClient } from "./employee-page-client";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";

export default async function EmployeesPage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);
  const permissions = access.permissions as any;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (
    !hasPermission(access.role, permissions, "employees", "VIEW") &&
    !hasPermission(access.role, permissions, "employees", "VIEW_LIST") &&
    !hasPermission(access.role, permissions, "employees", "EDIT")
  ) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("nhan-vien", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  return <EmployeePageClient userRole={access.role} userPermissions={access.permissions} companyId={companyId} />;
}

