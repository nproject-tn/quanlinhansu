import { getSystemTabConfigs, buildTabConfigMap, isTabTester } from "@/lib/tab-config";
import { isSuperAdmin } from "@/lib/super-admin";

export async function checkTabAccess(tabKey: string, sessionUser: any) {
  const configs = await getSystemTabConfigs();
  const map = buildTabConfigMap(configs);
  const cfg = map[tabKey];
  const isSuper = isSuperAdmin(sessionUser);
  const isTester = isTabTester(sessionUser?.email, cfg);

  if (!cfg) return { allowed: true, isSuperAdmin: isSuper, isTester };

  // Super Admin hoặc Tester hợp lệ được phép truy cập để kiểm thử tính năng
  if (isSuper || isTester) {
    return {
      allowed: true,
      isSuperAdmin: isSuper,
      isTester,
      isMaintenanceBypass: cfg.status === "MAINTENANCE",
      isHiddenBypass: cfg.status === "HIDDEN",
      status: cfg.status,
      badgeText: cfg.badgeText,
      message: cfg.message,
    };
  }

  if (cfg.status === "HIDDEN") {
    return {
      allowed: false,
      isSuperAdmin: false,
      isTester: false,
      reason: "HIDDEN",
      status: "HIDDEN",
      badgeText: "Đã ẩn",
      message: "Tính năng này hiện đang tạm ẩn đối với người dùng.",
    };
  }

  if (cfg.status === "MAINTENANCE") {
    return {
      allowed: false,
      isSuperAdmin: false,
      isTester: false,
      reason: "MAINTENANCE",
      status: "MAINTENANCE",
      badgeText: cfg.badgeText || "Đang bảo trì",
      message: cfg.message || "Tính năng đang trong quá trình nâng cấp. Vui lòng quay lại sau!",
    };
  }

  return { allowed: true, isSuperAdmin: false, isTester: false };
}
