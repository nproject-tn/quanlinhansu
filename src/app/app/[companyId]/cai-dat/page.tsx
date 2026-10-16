import { auth } from "@/lib/auth";
import { SettingsClient } from "./settings-client";
import { verifyCompanyAccess } from "@/lib/dal";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";

export default async function SettingsPage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);

  const permissions = access.permissions as any;
  const hasSettingsAccess = access.role === "OWNER" || hasPermission(access.role, permissions, "settings", "EDIT") || hasPermission(access.role, permissions, "settings", "VIEW");
  const hasPendingTransfer = !!access.pendingTransfer;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (!hasSettingsAccess && !hasPendingTransfer) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("cai-dat", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  return (
    <SettingsClient 
      userRole={access.role} 
      companyId={companyId} 
      currentUserId={access.userId}
      canEdit={access.role === "OWNER" || hasPermission(access.role, permissions, "settings", "EDIT")} 
      pendingTransfer={access.pendingTransfer}
      hasSettingsAccess={hasSettingsAccess}
    />
  );
}
