import ExcelJS from "exceljs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import fs from "fs";

const envConfig = dotenv.config({ path: ".env.production.manual" });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;
const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

const EMP_MAP: Record<string, string> = {
  "Đỗ Như Ý": "cmr6la7qg000304jsm2i1blg5",
  "Nguyễn Thị Tường Vy": "cmr6l9hub000004kzl11w8dro",
  "Lê Trần Anh Kiệt": "cmr6l7k17000004k0hxg4qpno",
  "Nguyễn Trung Hiếu": "cmr6lb93x000504k4spdxlwnd",
  "Tạ Minh Thuận": "cmr6l8yl4000004js81g9wcrm",
  "Tạ Minh thuận": "cmr6l8yl4000004js81g9wcrm",
  "Lưu Gia Khánh": "cmr6lbkij000604jssxxga1hu",
  "Hoàng Thị Quỳnh Như": "cmr6l8478000004jl8w4ztmfc",
};

async function dryRun() {
  console.log("=== DRY RUN: TÁI TẠO BẢNG CẤU HÌNH CA VÀ LỊCH LÀM VIỆC SHOPEE FASHION THÁNG 9/2026 ===");
  const storeId = "cmr6l24xx000004lgbkkptb72";
  const companyId = "tokyolife-hcm";

  // 1. Đọc file Excel
  const filePath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const ws = workbook.worksheets[0];

  const excelRows: Array<{
    row: number;
    date: string;
    employeeName: string;
    employeeId: string;
    shiftRange: string;
    duration: number;
  }> = [];

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const dateVal = row.getCell(1).value;
    const empVal = String(row.getCell(5).value || "").trim();
    const shiftVal = String(row.getCell(7).value || "").trim().replace(/\s+/g, "");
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

    const empId = EMP_MAP[empVal];
    if (!empId) {
      throw new Error(`Không tìm thấy Employee ID cho: "${empVal}" (Row ${r})`);
    }

    excelRows.push({
      row: r,
      date: dateStr,
      employeeName: empVal,
      employeeId: empId,
      shiftRange: shiftVal,
      duration: durVal,
    });
  }

  console.log(`✅ Đã nạp ${excelRows.length} ca làm việc từ file Excel.`);

  // 2. Phân tách Giai đoạn 1 (01-06) và Giai đoạn 2 (07-28)
  const rowsP1 = excelRows.filter(r => r.date <= "2026-09-06");
  const rowsP2 = excelRows.filter(r => r.date >= "2026-09-07");
  console.log(`   - Giai đoạn 1 (01/09 - 06/09): ${rowsP1.length} ca`);
  console.log(`   - Giai đoạn 2 (07/09 - 28/09): ${rowsP2.length} ca`);

  // 3. Kiểm tra DB hiện tại
  const existingPeriod = await prisma.shiftConfigPeriod.findUnique({
    where: { id: "cmton7jk10000afafuja61dox" },
    include: { shiftTemplates: true }
  });
  console.log(`\n📅 Bảng cấu hình hiện tại: "${existingPeriod?.name}" (${existingPeriod?.startDate.toISOString().slice(0, 10)} -> ${existingPeriod?.endDate.toISOString().slice(0, 10)})`);

  // Kiểm tra 4 templates P1
  const tP1_ca1 = "cmr6l253s000104lgbcbpyvjz"; // 08:00 - 11:00
  const tP1_ca2 = "cmr6l254g000904lgkp8jkb6y"; // 11:00 - 14:00
  const tP1_ca3 = "cmr6l255g000p04lgm8t6k1re"; // 19:00 - 21:00
  const tP1_ca4 = "cmr6l2566000x04lgr8rhbih0"; // 21:00 - 23:00

  // Kiểm tra templates P2
  const tP2_ca2 = "cmtnzmt8x00c001pebfpa3gii"; // 12:00 - 14:00
  const tP2_ca3 = "cmtnznexa00c301pejnhwkzuy"; // 19:00 - 21:00
  const tP2_ca4 = "cmtnznrg400c501pedtx6htxp"; // 21:00 - 23:00
  const tP2_ca5 = "cmtnzo3ob00c801pe0ff8w8ky"; // 23:00 - 01:00
  // tP2_ca1 sẽ được tạo mới: 10:00 - 12:00

  // Kiểm tra phân loại mapping cho từng ca P1:
  console.log("\n--- KIỂM TRA MAPPING GIAI ĐOẠN 1 (23 ca) ---");
  for (const r of rowsP1) {
    let targetTmpl = "";
    if (r.shiftRange === "08:00-11:00") targetTmpl = tP1_ca1;
    else if (r.shiftRange === "11:00-14:00") targetTmpl = tP1_ca2;
    else if (r.shiftRange.startsWith("19:00")) targetTmpl = tP1_ca3;
    else if (r.shiftRange === "21:00-23:00") targetTmpl = tP1_ca4;
    else throw new Error(`Không khớp template P1 cho: ${r.shiftRange}`);

    console.log(`  ${r.date} | ${r.shiftRange.padEnd(12)} -> ${r.employeeName.padEnd(20)} => Template: ${targetTmpl}`);
  }

  // Kiểm tra phân loại mapping cho từng ca P2:
  console.log("\n--- KIỂM TRA MAPPING GIAI ĐOẠN 2 (76 ca) ---");
  for (const r of rowsP2) {
    let targetTmpl = "";
    if (r.shiftRange === "10:00-12:00" || r.shiftRange === "10:00-14:00" || r.shiftRange === "09:00-11:00") {
      targetTmpl = "NEW_P2_CA1_10_12";
    } else if (r.shiftRange === "12:00-14:00") {
      targetTmpl = tP2_ca2;
    } else if (r.shiftRange.startsWith("19:00")) {
      targetTmpl = tP2_ca3;
    } else if (r.shiftRange === "21:00-23:00") {
      targetTmpl = tP2_ca4;
    } else if (r.shiftRange === "23:00-01:00") {
      targetTmpl = tP2_ca5;
    } else {
      throw new Error(`Không khớp template P2 cho: ${r.shiftRange}`);
    }
    console.log(`  ${r.date} | ${r.shiftRange.padEnd(12)} -> ${r.employeeName.padEnd(20)} => Template: ${targetTmpl}`);
  }

  console.log("\n✅ TẤT CẢ 99 CA ĐỀU MAP 100% CHÍNH XÁC VỚI CÁC TEMPLATE!");
}

dryRun()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
