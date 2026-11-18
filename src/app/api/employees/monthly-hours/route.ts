import { format } from "date-fns";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";
import { getDateRange, calculateTotalMonthlyHours } from "@/lib/schedule-engine";
import { formatDateOnly, parseDateOnly } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER"], [{ module: "employees", action: "VIEW_HOURS" }, { module: "employees", action: "VIEW" }]);
  if (error || !companyId) return error;

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") ?? format(new Date(), "yyyy-MM");
  const { start, end } = getDateRange("month", parseDateOnly(`${month}-01`));

  const storeIdsParam = searchParams.get("storeIds") || searchParams.get("storeId");
  const requestedStoreIds = storeIdsParam
    ? storeIdsParam.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const employeeIdsParam = searchParams.get("employeeIds") || searchParams.get("employeeId");
  const requestedEmployeeIds = employeeIdsParam
    ? employeeIdsParam.split(",").map((e) => e.trim()).filter(Boolean)
    : [];

  const storeFilter = requestedStoreIds.length > 0 ? { storeId: { in: requestedStoreIds } } : {};
  const employeeFilter = requestedEmployeeIds.length > 0 ? { id: { in: requestedEmployeeIds } } : {};

  // Build employee query conditions
  let employeeWhere: any = {
    companyId,
    ...employeeFilter,
  };

  if (requestedStoreIds.length > 0) {
    employeeWhere = {
      ...employeeWhere,
      OR: [
        {
          isArchived: false,
          deletedAt: null,
          stores: { some: { storeId: { in: requestedStoreIds } } },
        },
        {
          shiftAssignments: {
            some: {
              storeId: { in: requestedStoreIds },
              date: { gte: start, lte: end },
              employeeId: { not: null },
            },
          },
        },
      ],
    };
  } else {
    employeeWhere = {
      ...employeeWhere,
      OR: [
        { isArchived: false, deletedAt: null },
        { shiftAssignments: { some: { date: { gte: start, lte: end }, employeeId: { not: null } } } },
      ],
    };
  }

  const [employees, assignments, faultsRaw, overtimesRaw] = await Promise.all([
    prisma.employee.findMany({
      where: employeeWhere,
      select: {
        id: true,
        name: true,
        position: true,
        maxShiftsPerMonth: true,
        maxHoursPerMonth: true,
        deletedAt: true,
        isArchived: true,
        isActive: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.shiftAssignment.findMany({
      where: {
        companyId,
        employeeId: { not: null },
        date: { gte: start, lte: end },
        ...storeFilter,
        ...(requestedEmployeeIds.length > 0 ? { employeeId: { in: requestedEmployeeIds } } : {}),
      },
      select: {
        employeeId: true,
        storeId: true,
        shiftTemplateId: true,
        date: true,
        shiftTemplate: {
          select: {
            durationHours: true,
            startTime: true,
            endTime: true,
          },
        },
      },
    }),
    prisma.shiftFault.findMany({
      where: {
        companyId,
        assignment: {
          date: { gte: start, lte: end },
          ...storeFilter,
        },
        ...(requestedEmployeeIds.length > 0 ? { employeeId: { in: requestedEmployeeIds } } : {}),
      },
      select: {
        id: true,
        employeeId: true,
        note: true,
        evidenceUrl: true,
        createdAt: true,
        assignment: {
          select: {
            date: true,
            shiftTemplate: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.shiftOvertime.findMany({
      where: {
        companyId,
        date: { gte: start, lte: end },
        ...storeFilter,
        ...(requestedEmployeeIds.length > 0 ? { employeeId: { in: requestedEmployeeIds } } : {}),
      },
      select: {
        employeeId: true,
        storeId: true,
        shiftTemplateId: true,
        date: true,
        hours: true,
      },
    }),
  ]);

  const totals = new Map<string, { actualHours: number; actualShifts: number; overtimeHours: number; faults: any[] }>();
  const validAssignedShiftKeys = new Set<string>();

  const assignmentsByEmployee = new Map<string, any[]>();
  for (const assignment of assignments) {
    if (!assignment.employeeId) continue;
    validAssignedShiftKeys.add(
      `${assignment.employeeId}|${assignment.storeId}|${assignment.shiftTemplateId}|${formatDateOnly(assignment.date)}`
    );
    if (!assignmentsByEmployee.has(assignment.employeeId)) {
      assignmentsByEmployee.set(assignment.employeeId, []);
    }
    assignmentsByEmployee.get(assignment.employeeId)!.push({
      date: assignment.date,
      shift: {
        startTime: assignment.shiftTemplate.startTime,
        endTime: assignment.shiftTemplate.endTime,
      }
    });
  }

  for (const employee of employees) {
    totals.set(employee.id, { actualHours: 0, actualShifts: 0, overtimeHours: 0, faults: [] });
  }

  for (const fault of faultsRaw) {
    if (totals.has(fault.employeeId)) {
      totals.get(fault.employeeId)!.faults.push({
        id: fault.id,
        note: fault.note,
        evidenceUrl: fault.evidenceUrl,
        date: fault.assignment.date,
        shiftName: fault.assignment.shiftTemplate.name,
        createdAt: fault.createdAt
      });
    }
  }

  for (const ot of overtimesRaw) {
    const key = `${ot.employeeId}|${ot.storeId}|${ot.shiftTemplateId}|${formatDateOnly(ot.date)}`;
    if (totals.has(ot.employeeId) && validAssignedShiftKeys.has(key)) {
      totals.get(ot.employeeId)!.overtimeHours += ot.hours;
    }
  }

  for (const assignment of assignments) {
    if (!assignment.employeeId) continue;

    const current = totals.get(assignment.employeeId);
    if (!current) continue;

    if (current.actualShifts === 0) {
      current.actualHours = calculateTotalMonthlyHours(assignmentsByEmployee.get(assignment.employeeId) || []);
    }
    current.actualShifts += 1;
  }

  return NextResponse.json(
    employees.map((employee) => {
      const total = totals.get(employee.id)!;
      const totalHours = total.actualHours + total.overtimeHours;
      return {
        ...employee,
        month,
        actualHours: Math.round(total.actualHours * 10) / 10,
        overtimeHours: Math.round(total.overtimeHours * 10) / 10,
        totalHours: Math.round(totalHours * 10) / 10,
        actualShifts: total.actualShifts,
        hoursDelta: Math.round((totalHours - employee.maxHoursPerMonth) * 10) / 10,
        shiftsDelta: total.actualShifts - employee.maxShiftsPerMonth,
        faults: total.faults,
        totalFaults: total.faults.length,
      };
    })
  );
}
