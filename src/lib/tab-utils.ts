export type TabStatus = "ACTIVE" | "HIDDEN" | "MAINTENANCE";

export interface SystemTabConfigData {
  id?: string;
  tabKey: string;
  label: string;
  group: "MAIN" | "SUB";
  parentKey?: string | null;
  route?: string | null;
  status: TabStatus;
  badgeText?: string | null;
  message?: string | null;
  testerEmails?: string[];
  order: number;
}

/**
 * Chuyển mảng tab configs thành Record<tabKey, config> để tra cứu nhanh O(1).
 */
export function buildTabConfigMap(
  configs?: SystemTabConfigData[] | null
): Record<string, SystemTabConfigData> {
  const map: Record<string, SystemTabConfigData> = {};
  if (configs && Array.isArray(configs)) {
    for (const cfg of configs) {
      map[cfg.tabKey] = cfg;
    }
  }
  return map;
}

/**
 * Kiểm tra xem một người dùng có nằm trong danh sách Tester của tab hay không.
 */
export function isTabTester(
  email?: string | null,
  config?: SystemTabConfigData | null
): boolean {
  if (!email || !config) return false;
  const cleanEmail = email.trim().toLowerCase();
  if (config.testerEmails && Array.isArray(config.testerEmails)) {
    return config.testerEmails.some((t) => t.trim().toLowerCase() === cleanEmail);
  }
  return false;
}
