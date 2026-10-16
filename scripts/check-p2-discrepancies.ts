import ExcelJS from "exceljs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";

const envConfig = dotenv.config({ path: ".env.production.manual" });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;
const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function checkP2Discrepancies() {
  const filePath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const ws = workbook.worksheets[0];
  const excelRows: Array<{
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
        gte: new Date("2026-09-07T00:00:00.000Z"),
        lte: new Date("2026-09-30T23:59:59.999Z")
      }
    },
    include: {
      shiftTemplate: true,
      employee: true
    },
    orderBy: [{ date: "asc" }, { shiftTemplate: { startTime: "asc" } }]
  });

  console.log("=== CHECKING DATES 07/09 to 28/09 ===");
  const dates = Array.from(new Set(excelRows.map(r => r.date))).filter(d => d >= "2026-09-07").sort();

  for (const d of dates) {
    const exItems = excelRows.filter(r => r.date === d);
    // Exclude the 08:00-11:00 fake restored template from DB list for fair comparison
    const dbItems = dbAssignments.filter(a => 
      a.date.toISOString().slice(0, 10) === d && 
      a.shiftTemplateId !== "cmr6l253s000104lgbcbpyvjz"
    );

    console.log(`\n📅 Ngày ${d}:`);
    console.log("  EXCEL:", exItems.map(x => `${x.shiftRange} [${x.employeeName}]`).join(" | "));
    console.log("  DB (excl Ca1 8-11):", dbItems.map(x => `${x.shiftTemplate.name} (${x.shiftTemplate.startTime}-${x.shiftTemplate.endTime}) [${x.employee?.name}]`).join(" | "));
  }
}

checkP2Discrepancies()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
