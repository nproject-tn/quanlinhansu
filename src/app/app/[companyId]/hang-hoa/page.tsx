import { auth } from "@/lib/auth";
import { ProductsClient } from "./products-client";
import { verifyCompanyAccess } from "@/lib/dal";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { checkTabAccess } from "@/lib/tab-guard";

export default async function ProductsPage(props: {
  params: Promise<{ companyId: string }>;
}) {
  const params = await props.params;
  const companyId = params.companyId;

  const session = await auth();
  const access = await verifyCompanyAccess(companyId);
  const permissions = access.permissions as any;

  // ƯU TIÊN SỐ 1: Quyền hạn của người dùng trong doanh nghiệp
  if (
    !hasPermission(access.role, permissions, "products", "EDIT") &&
    !hasPermission(access.role, permissions, "products", "VIEW")
  ) {
    redirect(`/app/${companyId}`);
  }

  // ƯU TIÊN SỐ 2: Trạng thái tính năng hệ thống (Admin toggle & Tester bypass)
  const tabAccess = await checkTabAccess("hang-hoa", session?.user);
  if (!tabAccess.allowed) {
    redirect(`/app/${companyId}`);
  }

  return (
    <ProductsClient
      userRole={access.role}
      companyId={companyId}
      canEdit={hasPermission(access.role, permissions, "products", "EDIT")}
    />
  );
}
