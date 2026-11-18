"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Building2,
  CalendarDays,
  LayoutDashboard,
  Settings2,
  Users,
  Package,
  PanelLeft,
  Menu,
  X,
  Settings,
  ChevronDown,
  ChevronRight,
  Truck,
  Layers,
  Boxes,
  Crown,
  ShoppingBag,
  Landmark,
  TrendingUp,
  Receipt,
  Percent,
  Tag,
} from "lucide-react";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { NotificationBellTrigger } from "@/components/notifications/notification-bell-trigger";
import { TabMaintenanceModal } from "@/components/common/tab-maintenance-dialog";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/utils";
import { hasPermission } from "@/lib/permissions";
import type { UserRole } from "@/generated/prisma/client";
import { isTabTester, type SystemTabConfigData } from "@/lib/tab-utils";

type SubNavItem = {
  href: string;
  label: string;
  tabKey: string;
  systemTabKey?: string;
  icon: typeof Package;
};

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
  permissionKey?: string;
  systemTabKey?: string;
  subItems?: SubNavItem[];
};

const navItems: NavItem[] = [
  {
    href: "/app",
    label: "Tổng quan",
    icon: LayoutDashboard,
    roles: ["OWNER", "ADMIN", "SCHEDULER", "EMPLOYEE"],
    systemTabKey: "dashboard",
  },
  {
    href: "/app/cua-hang",
    label: "Cửa hàng",
    icon: Building2,
    roles: ["OWNER", "ADMIN"],
    permissionKey: "store",
    systemTabKey: "store",
  },
  {
    href: "/app/hang-hoa",
    label: "Hàng hoá",
    icon: Package,
    roles: ["OWNER", "ADMIN", "SCHEDULER"],
    permissionKey: "products",
    systemTabKey: "hang-hoa",
    subItems: [
      { href: "/app/hang-hoa?tab=import", label: "Nhập hàng", tabKey: "import", systemTabKey: "hang-hoa:import", icon: Truck },
      { href: "/app/hang-hoa?tab=products", label: "Sản phẩm", tabKey: "products", systemTabKey: "hang-hoa:products", icon: Layers },
      { href: "/app/hang-hoa?tab=inventory", label: "Tồn kho", tabKey: "inventory", systemTabKey: "hang-hoa:inventory", icon: Boxes },
      { href: "/app/hang-hoa?tab=promotions", label: "Khuyến mãi", tabKey: "promotions", systemTabKey: "hang-hoa:promotions", icon: Tag },
    ],
  },
  {
    href: "/app/don-hang",
    label: "Đơn hàng",
    icon: ShoppingBag,
    roles: ["OWNER", "ADMIN", "SCHEDULER"],
    permissionKey: "revenue",
    systemTabKey: "don-hang",
  },
  {
    href: "/app/tai-chinh",
    label: "Tài chính",
    icon: Landmark,
    roles: ["OWNER", "ADMIN", "SCHEDULER"],
    permissionKey: "revenue",
    systemTabKey: "tai-chinh",
    subItems: [
      { href: "/app/tai-chinh?tab=doanh-thu", label: "Doanh thu", tabKey: "doanh-thu", systemTabKey: "tai-chinh:doanh-thu", icon: TrendingUp },
      { href: "/app/tai-chinh?tab=chi-phi", label: "Chi phí", tabKey: "chi-phi", systemTabKey: "tai-chinh:chi-phi", icon: Receipt },
      { href: "/app/tai-chinh?tab=thue", label: "Thuế", tabKey: "thue", systemTabKey: "tai-chinh:thue", icon: Percent },
    ],
  },
  {
    href: "/app/nhan-vien",
    label: "Nhân viên",
    icon: Users,
    roles: ["OWNER", "ADMIN", "SCHEDULER"],
    permissionKey: "employees",
    systemTabKey: "nhan-vien",
  },
  {
    href: "/app/cau-hinh-ca",
    label: "Cấu hình ca",
    icon: Settings2,
    roles: ["OWNER", "ADMIN"],
    permissionKey: "shift_config",
    systemTabKey: "cau-hinh-ca",
  },
  {
    href: "/app/lich-xep-ca",
    label: "Lịch xếp ca",
    icon: CalendarDays,
    roles: ["OWNER", "ADMIN", "SCHEDULER", "EMPLOYEE"],
    permissionKey: "schedule",
    systemTabKey: "lich-xep-ca",
  },
];

type SidebarProps = {
  companyId: string;
  user: {
    name: string;
    email: string;
    role: UserRole;
    permissions?: any;
    pendingTransfer?: any;
    isSuperAdmin?: boolean;
  };
  tabConfigs?: SystemTabConfigData[];
};

export function Sidebar(props: SidebarProps) {
  return (
    <Suspense fallback={null}>
      <SidebarContent {...props} />
    </Suspense>
  );
}

function SidebarContent({ user, companyId, tabConfigs }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "products";

  const isHangHoaRoute = pathname.includes("/hang-hoa");
  const isTaiChinhRoute = pathname.includes("/tai-chinh");
  const [isHangHoaOpen, setIsHangHoaOpen] = useState(isHangHoaRoute);
  const [isTaiChinhOpen, setIsTaiChinhOpen] = useState(isTaiChinhRoute);

  const [maintenanceModalData, setMaintenanceModalData] = useState<{
    isOpen: boolean;
    title: string;
    badgeText?: string | null;
    message?: string | null;
  }>({
    isOpen: false,
    title: "",
  });

  const isUserSuperAdmin =
    user.isSuperAdmin === true ||
    user.email?.toLowerCase().trim() === "thanhnamnguyen16091999@gmail.com";

  // Map tra cứu trạng thái tab O(1)
  const tabConfigMap = useMemo(() => {
    const map: Record<string, SystemTabConfigData> = {};
    if (tabConfigs) {
      for (const t of tabConfigs) {
        map[t.tabKey] = t;
      }
    }
    return map;
  }, [tabConfigs]);

  useEffect(() => {
    if (isHangHoaRoute) {
      setIsHangHoaOpen(true);
    }
  }, [isHangHoaRoute]);

  useEffect(() => {
    if (isTaiChinhRoute) {
      setIsTaiChinhOpen(true);
    }
  }, [isTaiChinhRoute]);

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const items = navItems
    .filter((item) => {
      if (user.role === "OWNER") return true;
      if (item.permissionKey) {
        return hasPermission(user.role, user.permissions, item.permissionKey, "VIEW");
      }
      return item.roles.includes(user.role);
    })
    .map((item) => ({
      ...item,
      href: `/app/${companyId}${item.href === "/app" ? "" : item.href.replace("/app", "")}`,
      subItems: item.subItems?.map((sub) => ({
        ...sub,
        href: `/app/${companyId}${sub.href.replace("/app", "")}`,
      })),
    }));

  return (
    <>
      {/* Mobile Toggle Button */}
      <button
        onClick={() => setIsMobileOpen(true)}
        className="md:hidden fixed top-4 left-4 z-40 flex h-12 w-12 items-center justify-center rounded-2xl glass-control border border-white/65 bg-white/68 shadow-sm backdrop-blur-xl text-slate-700 active:scale-95 transition-all dark:border-neutral-800 dark:bg-neutral-900/90 dark:text-neutral-200"
      >
        <Menu className="h-6 w-6" />
      </button>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-[80] bg-black/60 backdrop-blur-md transition-opacity dark:bg-black/75"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "glass-control flex h-[calc(100vh-2rem)] shrink-0 flex-col rounded-[28px] border border-white/65 bg-white/68 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-[width,transform,opacity] duration-300 ease-in-out max-md:z-[90] md:z-40 dark:border-[#333333] dark:bg-[#181818]/95 dark:shadow-[0_12px_32px_rgba(0,0,0,0.35)]",
          "max-md:fixed max-md:top-4 max-md:left-4 md:sticky md:top-4",
          !isMobileOpen && "max-md:-translate-x-[150%] max-md:w-64 max-md:opacity-0",
          isMobileOpen && "max-md:translate-x-0 max-md:w-[calc(100vw-2rem)] max-md:max-w-[18rem] max-md:opacity-100",
          isCollapsed ? "md:w-[5.5rem] md:overflow-visible" : "md:w-64 overflow-hidden"
        )}
      >
        <div className="relative flex h-20 items-center justify-between border-b border-white/45 px-5 dark:border-[#333333]/80">
          <div
            className={cn(
              "flex flex-col overflow-hidden whitespace-nowrap transition-all duration-300",
              isCollapsed ? "md:w-0 md:opacity-0" : "w-auto opacity-100"
            )}
          >
            <img
              src="/logo-text.svg"
              alt="Apexflow HR"
              className="h-[14px] mt-2.5 w-auto object-contain object-left mb-0.5 dark:brightness-0 dark:invert"
            />
            <span className="text-[10px] text-slate-400 font-medium tracking-tight dark:text-[#888888]">
              Nền tảng Quản trị Doanh nghiệp
            </span>
          </div>

          {/* Collapse Toggle Button */}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white"
            title={isCollapsed ? "Mở rộng" : "Thu nhỏ"}
          >
            {isCollapsed ? (
              <img src="/logo-shape.svg" alt="Apexflow" className="h-6 w-6 object-contain" />
            ) : (
              <PanelLeft className="h-5 w-5" />
            )}
          </button>

          {/* Close Button for Mobile */}
          <button
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          className={cn(
            "flex-1 space-y-1 p-4 overflow-y-auto overflow-x-hidden",
            isCollapsed && "md:overflow-visible"
          )}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const isHangHoa = item.href.includes("/hang-hoa");
            const isTaiChinh = item.href.includes("/tai-chinh");
            const isParentRoute = isHangHoa ? isHangHoaRoute : isTaiChinh ? isTaiChinhRoute : false;
            const isSubOpen = isHangHoa ? isHangHoaOpen : isTaiChinh ? isTaiChinhOpen : false;

            // Kiểm tra cấu hình trạng thái tab từ Super Admin
            const itemConfig = item.systemTabKey ? tabConfigMap[item.systemTabKey] : null;
            const isItemHidden = itemConfig?.status === "HIDDEN";
            const isItemMaintenance = itemConfig?.status === "MAINTENANCE";
            const isItemTester = isTabTester(user.email, itemConfig);
            const canBypassItem = isUserSuperAdmin || isItemTester;

            // Nếu tab bị ẨN và không có quyền bypass (không phải Super Admin hoặc Tester) => Ẩn hoàn toàn khỏi menu
            if (isItemHidden && !canBypassItem) {
              return null;
            }

            const toggleSubOpen = () => {
              if (isItemMaintenance && !canBypassItem) {
                setMaintenanceModalData({
                  isOpen: true,
                  title: item.label,
                  badgeText: itemConfig?.badgeText,
                  message: itemConfig?.message,
                });
                return;
              }
              if (isHangHoa) setIsHangHoaOpen((prev) => !prev);
              if (isTaiChinh) setIsTaiChinhOpen((prev) => !prev);
            };

            const defaultSubTab = isHangHoa
              ? "products"
              : isTaiChinh
              ? "doanh-thu"
              : item.subItems?.[0]?.tabKey || "";
            const active = item.subItems && item.subItems.length > 0 ? isParentRoute : pathname === item.href;

            if (item.subItems && item.subItems.length > 0) {
              // Lọc các tab con theo trạng thái
              const visibleSubItems = item.subItems.filter((sub) => {
                const subCfg = sub.systemTabKey ? tabConfigMap[sub.systemTabKey] : null;
                const canBypassSub = isUserSuperAdmin || isTabTester(user.email, subCfg);
                if (subCfg?.status === "HIDDEN" && !canBypassSub) return false;
                return true;
              });

              return (
                <div key={item.href} className="space-y-1">
                  {/* Desktop Collapsed Version with Flyout */}
                  {isCollapsed && (
                    <div className="hidden md:block relative group/collapsedSub font-sans">
                      <button
                        type="button"
                        onClick={() => setIsCollapsed(false)}
                        className={cn(
                          "w-full flex items-center justify-center gap-3 rounded-2xl px-2 py-3 text-sm font-medium transition-colors duration-300",
                          active
                            ? "bg-slate-200/50 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-md dark:bg-[#2D2D30] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                            : "text-slate-600 hover:bg-white/55 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white",
                          isItemMaintenance && !canBypassItem && "opacity-60"
                        )}
                        title={item.label}
                      >
                        <Icon className="h-5 w-5 shrink-0" />
                      </button>

                      {/* Floating Flyout Submenu */}
                      <div className="pointer-events-none opacity-0 group-hover/collapsedSub:pointer-events-auto group-hover/collapsedSub:opacity-100 transition-all duration-200 delay-300 group-hover/collapsedSub:delay-0 ease-out absolute left-full top-0 ml-2.5 w-56 rounded-2xl bg-white/95 text-slate-900 shadow-[0_20px_50px_rgba(15,23,42,0.15)] p-2 z-[100] border border-slate-200/80 backdrop-blur-xl before:absolute before:-left-5 before:top-0 before:bottom-0 before:w-6 dark:bg-[#252526] dark:text-[#E0E0E0] dark:border-[#333333] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
                        <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-[#333333] mb-1 flex items-center justify-between">
                          <span>{item.label}</span>
                          <ChevronRight className="h-3 w-3 text-slate-400" />
                        </div>
                        {visibleSubItems.map((sub) => {
                          const SubIcon = sub.icon;
                          const subCfg = sub.systemTabKey ? tabConfigMap[sub.systemTabKey] : null;
                          const isSubMaintenance = subCfg?.status === "MAINTENANCE";
                          const isSubHidden = subCfg?.status === "HIDDEN";
                          const isSubTester = isTabTester(user.email, subCfg);
                          const canBypassSub = isUserSuperAdmin || isSubTester;

                          const isSubActive =
                            isParentRoute &&
                            (currentTab === sub.tabKey ||
                              (!searchParams.get("tab") && sub.tabKey === defaultSubTab));

                          const handleSubClick = (e: React.MouseEvent) => {
                            if (isSubMaintenance && !canBypassSub) {
                              e.preventDefault();
                              setMaintenanceModalData({
                                isOpen: true,
                                title: sub.label,
                                badgeText: subCfg?.badgeText,
                                message: subCfg?.message,
                              });
                              return;
                            }
                            setIsMobileOpen(false);
                          };

                          return (
                            <Link
                              key={sub.tabKey}
                              href={sub.href}
                              onClick={handleSubClick}
                              className={cn(
                                "flex items-center justify-between rounded-xl px-3 py-2 text-xs transition-all my-0.5",
                                isSubActive
                                  ? "bg-slate-900 text-white font-bold shadow-sm dark:bg-white dark:text-neutral-900"
                                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium dark:text-[#9D9D9D] dark:hover:bg-[#2D2D30] dark:hover:text-white",
                                isSubMaintenance && !canBypassSub && "opacity-60"
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <SubIcon
                                  className={cn(
                                    "h-4 w-4 shrink-0",
                                    isSubActive
                                      ? "text-white dark:text-neutral-900"
                                      : "text-slate-500 dark:text-[#9D9D9D]"
                                  )}
                                />
                                <span>{sub.label}</span>
                              </div>
                              {isSubMaintenance && !canBypassSub && (
                                <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                                  {subCfg?.badgeText || "Đang bảo trì"}
                                </span>
                              )}
                              {isSubMaintenance && canBypassSub && isSubTester && !isUserSuperAdmin && (
                                <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300">
                                  Tester
                                </span>
                              )}
                              {isSubHidden && canBypassSub && (
                                <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                                  {isSubTester && !isUserSuperAdmin ? "Tester" : "Ẩn"}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Normal & Mobile Accordion Version */}
                  <div className={cn("space-y-1", isCollapsed && "md:hidden")}>
                    <div
                      onClick={toggleSubOpen}
                      className={cn(
                        "group flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-medium transition-all duration-300 cursor-pointer select-none active:scale-[0.99]",
                        active
                          ? "bg-slate-200/50 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-md font-semibold dark:bg-[#2D2D30] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                          : "text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white",
                        isItemMaintenance && !canBypassItem && "opacity-60"
                      )}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Icon className="h-5 w-5 shrink-0 group-hover:scale-105 transition-transform duration-200" />
                        <span className="whitespace-nowrap truncate">{item.label}</span>
                        {isItemMaintenance && !canBypassItem && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80">
                            {itemConfig?.badgeText || "Đang bảo trì"}
                          </span>
                        )}
                        {isItemMaintenance && canBypassItem && isItemTester && !isUserSuperAdmin && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300/80 dark:border-blue-700/80">
                            Tester
                          </span>
                        )}
                        {isItemHidden && canBypassItem && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300/80 dark:border-rose-700/80">
                            {isItemTester && !isUserSuperAdmin ? "Tester" : "Ẩn"}
                          </span>
                        )}
                      </div>

                      <div className="p-1 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white transition-colors">
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 transition-transform duration-300 ease-in-out",
                            isSubOpen && "rotate-90 text-slate-900 dark:text-white font-bold"
                          )}
                        />
                      </div>
                    </div>

                    {/* Sub-items accordion dropdown with smooth transition */}
                    <div
                      className={cn(
                        "ml-5 border-l-2 border-slate-200 dark:border-[#333333] pl-2.5 space-y-1 overflow-hidden transition-all duration-300 ease-in-out",
                        isSubOpen ? "max-h-60 opacity-100 my-1" : "max-h-0 opacity-0 my-0"
                      )}
                    >
                      {visibleSubItems.map((sub) => {
                        const SubIcon = sub.icon;
                        const subCfg = sub.systemTabKey ? tabConfigMap[sub.systemTabKey] : null;
                        const isSubMaintenance = subCfg?.status === "MAINTENANCE";
                        const isSubHidden = subCfg?.status === "HIDDEN";
                        const isSubTester = isTabTester(user.email, subCfg);
                        const canBypassSub = isUserSuperAdmin || isSubTester;

                        const isSubActive =
                          isParentRoute &&
                          (currentTab === sub.tabKey ||
                            (!searchParams.get("tab") && sub.tabKey === defaultSubTab));

                        const handleSubClick = (e: React.MouseEvent) => {
                          if (isSubMaintenance && !canBypassSub) {
                            e.preventDefault();
                            setMaintenanceModalData({
                              isOpen: true,
                              title: sub.label,
                              badgeText: subCfg?.badgeText,
                              message: subCfg?.message,
                            });
                            return;
                          }
                          setIsMobileOpen(false);
                        };

                        return (
                          <Link
                            key={sub.tabKey}
                            href={sub.href}
                            onClick={handleSubClick}
                            className={cn(
                              "flex items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors duration-150",
                              isSubActive
                                ? "bg-slate-900 text-white font-semibold shadow-sm dark:bg-white dark:text-neutral-900"
                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium dark:text-[#9D9D9D] dark:hover:bg-[#2D2D30] dark:hover:text-white",
                              isSubMaintenance && !canBypassSub && "opacity-60"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <SubIcon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  isSubActive
                                    ? "text-white dark:text-neutral-900"
                                    : "text-slate-500 dark:text-[#9D9D9D]"
                                )}
                              />
                              <span>{sub.label}</span>
                            </div>

                            {isSubMaintenance && !canBypassSub && (
                              <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                                {subCfg?.badgeText || "Đang bảo trì"}
                              </span>
                            )}
                            {isSubMaintenance && canBypassSub && isSubTester && !isUserSuperAdmin && (
                              <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300">
                                Tester
                              </span>
                            )}
                            {isSubHidden && canBypassSub && (
                              <span className="ml-1 px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                                {isSubTester && !isUserSuperAdmin ? "Tester" : "Ẩn"}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            }

            // Xử lý các Menu thường không có subItems
            const handleItemClick = (e: React.MouseEvent) => {
              if (isItemMaintenance && !canBypassItem) {
                e.preventDefault();
                setMaintenanceModalData({
                  isOpen: true,
                  title: item.label,
                  badgeText: itemConfig?.badgeText,
                  message: itemConfig?.message,
                });
                return;
              }
              setIsMobileOpen(false);
            };

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleItemClick}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors duration-300",
                  active
                    ? "bg-slate-200/50 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-md dark:bg-[#2D2D30] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                    : "text-slate-600 hover:bg-white/55 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white",
                  isItemMaintenance && !canBypassItem && "opacity-60",
                  isCollapsed && "md:justify-center md:px-2"
                )}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className={cn("whitespace-nowrap flex-1 truncate", isCollapsed && "md:hidden")}>
                  {item.label}
                </span>

                {isItemMaintenance && !canBypassItem && !isCollapsed && (
                  <span className="shrink-0 ml-auto px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80">
                    {itemConfig?.badgeText || "Đang bảo trì"}
                  </span>
                )}
                {isItemMaintenance && canBypassItem && isItemTester && !isUserSuperAdmin && !isCollapsed && (
                  <span className="shrink-0 ml-auto px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300/80 dark:border-blue-700/80">
                    Tester
                  </span>
                )}
                {isItemHidden && canBypassItem && !isCollapsed && (
                  <span className="shrink-0 ml-auto px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300/80 dark:border-rose-700/80">
                    {isItemTester && !isUserSuperAdmin ? "Tester" : "Ẩn"}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Cài đặt & Phân quyền */}
        <div className="px-3 pb-2 relative z-10">
          {(user.role === "OWNER" ||
            hasPermission(user.role, user.permissions, "settings", "VIEW") ||
            hasPermission(user.role, user.permissions, "settings", "EDIT") ||
            !!user.pendingTransfer) &&
            (() => {
              const caiDatConfig = tabConfigMap["cai-dat"];
              const isCaiDatHidden = caiDatConfig?.status === "HIDDEN";
              const isCaiDatMaintenance = caiDatConfig?.status === "MAINTENANCE";
              const isCaiDatTester = isTabTester(user.email, caiDatConfig);
              const canBypassCaiDat = isUserSuperAdmin || isCaiDatTester;

              if (isCaiDatHidden && !canBypassCaiDat) {
                return null;
              }

              const handleCaiDatClick = (e: React.MouseEvent) => {
                if (isCaiDatMaintenance && !canBypassCaiDat) {
                  e.preventDefault();
                  setMaintenanceModalData({
                    isOpen: true,
                    title: "Cài đặt & Phân quyền",
                    badgeText: caiDatConfig?.badgeText,
                    message: caiDatConfig?.message,
                  });
                  return;
                }
                setIsMobileOpen(false);
              };

              return (
                <Link
                  href={`/app/${companyId}/cai-dat`}
                  onClick={handleCaiDatClick}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors duration-300",
                    pathname === `/app/${companyId}/cai-dat`
                      ? "bg-slate-200/50 text-slate-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] backdrop-blur-md dark:bg-[#2D2D30] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                      : "text-slate-600 hover:bg-white/55 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:bg-[#252526] dark:hover:text-white",
                    isCaiDatMaintenance && !canBypassCaiDat && "opacity-60",
                    isCollapsed && "md:justify-center md:px-2"
                  )}
                  title={isCollapsed ? "Cài đặt & Phân quyền" : undefined}
                >
                  <div className="relative flex items-center justify-center shrink-0">
                    <Settings className="h-5 w-5 shrink-0" />
                    {!!user.pendingTransfer && isCollapsed && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500 ring-2 ring-white dark:ring-[#181818]"></span>
                      </span>
                    )}
                  </div>
                  <div
                    className={cn(
                      "flex items-center justify-between min-w-0 flex-1 gap-1.5",
                      isCollapsed && "md:hidden"
                    )}
                  >
                    <span className="truncate">Cài đặt &amp; Phân quyền</span>
                    {isCaiDatMaintenance && !canBypassCaiDat && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80">
                        {caiDatConfig?.badgeText || "Đang bảo trì"}
                      </span>
                    )}
                    {isCaiDatMaintenance && canBypassCaiDat && isCaiDatTester && !isUserSuperAdmin && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300/80 dark:border-blue-700/80">
                        Tester
                      </span>
                    )}
                    {isCaiDatHidden && canBypassCaiDat && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300/80 dark:border-rose-700/80">
                        {isCaiDatTester && !isUserSuperAdmin ? "Tester" : "Ẩn"}
                      </span>
                    )}
                    {!!user.pendingTransfer && !isCaiDatMaintenance && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/80 shrink-0 shadow-xs">
                        <Crown className="h-2.5 w-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        Lời mời
                      </span>
                    )}
                  </div>
                </Link>
              );
            })()}
        </div>

        <div className="border-t border-white/45 p-4 relative z-10 dark:border-[#333333]/80">
          <div
            className={cn(
              "mb-3 flex items-center gap-3 rounded-2xl bg-white/40 p-2.5 shadow-sm transition-all duration-300 dark:bg-[#222224] dark:border dark:border-[#333333]",
              isCollapsed
                ? "md:justify-center md:p-1 md:bg-transparent md:dark:bg-transparent md:dark:border-0 md:shadow-none"
                : ""
            )}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 text-sm font-semibold text-white shadow-md dark:from-[#333338] dark:to-[#252528]">
              {user.name.charAt(0)}
            </div>
            <div className={cn("flex flex-col min-w-0 flex-1", isCollapsed && "md:hidden")}>
              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {user.name}
              </span>
              <span className="truncate text-xs text-slate-500 dark:text-[#9D9D9D]">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>

          {/* Bottom Actions */}
          <div
            className={cn(
              "items-center justify-between gap-1 w-full pt-1",
              isCollapsed ? "flex md:hidden" : "flex"
            )}
          >
            <div className="flex-1 min-w-0">
              <SignOutButton isCollapsed={false} companyId={companyId} />
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <NotificationBellTrigger
                isCollapsed={false}
                companyId={companyId}
                userRole={user.role}
                permissions={user.permissions}
              />
              <ThemeToggle isCollapsed={false} align="center" side="top" />
              <WorkspaceSwitcher currentCompanyId={companyId} isCollapsed={false} />
            </div>
          </div>
          {isCollapsed && (
            <div className="hidden md:flex flex-col items-center gap-2.5 w-full pt-1">
              <NotificationBellTrigger
                isCollapsed={true}
                companyId={companyId}
                userRole={user.role}
                permissions={user.permissions}
              />
              <ThemeToggle isCollapsed={true} align="end" side="right" />
              <WorkspaceSwitcher currentCompanyId={companyId} isCollapsed={true} />
              <SignOutButton isCollapsed={true} companyId={companyId} />
            </div>
          )}
        </div>
      </aside>

      {/* Modal Thông báo bảo trì / đang cập nhật khi người dùng nhấn vào tab bị làm mờ */}
      <TabMaintenanceModal
        isOpen={maintenanceModalData.isOpen}
        onClose={() => setMaintenanceModalData((prev) => ({ ...prev, isOpen: false }))}
        title={maintenanceModalData.title}
        badgeText={maintenanceModalData.badgeText}
        message={maintenanceModalData.message}
      />
    </>
  );
}
