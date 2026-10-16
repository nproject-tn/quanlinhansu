import {
  addDays,
  format,
} from "date-fns";
import { vi } from "date-fns/locale";
import { formatDateOnly } from "@/lib/utils";

const INVALID_CANDIDATE_SCORE = Number.NEGATIVE_INFINITY;

export type ShiftTime = {
  id: string;
  storeId: string;
  periodId?: string | null;
  periodStartDate?: string | null;
  periodEndDate?: string | null;
  name: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  sortOrder: number;
  isActive?: boolean;
};

export type AssignmentSlot = {
  storeId: string;
  shiftTemplateId: string;
  date: Date;
  slotIndex: number;
  requiredStaff: number;
  employeeId: string | null;
  assignmentId?: string;
  faults?: { id: string; note: string | null }[];
};

export type ScheduleConflict = {
  type: "OVERLAP" | "DAILY_MAX_SHIFTS" | "DAILY_MAX_HOURS" | "MONTHLY_MAX_SHIFTS" | "MONTHLY_MAX_HOURS" | "STORE_MONTHLY_MAX_HOURS" | "OVER_CAPACITY" | "SINGLE_STAFF";
  message: string;
  employeeId?: string;
  date?: string;
};

export type UnfilledShift = {
  storeId: string;
  storeName: string;
  shiftName: string;
  date: string;
  slotIndex: number;
  requiredStaff: number;
};

export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function checkIntervalOverlap(
  dateA: Date,
  startA: string,
  endA: string,
  dateB: Date,
  startB: string,
  endB: string
): boolean {
  const baseA = Math.floor(dateA.getTime() / 60000);
  const startAMins = baseA + parseTimeToMinutes(startA);
  const durationA = parseTimeToMinutes(endA) - parseTimeToMinutes(startA);
  const endAMins = startAMins + (durationA < 0 ? durationA + 24 * 60 : durationA);

  const baseB = Math.floor(dateB.getTime() / 60000);
  const startBMins = baseB + parseTimeToMinutes(startB);
  const durationB = parseTimeToMinutes(endB) - parseTimeToMinutes(startB);
  const endBMins = startBMins + (durationB < 0 ? durationB + 24 * 60 : durationB);

  return Math.max(startAMins, startBMins) < Math.min(endAMins, endBMins);
}

export function calculateTotalMonthlyHours(
  assignments: { date: Date; shift: { startTime: string; endTime: string } }[]
): number {
  if (assignments.length === 0) return 0;

  const byDay = new Map<number, { start: number; end: number }[]>();
  
  for (const a of assignments) {
    const base = Math.floor(a.date.getTime() / 60000);
    const startMins = base + parseTimeToMinutes(a.shift.startTime);
    const duration = parseTimeToMinutes(a.shift.endTime) - parseTimeToMinutes(a.shift.startTime);
    const endMins = startMins + (duration < 0 ? duration + 24 * 60 : duration);
    
    const dayKey = Math.floor(base / (24 * 60));
    if (!byDay.has(dayKey)) byDay.set(dayKey, []);
    byDay.get(dayKey)!.push({ start: startMins, end: endMins });
  }

  let totalMinutes = 0;
  for (const intervals of byDay.values()) {
    intervals.sort((a, b) => a.start - b.start);
    
    let currentStart = intervals[0].start;
    let currentEnd = intervals[0].end;
    
    for (let i = 1; i < intervals.length; i++) {
      if (intervals[i].start <= currentEnd) {
        currentEnd = Math.max(currentEnd, intervals[i].end);
      } else {
        totalMinutes += (currentEnd - currentStart);
        currentStart = intervals[i].start;
        currentEnd = intervals[i].end;
      }
    }
    totalMinutes += (currentEnd - currentStart);
  }

  return totalMinutes / 60;
}

export function getDateRange(
  mode: "day" | "week" | "month",
  referenceDate: Date
): { start: Date; end: Date } {
  const year = referenceDate.getUTCFullYear();
  const month = referenceDate.getUTCMonth();
  const day = referenceDate.getUTCDate();

  if (mode === "day") {
    const date = new Date(Date.UTC(year, month, day));
    return { start: date, end: date };
  }

  if (mode === "week") {
    const dayOfWeek = referenceDate.getUTCDay();
    const daysFromMonday = (dayOfWeek + 6) % 7;
    const start = new Date(Date.UTC(year, month, day - daysFromMonday));
    return {
      start,
      end: new Date(Date.UTC(
        start.getUTCFullYear(),
        start.getUTCMonth(),
        start.getUTCDate() + 6
      )),
    };
  }
  return {
    start: new Date(Date.UTC(year, month, 1)),
    end: new Date(Date.UTC(year, month + 1, 0)),
  };
}

export function getRequiredStaff(
  date: Date,
  shiftTemplateId: string,
  storeId: string,
  rules: { dayOfWeek: number; shiftTemplateId: string; storeId: string; requiredStaff: number }[],
  overrides: { date: Date; shiftTemplateId: string; storeId: string; requiredStaff: number }[]
): number {
  const dateStr = formatDateOnly(date);
  const override = overrides.find(
    (o) =>
      o.storeId === storeId &&
      o.shiftTemplateId === shiftTemplateId &&
      formatDateOnly(o.date) === dateStr
  );
  if (override) return override.requiredStaff;

  const dayOfWeek = date.getUTCDay();
  const rule = rules.find(
    (r) =>
      r.storeId === storeId &&
      r.shiftTemplateId === shiftTemplateId &&
      r.dayOfWeek === dayOfWeek
  );
  return rule?.requiredStaff ?? 1;
}

export function buildAssignmentSlots(
  dates: Date[],
  stores: { id: string; name: string }[],
  shifts: ShiftTime[],
  rules: { dayOfWeek: number; shiftTemplateId: string; storeId: string; requiredStaff: number }[],
  overrides: { date: Date; shiftTemplateId: string; storeId: string; requiredStaff: number }[],
  existing: {
    id: string;
    storeId: string;
    shiftTemplateId: string;
    date: Date;
    slotIndex: number;
    employeeId: string | null;
    faults?: { id: string; note: string | null }[];
  }[]
): AssignmentSlot[] {
  const slots: AssignmentSlot[] = [];
  const shiftsByStore = new Map<string, ShiftTime[]>();
  const rulesByKey = new Map<string, number>();
  const overridesByKey = new Map<string, number>();
  const existingByKey = new Map<string, (typeof existing)[number]>();

  for (const shift of shifts) {
    const storeShifts = shiftsByStore.get(shift.storeId) ?? [];
    storeShifts.push(shift);
    shiftsByStore.set(shift.storeId, storeShifts);
  }

  for (const storeShifts of shiftsByStore.values()) {
    storeShifts.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  for (const rule of rules) {
    rulesByKey.set(
      `${rule.storeId}|${rule.shiftTemplateId}|${rule.dayOfWeek}`,
      rule.requiredStaff
    );
  }

  for (const override of overrides) {
    overridesByKey.set(
      `${override.storeId}|${override.shiftTemplateId}|${formatDateOnly(override.date)}`,
      override.requiredStaff
    );
  }

  const existingByShiftDate = new Map<string, typeof existing>();
  for (const assignment of existing) {
    const key = `${assignment.storeId}|${assignment.shiftTemplateId}|${formatDateOnly(assignment.date)}`;
    const list = existingByShiftDate.get(key) ?? [];
    list.push(assignment);
    existingByShiftDate.set(key, list);

    existingByKey.set(
      `${assignment.storeId}|${assignment.shiftTemplateId}|${formatDateOnly(assignment.date)}|${assignment.slotIndex}`,
      assignment
    );
  }

  for (const date of dates) {
    const dateStr = formatDateOnly(date);
    const dayOfWeek = date.getUTCDay();
    for (const store of stores) {
      const storeShifts = shiftsByStore.get(store.id) ?? [];

      for (const shift of storeShifts) {
        const existingForShiftDate = existingByShiftDate.get(`${store.id}|${shift.id}|${dateStr}`) ?? [];
        const hasExisting = existingForShiftDate.length > 0;

        // Nếu ca làm đã ngừng hoạt động (inactive/đã xóa):
        if (shift.isActive === false) {
          if (!hasExisting) continue;
          // Chỉ sinh slot cho các ca thực tế đã phân công, không sinh slot trống
          for (const item of existingForShiftDate) {
            slots.push({
              storeId: store.id,
              shiftTemplateId: shift.id,
              date,
              slotIndex: item.slotIndex,
              requiredStaff: existingForShiftDate.length,
              employeeId: item.employeeId ?? null,
              assignmentId: item.id,
              faults: item.faults,
            });
          }
          continue;
        }

        // Kiểm tra xem ca làm này có áp dụng cho ngày này không
        if (shift.periodStartDate && shift.periodEndDate) {
          if (dateStr < shift.periodStartDate || dateStr > shift.periodEndDate) {
            // Nếu ngày nằm ngoài kỳ cấu hình nhưng ĐÃ CÓ PHÂN CÔNG THỰC TẾ (dữ liệu lịch sử) -> Vẫn hiển thị
            if (!hasExisting) {
              continue;
            }
          }
        } else if (dateStr >= "2026-10-01" && !hasExisting) {
          // Bắt đầu từ tháng 10/2026, ca không thuộc bảng cấu hình sẽ không hiển thị/sinh slot trừ khi có phân công lịch sử
          continue;
        }

        const maxExistingSlot = existingForShiftDate.reduce((max, e) => Math.max(max, e.slotIndex), -1);
        const required =
          overridesByKey.get(`${store.id}|${shift.id}|${dateStr}`) ??
          rulesByKey.get(`${store.id}|${shift.id}|${dayOfWeek}`) ??
          1;
        const numSlots = Math.max(required, maxExistingSlot + 1);

        for (let slotIndex = 0; slotIndex < numSlots; slotIndex++) {
          const found = existingByKey.get(
            `${store.id}|${shift.id}|${dateStr}|${slotIndex}`
          );
          slots.push({
            storeId: store.id,
            shiftTemplateId: shift.id,
            date,
            slotIndex,
            requiredStaff: required,
            employeeId: found?.employeeId ?? null,
            assignmentId: found?.id,
            faults: found?.faults,
          });
        }
      }
    }
  }

  return slots;
}

export type EmployeeForSchedule = {
  id: string;
  name: string;
  maxShiftsPerMonth: number;
  maxHoursPerMonth: number;
  storeIds: string[];
  storeMaxHours?: Record<string, number | null>;
};

export type AssignmentRecord = {
  employeeId: string | null;
  storeId: string;
  shiftTemplateId: string;
  date: Date;
  slotIndex: number;
  shift: ShiftTime;
};

type AutoAssignOptions = {
  preserveManual?: boolean;
  contextAssignments?: AssignmentRecord[];
};

export function autoAssignShifts(
  slots: AssignmentSlot[],
  employees: EmployeeForSchedule[],
  shifts: ShiftTime[],
  stores: { id: string; maxShiftsPerDay: number | null; maxHoursPerDay: number | null }[],
  options: boolean | AutoAssignOptions = true
): AssignmentSlot[] {
  const preserveManual =
    typeof options === "boolean" ? options : options.preserveManual ?? true;
  const contextAssignments =
    typeof options === "boolean" ? [] : options.contextAssignments ?? [];
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const result = slots.map((s) => ({ ...s }));
  const resultKeys = new Set(result.map(slotKey));

  const manualKeys = new Set<string>();

  if (preserveManual) {
    const dailyEmployeeStats = new Map<string, { shifts: number; hours: number }>();
    
    for (const ca of contextAssignments) {
      if (!ca.employeeId) continue;
      const dateStr = formatDateOnly(ca.date);
      const statKey = `${ca.employeeId}|${dateStr}`;
      const stats = dailyEmployeeStats.get(statKey) || { shifts: 0, hours: 0 };
      stats.shifts += 1;
      stats.hours += ca.shift.durationHours;
      dailyEmployeeStats.set(statKey, stats);
    }

    for (const s of result) {
      if (!s.employeeId) continue;

      const store = stores.find((st) => st.id === s.storeId);
      const shift = shiftMap.get(s.shiftTemplateId);
      if (!store || !shift) continue;

      const dateStr = formatDateOnly(s.date);
      const statKey = `${s.employeeId}|${dateStr}`;
      const stats = dailyEmployeeStats.get(statKey) || { shifts: 0, hours: 0 };

      const newShifts = stats.shifts + 1;
      const newHours = stats.hours + shift.durationHours;

      let valid = true;
      if (store.maxShiftsPerDay !== null && newShifts > store.maxShiftsPerDay) valid = false;
      if (store.maxHoursPerDay !== null && newHours > store.maxHoursPerDay) valid = false;

      const employee = employees.find(e => e.id === s.employeeId);
      if (!employee || !employee.storeIds.includes(s.storeId)) valid = false;

      if (valid) {
        stats.shifts = newShifts;
        stats.hours = newHours;
        dailyEmployeeStats.set(statKey, stats);
        manualKeys.add(slotKey(s));
      } else {
        s.employeeId = null;
        s.assignmentId = undefined;
      }
    }
  }

  const assigned: AssignmentRecord[] = result
    .filter((s) => s.employeeId)
    .map((s) => ({
      employeeId: s.employeeId,
      storeId: s.storeId,
      shiftTemplateId: s.shiftTemplateId,
      date: s.date,
      slotIndex: s.slotIndex,
      shift: shiftMap.get(s.shiftTemplateId)!,
    }))
    .filter((a) => Boolean(a.shift));

  for (const assignment of contextAssignments) {
    if (!assignment.employeeId || resultKeys.has(recordKey(assignment))) continue;
    assigned.push(assignment);
  }

  const emptySlots = result.filter(
    (s) => !s.employeeId && !manualKeys.has(slotKey(s))
  );
  const orderedEmptySlots = orderSlotsForMonthlySpread(emptySlots, shiftMap);

  for (const slot of orderedEmptySlots) {
    const shift = shiftMap.get(slot.shiftTemplateId);
    if (!shift) continue;

    const store = stores.find(s => s.id === slot.storeId);
    const storeConfig = store ? { maxShiftsPerDay: store.maxShiftsPerDay, maxHoursPerDay: store.maxHoursPerDay } : undefined;

    const candidates = employees
      .filter((e) => e.storeIds.includes(slot.storeId))
      .map((employee) => ({
        employee,
        score: scoreCandidate(employee, slot, shift, assigned, shifts, storeConfig),
      }))
      .filter((c) => c.score > INVALID_CANDIDATE_SCORE)
      .sort((a, b) => b.score - a.score);

    if (candidates.length > 0) {
      slot.employeeId = candidates[0].employee.id;
      assigned.push({
        employeeId: candidates[0].employee.id,
        storeId: slot.storeId,
        shiftTemplateId: slot.shiftTemplateId,
        date: slot.date,
        slotIndex: slot.slotIndex,
        shift,
      });
    }
  }

  return result;
}

function slotKey(s: AssignmentSlot): string {
  return `${s.storeId}|${s.shiftTemplateId}|${formatDateOnly(s.date)}|${s.slotIndex}`;
}

function recordKey(s: AssignmentRecord): string {
  return `${s.storeId}|${s.shiftTemplateId}|${formatDateOnly(s.date)}|${s.slotIndex}`;
}

function orderSlotsForMonthlySpread(
  slots: AssignmentSlot[],
  shiftMap: Map<string, ShiftTime>
): AssignmentSlot[] {
  const slotsByDate = new Map<string, AssignmentSlot[]>();
  const metaByKey = new Map<string, { dateRank: number; dailyRank: number; baseRank: number }>();

  for (const slot of slots) {
    const dateKey = formatDateOnly(slot.date);
    const daySlots = slotsByDate.get(dateKey) ?? [];
    daySlots.push(slot);
    slotsByDate.set(dateKey, daySlots);
  }

  for (const [dateKey, daySlots] of slotsByDate) {
    const sortedDaySlots = [...daySlots].sort((a, b) => compareSlotBaseOrder(a, b, shiftMap));
    const date = sortedDaySlots[0]?.date;
    const dateRank = date ? getBalancedDateRank(date) : 0;
    const offset = date ? (date.getUTCDate() - 1) % Math.max(sortedDaySlots.length, 1) : 0;

    sortedDaySlots.forEach((slot, index) => {
      const dailyRank = (index - offset + sortedDaySlots.length) % sortedDaySlots.length;
      metaByKey.set(slotKey(slot), {
        dateRank,
        dailyRank,
        baseRank: index,
      });
    });
  }

  return [...slots].sort((a, b) => {
    const aMeta = metaByKey.get(slotKey(a));
    const bMeta = metaByKey.get(slotKey(b));

    if (aMeta && bMeta) {
      if (aMeta.dailyRank !== bMeta.dailyRank) return aMeta.dailyRank - bMeta.dailyRank;
      if (aMeta.dateRank !== bMeta.dateRank) return aMeta.dateRank - bMeta.dateRank;
      if (aMeta.baseRank !== bMeta.baseRank) return aMeta.baseRank - bMeta.baseRank;
    }

    return compareSlotBaseOrder(a, b, shiftMap);
  });
}

function compareSlotBaseOrder(
  a: AssignmentSlot,
  b: AssignmentSlot,
  shiftMap: Map<string, ShiftTime>
): number {
  const aShift = shiftMap.get(a.shiftTemplateId);
  const bShift = shiftMap.get(b.shiftTemplateId);
  const aDate = formatDateOnly(a.date);
  const bDate = formatDateOnly(b.date);

  if (aDate !== bDate) return aDate.localeCompare(bDate);
  if (a.slotIndex !== b.slotIndex) return a.slotIndex - b.slotIndex;
  if ((aShift?.sortOrder ?? 0) !== (bShift?.sortOrder ?? 0)) {
    return (aShift?.sortOrder ?? 0) - (bShift?.sortOrder ?? 0);
  }
  if (a.storeId !== b.storeId) return a.storeId.localeCompare(b.storeId);
  return a.shiftTemplateId.localeCompare(b.shiftTemplateId);
}

function getBalancedDateRank(date: Date): number {
  const dayIndex = date.getUTCDate() - 1;
  const daysInMonth = getUtcDaysInMonth(date);
  const bits = Math.ceil(Math.log2(daysInMonth));
  let rank = 0;

  for (let i = 0; i < bits; i++) {
    if (dayIndex & (1 << i)) {
      rank |= 1 << (bits - i - 1);
    }
  }

  return rank;
}

function scoreCandidate(
  employee: EmployeeForSchedule,
  slot: AssignmentSlot,
  shift: ShiftTime,
  assigned: AssignmentRecord[],
  allShifts: ShiftTime[],
  storeConfig?: { maxShiftsPerDay: number | null, maxHoursPerDay: number | null }
): number {
  const dateStr = formatDateOnly(slot.date);
  const sameDayShifts = assigned.filter(
    (a) => a.employeeId === employee.id && formatDateOnly(a.date) === dateStr
  );

  const conflicts = validateAssignment(
    employee.id,
    slot.storeId,
    slot.shiftTemplateId,
    slot.date,
    slot.slotIndex,
    slot.requiredStaff,
    assigned.map((a) => ({
      id: "temp",
      employeeId: a.employeeId,
      storeId: a.storeId,
      shiftTemplateId: a.shiftTemplateId,
      date: a.date,
      slotIndex: a.slotIndex,
      shiftTemplate: a.shift,
    })),
    allShifts,
    employee,
    storeConfig
  );

  const autoSchedulingConflicts = conflicts.filter(c => c.type !== "MONTHLY_MAX_SHIFTS");
  if (autoSchedulingConflicts.length > 0) return INVALID_CANDIDATE_SCORE;

  let score = 0;
  const yesterday = formatDateOnly(addDays(slot.date, -1));
  const monthKey = getUtcMonthKey(slot.date);
  const slotDateKey = formatDateOnly(slot.date);
  
  // Tính hạn mức giờ làm trong ngày để giữ tốc độ dàn đều trong tháng (pacing)
  const monthHourPaceLimit = (employee.maxHoursPerMonth * slot.date.getUTCDate()) / getUtcDaysInMonth(slot.date);

  const employeeMonthAssignments = assigned.filter(
    (a) => a.employeeId === employee.id && getUtcMonthKey(a.date) === monthKey
  );
  
  const monthHoursThroughDate = calculateTotalMonthlyHours(
    employeeMonthAssignments
      .filter((a) => formatDateOnly(a.date) <= slotDateKey)
      .map((a) => ({ date: a.date, shift: a.shift }))
  );
  const overPaceHours = Math.max(0, monthHoursThroughDate + shift.durationHours - monthHourPaceLimit);

  const monthHours = calculateTotalMonthlyHours(
    employeeMonthAssignments.map((a) => ({ date: a.date, shift: a.shift }))
  );

  const weekShifts = assigned.filter(
    (a) => {
      if (a.employeeId !== employee.id) return false;
      const { start, end } = getDateRange("week", slot.date);
      const assignmentDate = formatDateOnly(a.date);
      return assignmentDate >= formatDateOnly(start) && assignmentDate <= formatDateOnly(end);
    }
  ).length;

  const storeMonthShifts = employeeMonthAssignments.filter(
    (a) => a.storeId === slot.storeId
  ).length;
  const shiftPositionMonthShifts = employeeMonthAssignments.filter((a) =>
    sameShiftPosition(a.shift, shift)
  ).length;

  score -= monthHours * 5;
  score -= weekShifts * 5;
  score -= storeMonthShifts * 18;
  score -= shiftPositionMonthShifts * 22;
  score -= overPaceHours * 30;

  const newMonthHours = monthHours + shift.durationHours;
  if (newMonthHours > employee.maxHoursPerMonth) {
    score -= (newMonthHours - employee.maxHoursPerMonth) * 100;
  }

  const yesterdayShift = assigned.find(
    (a) =>
      a.employeeId === employee.id && formatDateOnly(a.date) === yesterday
  );

  if (yesterdayShift) {
    if (yesterdayShift.shiftTemplateId === slot.shiftTemplateId) {
      score -= 80;
    } else {
      score += 60;
    }
    if (yesterdayShift.storeId === slot.storeId) {
      score -= 20;
    } else {
      score += 30;
    }
  } else {
    score += 20;
  }

  score -= sameDayShifts.length * 40;
  score += Math.max(0, employee.maxHoursPerMonth - monthHours) * 0.5;

  const storeLimit = employee.storeMaxHours?.[slot.storeId];
  if (storeLimit !== undefined && storeLimit !== null && storeLimit > 0) {
    const storeHours = calculateTotalMonthlyHours(
      employeeMonthAssignments
        .filter((a) => a.storeId === slot.storeId)
        .map((a) => ({ date: a.date, shift: a.shift }))
    );
    score += Math.max(0, storeLimit - (storeHours + shift.durationHours)) * 1.5;
  }

  score += stableNoise(`${employee.id}|${slot.storeId}|${slot.shiftTemplateId}|${slotDateKey}`);

  return score;
}

export function getUtcMonthKey(date: Date): string {
  return formatDateOnly(date).slice(0, 7);
}

function getUtcDaysInMonth(date: Date): number {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)
  ).getUTCDate();
}

function stableNoise(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return (hash % 100) / 20;
}

function normalizeShiftName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function sameShiftPosition(a: ShiftTime, b: ShiftTime): boolean {
  return a.sortOrder === b.sortOrder || normalizeShiftName(a.name) === normalizeShiftName(b.name);
}

export function validateAssignment(
  employeeId: string,
  storeId: string,
  shiftTemplateId: string,
  date: Date,
  slotIndex: number,
  requiredStaff: number,
  allAssignments: {
    id: string;
    employeeId: string | null;
    storeId: string;
    shiftTemplateId: string;
    date: Date;
    slotIndex: number;
    shiftTemplate: ShiftTime;
  }[],
  shifts: ShiftTime[],
  employee?: EmployeeForSchedule,
  storeConfig?: { maxShiftsPerDay: number | null, maxHoursPerDay: number | null },
  originalStats?: { monthHours: number, monthShifts: number }
): ScheduleConflict[] {
  const conflicts: ScheduleConflict[] = [];
  const dateStr = formatDateOnly(date);
  const targetShift = shifts.find((s) => s.id === shiftTemplateId);
  if (!targetShift) return conflicts;

  const sameSlotOthers = allAssignments.filter(
    (a) =>
      a.storeId === storeId &&
      a.shiftTemplateId === shiftTemplateId &&
      formatDateOnly(a.date) === dateStr &&
      a.slotIndex !== slotIndex &&
      a.employeeId === employeeId
  );
  if (sameSlotOthers.length > 0) {
    conflicts.push({
      type: "OVERLAP",
      message: "Nhân viên đã được xếp vào ca này",
      employeeId,
      date: dateStr,
    });
  }

  const employeeAssignments = allAssignments.filter(
    (a) => a.employeeId === employeeId && formatDateOnly(a.date) === dateStr
  );

  if (storeConfig?.maxShiftsPerDay !== undefined && storeConfig.maxShiftsPerDay !== null) {
    const maxShifts = storeConfig.maxShiftsPerDay;
    if (employeeAssignments.length >= maxShifts) {
      const exceededShifts = (employeeAssignments.length + 1) - maxShifts;
      conflicts.push({
        type: "DAILY_MAX_SHIFTS",
        message: `Mỗi nhân viên chỉ được làm tối đa ${maxShifts} ca trong một ngày. Số ca đã vượt trong ngày: ${exceededShifts} ca`,
        employeeId,
        date: dateStr,
      });
    }
  }

  if (storeConfig?.maxHoursPerDay) {
    const currentHours = employeeAssignments.reduce((acc, a) => acc + a.shiftTemplate.durationHours, 0);
    const totalHours = currentHours + targetShift.durationHours;
    if (totalHours > storeConfig.maxHoursPerDay) {
      conflicts.push({
        type: "DAILY_MAX_HOURS",
        message: `Mỗi nhân viên chỉ được làm tối đa ${storeConfig.maxHoursPerDay} giờ trong một ngày. Tổng giờ nếu xếp: ${totalHours} giờ`,
        employeeId,
        date: dateStr,
      });
    }
  }

  for (const existing of employeeAssignments) {
    if (
      existing.storeId === storeId &&
      existing.shiftTemplateId === shiftTemplateId &&
      existing.slotIndex === slotIndex
    ) {
      continue;
    }
    if (existing.storeId !== storeId) {
      if (
        checkIntervalOverlap(
          date,
          targetShift.startTime,
          targetShift.endTime,
          existing.date,
          existing.shiftTemplate.startTime,
          existing.shiftTemplate.endTime
        )
      ) {
        conflicts.push({
          type: "OVERLAP",
          message: `Trùng giờ với ca ${existing.shiftTemplate.name} tại cửa hàng khác`,
          employeeId,
          date: dateStr,
        });
      }
    }
  }

  if (requiredStaff >= 1) {
    const filled = allAssignments.filter(
      (a) =>
        a.storeId === storeId &&
        a.shiftTemplateId === shiftTemplateId &&
        formatDateOnly(a.date) === dateStr &&
        a.employeeId &&
        a.slotIndex !== slotIndex
    );
    if (filled.length >= requiredStaff) {
      conflicts.push({
        type: "SINGLE_STAFF",
        message: "Ca này đã đủ nhân viên, không thể thêm người khác",
        date: dateStr,
      });
    }
  }

  if (employee) {
    if (!employee.storeIds.includes(storeId)) {
      conflicts.push({
        type: "OVER_CAPACITY",
        message: "Nhân viên không được phân công cho cửa hàng này",
        employeeId,
        date: dateStr,
      });
    }

    const monthHours = calculateTotalMonthlyHours(
      allAssignments
        .filter(
          (a) =>
            a.employeeId === employeeId &&
            getUtcMonthKey(a.date) === getUtcMonthKey(date)
        )
        .map(a => ({ date: a.date, shift: { startTime: a.shiftTemplate.startTime, endTime: a.shiftTemplate.endTime } }))
    );

    const newTotalHours = monthHours + targetShift.durationHours;

    if (newTotalHours > employee.maxHoursPerMonth && (originalStats === undefined || newTotalHours > originalStats.monthHours)) {
      const exceededHours = newTotalHours - employee.maxHoursPerMonth;
      conflicts.push({
        type: "MONTHLY_MAX_HOURS",
        message: `Vượt số giờ tối đa/tháng (${employee.maxHoursPerMonth}h). Số giờ đã vượt trong tháng: ${exceededHours} giờ`,
        employeeId,
        date: dateStr,
      });
    }

    const storeLimit = employee.storeMaxHours?.[storeId];
    if (storeLimit !== undefined && storeLimit !== null && storeLimit > 0) {
      const storeMonthHours = calculateTotalMonthlyHours(
        allAssignments
          .filter(
            (a) =>
              a.employeeId === employeeId &&
              a.storeId === storeId &&
              getUtcMonthKey(a.date) === getUtcMonthKey(date)
          )
          .map(a => ({ date: a.date, shift: { startTime: a.shiftTemplate.startTime, endTime: a.shiftTemplate.endTime } }))
      );

      const newStoreHours = storeMonthHours + targetShift.durationHours;
      if (newStoreHours > storeLimit) {
        const exceededStoreHours = Math.round((newStoreHours - storeLimit) * 10) / 10;
        conflicts.push({
          type: "STORE_MONTHLY_MAX_HOURS",
          message: `Vượt số giờ tối đa/tháng tại cửa hàng này (${storeLimit}h). Số giờ nếu xếp: ${newStoreHours}h (vượt ${exceededStoreHours}h)`,
          employeeId,
          date: dateStr,
        });
      }
    }

    const monthShifts = allAssignments.filter(
      (a) =>
        a.employeeId === employeeId &&
        getUtcMonthKey(a.date) === getUtcMonthKey(date)
    ).length;

    const newTotalShifts = monthShifts + 1;

    if (employee.maxShiftsPerMonth !== undefined && employee.maxShiftsPerMonth !== null && newTotalShifts > employee.maxShiftsPerMonth && (originalStats === undefined || newTotalShifts > originalStats.monthShifts)) {
      const exceededShifts = newTotalShifts - employee.maxShiftsPerMonth;
      conflicts.push({
        type: "MONTHLY_MAX_SHIFTS",
        message: `Vượt số ca tối đa/tháng (${employee.maxShiftsPerMonth} ca). Số ca đã vượt trong tháng: ${exceededShifts} ca`,
        employeeId,
        date: dateStr,
      });
    }
  }

  return conflicts;
}

export function findUnfilledShifts(
  slots: AssignmentSlot[],
  stores: { id: string; name: string }[],
  shifts: ShiftTime[]
): UnfilledShift[] {
  const unfilled: UnfilledShift[] = [];
  const storeMap = new Map(stores.map((s) => [s.id, s.name]));
  const shiftMap = new Map(shifts.map((s) => [s.id, s.name]));

  for (const slot of slots) {
    if (!slot.employeeId) {
      unfilled.push({
        storeId: slot.storeId,
        storeName: storeMap.get(slot.storeId) ?? "",
        shiftName: shiftMap.get(slot.shiftTemplateId) ?? "",
        date: formatDateOnly(slot.date),
        slotIndex: slot.slotIndex,
        requiredStaff: slot.requiredStaff,
      });
    }
  }

  return unfilled;
}

export function formatDateVi(date: Date): string {
  return format(date, "EEEE, dd/MM/yyyy", { locale: vi });
}

export function getDaysInRange(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  let currentTime = Date.UTC(
    start.getUTCFullYear(),
    start.getUTCMonth(),
    start.getUTCDate()
  );
  const endTime = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());

  while (currentTime <= endTime) {
    days.push(new Date(currentTime));
    currentTime += 24 * 60 * 60 * 1000;
  }

  return days;
}
