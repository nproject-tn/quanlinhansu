import { prisma } from "@/lib/prisma";
import { SYSTEM_DEFAULT_TABS } from "@/lib/super-admin";
import { SystemTabConfigData } from "@/lib/tab-utils";
export * from "@/lib/tab-utils";

/**
 * Lấy toàn bộ cấu hình trạng thái của các tab trong hệ thống.
 * Nếu trong database chưa có dữ liệu cấu hình ban đầu, tự động khởi tạo mặc định.
 */
export async function getSystemTabConfigs(): Promise<SystemTabConfigData[]> {
  try {
    const existing = await prisma.systemTabConfig.findMany({
      orderBy: { order: "asc" },
    });

    if (existing.length === 0) {
      // Seed mặc định từ danh sách SYSTEM_DEFAULT_TABS
      await prisma.systemTabConfig.createMany({
        data: SYSTEM_DEFAULT_TABS.map((tab) => ({
          tabKey: tab.tabKey,
          label: tab.label,
          group: tab.group,
          parentKey: tab.parentKey || null,
          route: tab.route,
          status: tab.defaultStatus || "ACTIVE",
          badgeText: tab.defaultBadgeText || null,
          message: tab.defaultMessage || null,
          testerEmails: [],
          order: tab.order,
        })),
        skipDuplicates: true,
      });

      const seeded = await prisma.systemTabConfig.findMany({
        orderBy: { order: "asc" },
      });
      return seeded as SystemTabConfigData[];
    }

    // Kiểm tra nếu có tab mới chưa có trong DB thì bổ sung
    const existingKeys = new Set(existing.map((t) => t.tabKey));
    const missingTabs = SYSTEM_DEFAULT_TABS.filter((t) => !existingKeys.has(t.tabKey));

    if (missingTabs.length > 0) {
      await prisma.systemTabConfig.createMany({
        data: missingTabs.map((tab) => ({
          tabKey: tab.tabKey,
          label: tab.label,
          group: tab.group,
          parentKey: tab.parentKey || null,
          route: tab.route,
          status: tab.defaultStatus || "ACTIVE",
          badgeText: tab.defaultBadgeText || null,
          message: tab.defaultMessage || null,
          testerEmails: [],
          order: tab.order,
        })),
        skipDuplicates: true,
      });

      return (await prisma.systemTabConfig.findMany({
        orderBy: { order: "asc" },
      })) as SystemTabConfigData[];
    }

    return existing as SystemTabConfigData[];
  } catch (error) {
    console.error("[getSystemTabConfigs] Error fetching tab configs:", error);
    // Fallback sang mặc định nếu DB tạm thời không phản hồi
    return SYSTEM_DEFAULT_TABS.map((t) => ({
      tabKey: t.tabKey,
      label: t.label,
      group: t.group,
      parentKey: t.parentKey || null,
      route: t.route,
      status: t.defaultStatus || "ACTIVE",
      testerEmails: [],
      order: t.order,
    }));
  }
}
