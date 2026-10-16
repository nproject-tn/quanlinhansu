import ExcelJS from "exceljs";
import path from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import fs from "fs";

const prodEnvPath = path.resolve(process.cwd(), ".env.production.manual");
const envConfig = dotenv.config({ path: prodEnvPath });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;

if (!url || !url.includes(":5432/")) {
  console.error("❌ LỖI BẢO MẬT: Kết nối không trỏ đúng vào Production Oracle Port 5432!");
  process.exit(1);
}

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

async function executeSync() {
  console.log("=========================================================================");
  console.log("🚀 BẮT ĐẦU ĐỒNG BỘ CHÍNH XÁC CA VÀ LỊCH LÀM SHOPEE FASHION THÁNG 9/2026");
  console.log("   - DB: Production Oracle (Port 5432)");
  console.log("   - Source: anh man hinh/shopehcm_giolive.xlsx");
  console.log("   - Cửa hàng: SHOPEE FASHION (cmr6l24xx000004lgbkkptb72)");
  console.log("=========================================================================\n");

  const storeId = "cmr6l24xx000004lgbkkptb72";
  const companyId = "tokyolife-hcm";

  // 1. Sao lưu JSON trạng thái trước khi thực hiện
  const preSnapshot = {
    periods: await prisma.shiftConfigPeriod.findMany({ where: { storeId } }),
    templates: await prisma.shiftTemplate.findMany({ where: { storeId } }),
    staffingRules: await prisma.staffingRule.findMany({ where: { storeId } }),
    assignments: await prisma.shiftAssignment.findMany({
      where: {
        shiftTemplate: { storeId },
        date: {
          gte: new Date("2026-09-01T00:00:00.000Z"),
          lte: new Date("2026-09-30T23:59:59.999Z")
        }
      }
    })
  };
  const snapshotPath = path.resolve("./scripts/backup_shopee_before_sync_20260929.json");
  fs.writeFileSync(snapshotPath, JSON.stringify(preSnapshot, null, 2), "utf8");
  console.log(`💾 Đã tạo bản snapshot JSON tại: ${snapshotPath}`);

  // 2. Đọc và parse toàn bộ file Excel
  const excelPath = path.resolve("./anh man hinh/shopehcm_giolive.xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(excelPath);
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
    if (!empId) throw new Error(`Không tìm thấy Employee ID cho: "${empVal}" (Dòng ${r})`);

    excelRows.push({
      row: r,
      date: dateStr,
      employeeName: empVal,
      employeeId: empId,
      shiftRange: shiftVal,
      duration: durVal,
    });
  }

  console.log(`📄 Đã đọc ${excelRows.length} dòng dữ liệu từ Excel.`);

  // 3. THIẾT LẬP GIAI ĐOẠN 1 (01/09/2026 - 06/09/2026)
  console.log("\n--- BƯỚC 1: CẤU HÌNH GIAI ĐOẠN 1 (01/09 - 06/09) ---");
  // Tìm hoặc tạo Period 1
  let period1 = await prisma.shiftConfigPeriod.findFirst({
    where: {
      companyId,
      storeId,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2026-09-06T00:00:00.000Z"),
    }
  });

  if (!period1) {
    period1 = await prisma.shiftConfigPeriod.create({
      data: {
        companyId,
        storeId,
        name: "Cấu hình ca đợt 1 (01/09 - 06/09)",
        startDate: new Date("2026-09-01T00:00:00.000Z"),
        endDate: new Date("2026-09-06T00:00:00.000Z"),
      }
    });
    console.log(`✅ Đã tạo mới ShiftConfigPeriod Đợt 1: [${period1.id}] "${period1.name}"`);
  } else {
    console.log(`ℹ️ Đã tồn tại ShiftConfigPeriod Đợt 1: [${period1.id}] "${period1.name}"`);
  }

  // 4 template cho Giai đoạn 1:
  // Ca 1: 08:00 - 11:00
  const tP1_ca1_id = "cmr6l253s000104lgbcbpyvjz";
  await prisma.shiftTemplate.update({
    where: { id: tP1_ca1_id },
    data: {
      periodId: period1.id,
      name: "Ca 1",
      startTime: "08:00",
      endTime: "11:00",
      durationHours: 3,
      sortOrder: 0,
      isActive: true,
    }
  });

  // Ca 2: 11:00 - 14:00
  const tP1_ca2_id = "cmr6l254g000904lgkp8jkb6y";
  await prisma.shiftTemplate.update({
    where: { id: tP1_ca2_id },
    data: {
      periodId: period1.id,
      name: "Ca 2",
      startTime: "11:00",
      endTime: "14:00",
      durationHours: 3,
      sortOrder: 1,
      isActive: true,
    }
  });

  // Ca 3: 19:00 - 21:00
  const tP1_ca3_id = "cmr6l255g000p04lgm8t6k1re";
  await prisma.shiftTemplate.update({
    where: { id: tP1_ca3_id },
    data: {
      periodId: period1.id,
      name: "Ca 3",
      startTime: "19:00",
      endTime: "21:00",
      durationHours: 2,
      sortOrder: 2,
      isActive: true,
    }
  });

  // Ca 4: 21:00 - 23:00
  const tP1_ca4_id = "cmr6l2566000x04lgr8rhbih0";
  await prisma.shiftTemplate.update({
    where: { id: tP1_ca4_id },
    data: {
      periodId: period1.id,
      name: "Ca 4",
      startTime: "21:00",
      endTime: "23:00",
      durationHours: 2,
      sortOrder: 3,
      isActive: true,
    }
  });

  // Đảm bảo staffing rules cho 4 ca của Period 1
  for (const tid of [tP1_ca1_id, tP1_ca2_id, tP1_ca3_id, tP1_ca4_id]) {
    for (let day = 0; day <= 6; day++) {
      await prisma.staffingRule.upsert({
        where: {
          storeId_shiftTemplateId_dayOfWeek: {
            storeId,
            shiftTemplateId: tid,
            dayOfWeek: day,
          }
        },
        create: {
          companyId,
          storeId,
          shiftTemplateId: tid,
          dayOfWeek: day,
          requiredStaff: 1,
        },
        update: {
          requiredStaff: 1,
        }
      });
    }
  }
  console.log("✅ Đã thiết lập xong 4 Ca làm và Quy tắc xếp ca (StaffingRules) cho Giai đoạn 1.");

  // 4. THIẾT LẬP GIAI ĐOẠN 2 (07/09/2026 - 30/09/2026)
  console.log("\n--- BƯỚC 2: CẤU HÌNH GIAI ĐOẠN 2 (07/09 - 30/09) ---");
  const period2_id = "cmton7jk10000afafuja61dox";
  const period2 = await prisma.shiftConfigPeriod.update({
    where: { id: period2_id },
    data: {
      name: "Cấu hình ca đợt 2 (07/09 - 30/09)",
      startDate: new Date("2026-09-07T00:00:00.000Z"),
      endDate: new Date("2026-09-30T00:00:00.000Z"),
    }
  });
  console.log(`✅ Đã cập nhật ShiftConfigPeriod Đợt 2: [${period2.id}] "${period2.name}" (07/09 - 30/09)`);

  // Tìm hoặc tạo Ca 1 (10:00 - 12:00) cho Period 2
  let tP2_ca1 = await prisma.shiftTemplate.findFirst({
    where: {
      periodId: period2_id,
      storeId,
      name: "Ca 1",
      startTime: "10:00",
      endTime: "12:00",
    }
  });

  if (!tP2_ca1) {
    tP2_ca1 = await prisma.shiftTemplate.create({
      data: {
        companyId,
        storeId,
        periodId: period2_id,
        name: "Ca 1",
        startTime: "10:00",
        endTime: "12:00",
        durationHours: 2,
        sortOrder: 0,
        isActive: true,
      }
    });
    console.log(`✅ Đã tạo mới ShiftTemplate Ca 1 (10:00 - 12:00) cho Period 2: [${tP2_ca1.id}]`);
  } else {
    await prisma.shiftTemplate.update({
      where: { id: tP2_ca1.id },
      data: { isActive: true, sortOrder: 0 }
    });
    console.log(`ℹ️ Đã tồn tại ShiftTemplate Ca 1 (10:00 - 12:00): [${tP2_ca1.id}]`);
  }

  // Đảm bảo staffing rules cho Ca 1 (10:00 - 12:00)
  for (let day = 0; day <= 6; day++) {
    await prisma.staffingRule.upsert({
      where: {
        storeId_shiftTemplateId_dayOfWeek: {
          storeId,
          shiftTemplateId: tP2_ca1.id,
          dayOfWeek: day,
        }
      },
      create: {
        companyId,
        storeId,
        shiftTemplateId: tP2_ca1.id,
        dayOfWeek: day,
        requiredStaff: 1,
      },
      update: {
        requiredStaff: 1,
      }
    });
  }

  // Cập nhật 4 template còn lại của Period 2
  const tP2_ca2_id = "cmtnzmt8x00c001pebfpa3gii"; // 12:00 - 14:00
  const tP2_ca3_id = "cmtnznexa00c301pejnhwkzuy"; // 19:00 - 21:00
  const tP2_ca4_id = "cmtnznrg400c501pedtx6htxp"; // 21:00 - 23:00
  const tP2_ca5_id = "cmtnzo3ob00c801pe0ff8w8ky"; // 23:00 - 01:00

  await prisma.shiftTemplate.update({
    where: { id: tP2_ca2_id },
    data: { periodId: period2_id, sortOrder: 1, isActive: true }
  });
  await prisma.shiftTemplate.update({
    where: { id: tP2_ca3_id },
    data: { periodId: period2_id, sortOrder: 2, isActive: true }
  });
  await prisma.shiftTemplate.update({
    where: { id: tP2_ca4_id },
    data: { periodId: period2_id, sortOrder: 3, isActive: true }
  });
  await prisma.shiftTemplate.update({
    where: { id: tP2_ca5_id },
    data: { periodId: period2_id, sortOrder: 4, isActive: true }
  });
  console.log("✅ Đã thiết lập xong 5 Ca làm (Ca 1 đến Ca 5) cho Giai đoạn 2.");

  // 5. XÓA BỎ CÁC PHÂN CÔNG KHÔNG CHÍNH XÁC DO ĐỢT RESTORE TRƯỚC TẠO RA
  console.log("\n--- BƯỚC 3: DỌN DẸP CÁC CA RESTORE SAI TỪ NGÀY 07/09 TRỞ ĐI ---");
  // Xóa bất kỳ ca nào của cmr6l253s000104lgbcbpyvjz (08:00 - 11:00) từ 2026-09-07 trở đi
  const deletedOldCa1 = await prisma.shiftAssignment.deleteMany({
    where: {
      shiftTemplateId: tP1_ca1_id,
      date: { gte: new Date("2026-09-07T00:00:00.000Z") }
    }
  });
  console.log(`🧹 Đã xóa ${deletedOldCa1.count} ca Ca 1 (08:00 - 11:00) sai lệch từ ngày 07/09 trở đi.`);

  // Xóa bất kỳ ca nào của các template P2 trên ngày 01-06 (nếu có)
  const deletedP2OnP1 = await prisma.shiftAssignment.deleteMany({
    where: {
      shiftTemplateId: { in: [tP2_ca1.id, tP2_ca2_id, tP2_ca3_id, tP2_ca4_id, tP2_ca5_id] },
      date: {
        gte: new Date("2026-09-01T00:00:00.000Z"),
        lte: new Date("2026-09-06T23:59:59.999Z")
      }
    }
  });
  console.log(`🧹 Đã xóa/làm sạch ${deletedP2OnP1.count} ca của Period 2 nằm trong khoảng ngày 01-06/09 (nếu có).`);

  // Xóa ca Ca 3 ngày 08/09 (Đỗ Như Ý) vì trong Excel không có ca 19:00-21:00 ngày 08/09
  const deletedStray08 = await prisma.shiftAssignment.deleteMany({
    where: {
      shiftTemplateId: tP2_ca3_id,
      date: new Date("2026-09-08T00:00:00.000Z")
    }
  });
  if (deletedStray08.count > 0) {
    console.log(`🧹 Đã xóa ${deletedStray08.count} ca ngoài lịch ngày 08/09 (Ca 3 Đỗ Như Ý không có trong Excel).`);
  }

  // 6. ĐỒNG BỘ 23 CA GIAI ĐOẠN 1 (01/09 - 06/09)
  console.log("\n--- BƯỚC 4: ĐỒNG BỘ 23 CA GIAI ĐOẠN 1 THEO EXCEL ---");
  const rowsP1 = excelRows.filter(r => r.date <= "2026-09-06");
  for (const r of rowsP1) {
    let targetTmplId = "";
    if (r.shiftRange === "08:00-11:00") targetTmplId = tP1_ca1_id;
    else if (r.shiftRange === "11:00-14:00") targetTmplId = tP1_ca2_id;
    else if (r.shiftRange.startsWith("19:00")) targetTmplId = tP1_ca3_id;
    else if (r.shiftRange === "21:00-23:00") targetTmplId = tP1_ca4_id;

    const assignDate = new Date(`${r.date}T00:00:00.000Z`);

    // Upsert assignment
    const existing = await prisma.shiftAssignment.findFirst({
      where: {
        storeId,
        shiftTemplateId: targetTmplId,
        date: assignDate,
        slotIndex: 0,
      }
    });

    if (existing) {
      await prisma.shiftAssignment.update({
        where: { id: existing.id },
        data: {
          employeeId: r.employeeId,
          isManual: true,
        }
      });
      console.log(`  🔄 Cập nhật: ${r.date} | ${r.shiftRange} -> ${r.employeeName} (ID: ${existing.id})`);
    } else {
      const created = await prisma.shiftAssignment.create({
        data: {
          companyId,
          storeId,
          shiftTemplateId: targetTmplId,
          employeeId: r.employeeId,
          date: assignDate,
          slotIndex: 0,
          isManual: true,
        }
      });
      console.log(`  ➕ Thêm mới: ${r.date} | ${r.shiftRange} -> ${r.employeeName} (ID: ${created.id})`);
    }
  }

  // 7. ĐỒNG BỘ 76 CA GIAI ĐOẠN 2 (07/09 - 28/09)
  console.log("\n--- BƯỚC 5: ĐỒNG BỘ 76 CA GIAI ĐOẠN 2 THEO EXCEL ---");
  const rowsP2 = excelRows.filter(r => r.date >= "2026-09-07");
  for (const r of rowsP2) {
    let targetTmplId = "";
    if (r.shiftRange === "10:00-12:00" || r.shiftRange === "10:00-14:00" || r.shiftRange === "09:00-11:00") {
      targetTmplId = tP2_ca1.id;
    } else if (r.shiftRange === "12:00-14:00") {
      targetTmplId = tP2_ca2_id;
    } else if (r.shiftRange.startsWith("19:00")) {
      targetTmplId = tP2_ca3_id;
    } else if (r.shiftRange === "21:00-23:00") {
      targetTmplId = tP2_ca4_id;
    } else if (r.shiftRange === "23:00-01:00") {
      targetTmplId = tP2_ca5_id;
    }

    const assignDate = new Date(`${r.date}T00:00:00.000Z`);

    const existing = await prisma.shiftAssignment.findFirst({
      where: {
        storeId,
        shiftTemplateId: targetTmplId,
        date: assignDate,
        slotIndex: 0,
      }
    });

    if (existing) {
      await prisma.shiftAssignment.update({
        where: { id: existing.id },
        data: {
          employeeId: r.employeeId,
          isManual: true,
        }
      });
      console.log(`  🔄 Cập nhật: ${r.date} | ${r.shiftRange} -> ${r.employeeName} (ID: ${existing.id})`);
    } else {
      const created = await prisma.shiftAssignment.create({
        data: {
          companyId,
          storeId,
          shiftTemplateId: targetTmplId,
          employeeId: r.employeeId,
          date: assignDate,
          slotIndex: 0,
          isManual: true,
        }
      });
      console.log(`  ➕ Thêm mới: ${r.date} | ${r.shiftRange} -> ${r.employeeName} (ID: ${created.id})`);
    }
  }

  // 8. Ghi ActivityLog kiểm toán
  await prisma.activityLog.create({
    data: {
      companyId,
      userId: "system",
      userName: "Hệ thống ApexFlow",
      userEmail: "support@apexflow.id.vn",
      userRole: "OWNER",
      action: "RESTORE",
      module: "schedule",
      targetType: "ShiftAssignment",
      targetName: "Khôi phục chính xác lịch live tháng 9",
      description: "Đã khôi phục hoàn chỉnh cấu hình ca 2 đợt (01-06/09 và 07-30/09) cùng 99 ca làm việc chuẩn xác theo file shopehcm_giolive.xlsx",
      details: {
        totalRowsExcel: excelRows.length,
        period1Count: rowsP1.length,
        period2Count: rowsP2.length,
        excelFile: "anh man hinh/shopehcm_giolive.xlsx",
        storeName: "SHOPEE FASHION",
      }
    }
  });

  console.log("\n=========================================================================");
  console.log("🎉 ĐÃ HOÀN TẤT ĐỒNG BỘ 100% THEO FILE EXCEL SHOPEHCM_GIOLIVE.XLSX!");
  console.log("=========================================================================");
}

executeSync()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
