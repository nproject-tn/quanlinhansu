import { auth } from "@/lib/auth";

export const SUPER_ADMIN_EMAIL = "thanhnamnguyen16091999@gmail.com";

/**
 * Kiểm tra xem người dùng có phải là Super Admin tối cao của hệ thống hay không.
 */
export function isSuperAdmin(user?: { email?: string | null; isSuperAdmin?: boolean } | null): boolean {
  if (!user) return false;
  if (user.isSuperAdmin === true) return true;
  if (user.email && user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  return false;
}

/**
 * Kiểm tra quyền Super Admin phía Server Component / Server Action / API Route.
 * Trả về session nếu hợp lệ, ngược lại trả về null.
 */
export async function requireSuperAdminSession() {
  const session = await auth();
  if (!session?.user) return null;
  if (!isSuperAdmin(session.user)) return null;
  return session;
}

export type TabStatus = "ACTIVE" | "HIDDEN" | "MAINTENANCE";

export interface SystemTabItemDef {
  tabKey: string;
  label: string;
  group: "MAIN" | "SUB";
  parentKey?: string;
  route: string;
  defaultStatus?: TabStatus;
  defaultBadgeText?: string;
  defaultMessage?: string;
  order: number;
}

export const SYSTEM_DEFAULT_TABS: SystemTabItemDef[] = [
  // Nhóm menu chính
  {
    tabKey: "dashboard",
    label: "Tổng quan",
    group: "MAIN",
    route: "/app",
    defaultStatus: "ACTIVE",
    order: 1,
  },
  {
    tabKey: "store",
    label: "Cửa hàng",
    group: "MAIN",
    route: "/app/cua-hang",
    defaultStatus: "ACTIVE",
    order: 2,
  },
  {
    tabKey: "hang-hoa",
    label: "Hàng hoá (Menu cha)",
    group: "MAIN",
    route: "/app/hang-hoa",
    defaultStatus: "ACTIVE",
    order: 3,
  },
  {
    tabKey: "hang-hoa:import",
    label: "Nhập hàng",
    group: "SUB",
    parentKey: "hang-hoa",
    route: "/app/hang-hoa?tab=import",
    defaultStatus: "ACTIVE",
    order: 4,
  },
  {
    tabKey: "hang-hoa:products",
    label: "Sản phẩm",
    group: "SUB",
    parentKey: "hang-hoa",
    route: "/app/hang-hoa?tab=products",
    defaultStatus: "ACTIVE",
    order: 5,
  },
  {
    tabKey: "hang-hoa:inventory",
    label: "Tồn kho",
    group: "SUB",
    parentKey: "hang-hoa",
    route: "/app/hang-hoa?tab=inventory",
    defaultStatus: "ACTIVE",
    order: 6,
  },
  {
    tabKey: "hang-hoa:promotions",
    label: "Khuyến mãi",
    group: "SUB",
    parentKey: "hang-hoa",
    route: "/app/hang-hoa?tab=promotions",
    defaultStatus: "ACTIVE",
    order: 7,
  },
  {
    tabKey: "don-hang",
    label: "Đơn hàng",
    group: "MAIN",
    route: "/app/don-hang",
    defaultStatus: "ACTIVE",
    order: 8,
  },
  {
    tabKey: "tai-chinh",
    label: "Tài chính (Menu cha)",
    group: "MAIN",
    route: "/app/tai-chinh",
    defaultStatus: "ACTIVE",
    order: 9,
  },
  {
    tabKey: "tai-chinh:doanh-thu",
    label: "Doanh thu",
    group: "SUB",
    parentKey: "tai-chinh",
    route: "/app/tai-chinh?tab=doanh-thu",
    defaultStatus: "ACTIVE",
    order: 10,
  },
  {
    tabKey: "tai-chinh:chi-phi",
    label: "Chi phí",
    group: "SUB",
    parentKey: "tai-chinh",
    route: "/app/tai-chinh?tab=chi-phi",
    defaultStatus: "ACTIVE",
    order: 11,
  },
  {
    tabKey: "tai-chinh:thue",
    label: "Thuế",
    group: "SUB",
    parentKey: "tai-chinh",
    route: "/app/tai-chinh?tab=thue",
    defaultStatus: "ACTIVE",
    order: 12,
  },
  {
    tabKey: "nhan-vien",
    label: "Nhân viên",
    group: "MAIN",
    route: "/app/nhan-vien",
    defaultStatus: "ACTIVE",
    order: 13,
  },
  {
    tabKey: "cau-hinh-ca",
    label: "Cấu hình ca",
    group: "MAIN",
    route: "/app/cau-hinh-ca",
    defaultStatus: "ACTIVE",
    order: 14,
  },
  {
    tabKey: "lich-xep-ca",
    label: "Lịch xếp ca",
    group: "MAIN",
    route: "/app/lich-xep-ca",
    defaultStatus: "ACTIVE",
    order: 15,
  },
  {
    tabKey: "cai-dat",
    label: "Cài đặt & Phân quyền",
    group: "MAIN",
    route: "/app/cai-dat",
    defaultStatus: "ACTIVE",
    order: 16,
  },
  {
    tabKey: "ban-hang",
    label: "Bán hàng POS",
    group: "MAIN",
    route: "/app/ban-hang",
    defaultStatus: "ACTIVE",
    order: 17,
  },
];
