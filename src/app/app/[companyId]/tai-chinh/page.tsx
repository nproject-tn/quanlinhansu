import { auth } from "@/lib/auth";
import { verifyCompanyAccess } from "@/lib/dal";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";
import { FinanceClient } from "./finance-client";

export default async function FinancePage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);
  const permissions = access.permissions as any;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (
    !hasPermission(access.role, permissions, "revenue", "VIEW") &&
    !hasPermission(access.role, permissions, "revenue", "EDIT")
  ) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("tai-chinh", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  return (
    <FinanceClient
      userRole={access.role}
      companyId={companyId}
      canEdit={hasPermission(access.role, permissions, "revenue", "EDIT")}
    />
  );
}
