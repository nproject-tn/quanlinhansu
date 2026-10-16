import ExcelJS from "exceljs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";

const envConfig = dotenv.config({ path: ".env.production.manual" });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;
const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function compare() {
  const filePath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const ws = workbook.worksheets[0];
  const excelRows: Array<{
    row: number;
    date: string;
    employeeName: string;
    shiftRange: string;
    duration: number;
  }> = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const dateVal = row.getCell(1).value;
    const empVal = String(row.getCell(5).value || "").trim();
    const shiftVal = String(row.getCell(7).value || "").trim();
    const durVal = Number(row.getCell(10).value || 0);

    if (!dateVal || !empVal || !shiftVal) continue;

    let dateStr = "";
    if (dateVal instanceof Date) {
      dateStr = dateVal.toISOString().slice(0, 10);
    } else if (typeof dateVal === "string") {
      dateStr = dateVal.slice(0, 10);
    } else {
      dateStr = String(dateVal).slice(0, 10);
    }

    excelRows.push({
      row: r,
      date: dateStr,
      employeeName: empVal,
      shiftRange: shiftVal.replace(/\s+/g, ""),
      duration: durVal,
    });
  }

  const storeId = "cmr6l24xx000004lgbkkptb72";
  const dbAssignments = await prisma.shiftAssignment.findMany({
    where: {
      shiftTemplate: { storeId },
      date: {
        gte: new Date("2026-09-01T00:00:00.000Z"),
        lte: new Date("2026-09-30T23:59:59.999Z")
      }
    },
    include: {
      shiftTemplate: true,
      employee: true
    },
    orderBy: [{ date: "asc" }, { shiftTemplate: { startTime: "asc" } }]
  });

  console.log("=== COMPARISON FOR EACH DATE ===");
  const allDates = Array.from(new Set([...excelRows.map(r => r.date), ...dbAssignments.map(a => a.date.toISOString().slice(0, 10))])).sort();

  for (const d of allDates) {
    const exItems = excelRows.filter(r => r.date === d);
    const dbItems = dbAssignments.filter(a => a.date.toISOString().slice(0, 10) === d);

    console.log(`\n📅 Ngày: ${d} | Excel: ${exItems.length} ca | DB: ${dbItems.length} ca`);
    console.log("  [EXCEL]:");
    for (const ex of exItems) {
      console.log(`    - ${ex.shiftRange.padEnd(12)} -> ${ex.employeeName} (${ex.duration}h)`);
    }
    console.log("  [DB]:");
    for (const db of dbItems) {
      console.log(`    - ${db.shiftTemplate.name} (${db.shiftTemplate.startTime}-${db.shiftTemplate.endTime}) -> ${db.employee?.name} (Assign: ${db.id})`);
    }
  }
}

compare()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
