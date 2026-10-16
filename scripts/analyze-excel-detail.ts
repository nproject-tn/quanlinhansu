import ExcelJS from "exceljs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";

const envConfig = dotenv.config({ path: ".env.production.manual" });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;
const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function analyze() {
  const filePath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const ws = workbook.worksheets[0];
  const excelRows: Array<{
    row: number;
    date: string;
    store: string;
    employeeName: string;
    shiftRange: string;
    duration: number;
  }> = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const dateVal = row.getCell(1).value;
    const storeVal = String(row.getCell(2).value || "").trim();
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
      store: storeVal,
      employeeName: empVal,
      shiftRange: shiftVal.replace(/\s+/g, ""), // e.g. "10:00-12:00"
      duration: durVal,
    });
  }

  console.log(`Loaded ${excelRows.length} rows from Excel.`);

  // Normalize shift ranges
  // In Excel we saw:
  // 08:00-11:00
  // 09:00-11:00 (on 2026-09-10)
  // 10:00-12:00
  // 10:00-14:00 (on 09/09, 09/15, 09/21, 09/23, 09/27)
  // 11:00-14:00
  // 12:00-14:00
  // 19:00-21:00
  // 19:00-22:00 (on 09/01, 09/12, 09/17, 09/20, 09/21, 09/22, 09/23, 09/27)
  // 19:00-23:00 (on 09/09)
  // 21:00-23:00
  // 23:00-01:00

  // Check employees in DB
  const employees = await prisma.employee.findMany({
    where: { companyId: "tokyolife-hcm" },
    select: { id: true, name: true }
  });
  console.log("\nEmployees in DB (tokyolife-hcm):");
  for (const e of employees) {
    console.log(`  ${e.name.padEnd(25)} -> ${e.id}`);
  }

  // Check unique employees in Excel
  const uniqueNames = Array.from(new Set(excelRows.map(r => r.employeeName)));
  console.log("\nMatching Excel employees to DB:");
  for (const name of uniqueNames) {
    const match = employees.find(e => e.name.toLowerCase() === name.toLowerCase());
    console.log(`  ${name.padEnd(25)} -> ${match ? match.id : "❌ NOT FOUND"}`);
  }

  // Let's analyze shifts by date in Excel:
  console.log("\n--- Daily Detail from Excel ---");
  const dates = Array.from(new Set(excelRows.map(r => r.date))).sort();
  for (const d of dates) {
    const items = excelRows.filter(r => r.date === d);
    console.log(`Date: ${d} (${items.length} shifts)`);
    for (const it of items) {
      console.log(`   ${it.shiftRange.padEnd(15)} | ${it.employeeName.padEnd(22)} | ${it.duration}h (Row ${it.row})`);
    }
  }
}

analyze()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
