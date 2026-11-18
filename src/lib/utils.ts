import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Parse yyyy-MM-dd to a stable UTC-midnight Date for Postgres DATE columns */
export function parseDateOnly(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateOnly(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Format YYYY-MM-DD or date string to DD/MM/YYYY */
export function formatDateVN(dateStr?: string | null): string {
  if (!dateStr) return "";
  const parts = String(dateStr).trim().split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${d}/${m}/${y}`;
  }
  return String(dateStr);
}

/** Format date range to DD/MM/YYYY or DD/MM/YYYY - DD/MM/YYYY (or single date if same) */
export function formatDateRangeVN(startDateStr?: string | null, endDateStr?: string | null): string {
  if (!startDateStr && !endDateStr) return "";
  if (!startDateStr) return formatDateVN(endDateStr);
  if (!endDateStr) return formatDateVN(startDateStr);
  if (startDateStr === endDateStr) return formatDateVN(startDateStr);
  return `${formatDateVN(startDateStr)} - ${formatDateVN(endDateStr)}`;
}

/** Format week range label: e.g. "20-26/07/2026" or "29/06 - 05/07/2026" */
export function formatWeekRangeLabel(startDateStr?: string | null, endDateStr?: string | null): string {
  if (!startDateStr || !endDateStr) return "";
  const parts1 = String(startDateStr).trim().split("-");
  const parts2 = String(endDateStr).trim().split("-");
  if (parts1.length !== 3 || parts2.length !== 3) {
    return `${startDateStr} - ${endDateStr}`;
  }
  const [y1, m1, d1] = parts1;
  const [y2, m2, d2] = parts2;

  // Case 1: Same month & same year: "20-26/07/2026"
  if (y1 === y2 && m1 === m2) {
    return `${d1}-${d2}/${m1}/${y1}`;
  }

  // Case 2: Different month, same year: "29/06 - 05/07/2026"
  if (y1 === y2) {
    return `${d1}/${m1} - ${d2}/${m2}/${y1}`;
  }

  // Case 3: Different year: "28/12/2026 - 03/01/2027"
  return `${d1}/${m1}/${y1} - ${d2}/${m2}/${y2}`;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Định dạng số nguyên thành chuỗi có dấu chấm ngăn cách hàng nghìn (VD: 8000 -> "8.000", 8000000 -> "8.000.000").
 * Dùng cho các ô nhập liệu số tiền (VNĐ) và số lượng sản phẩm khi người dùng đang gõ.
 */
export function formatThousandDots(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const rawStr = String(value).replace(/\D/g, "");
  if (!rawStr) return "";
  const cleanDigits = rawStr.replace(/^0+(?=\d)/, "");
  return cleanDigits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Loại bỏ dấu chấm ngăn cách hàng nghìn và các ký tự không phải số, trả về chuỗi chữ số thuần (VD: "8.000.000" -> "8000000").
 */
export function parseThousandDots(formatted: string | number | null | undefined): string {
  if (formatted === null || formatted === undefined || formatted === "") return "";
  const digits = String(formatted).replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/^0+(?=\d)/, "");
}

/**
 * Chuyển chuỗi có dấu chấm ngăn cách hàng nghìn thành kiểu số nguyên (number) (VD: "8.000" -> 8000).
 */
export function parseThousandNumber(formatted: string | number | null | undefined): number {
  const clean = parseThousandDots(formatted);
  return clean ? parseInt(clean, 10) || 0 : 0;
}

export const DAY_NAMES = [
  "Chủ nhật",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
] as const;

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
};

export const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  SCHEDULER: "Người xếp ca",
  EMPLOYEE: "Nhân viên",
};
