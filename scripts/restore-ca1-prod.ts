import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Kết nối đến PRODUCTION ORACLE DB (Port 5432)
const prodEnvPath = path.resolve(process.cwd(), ".env.production.manual");
const prodEnv = dotenv.config({ path: prodEnvPath });
const prodUrl = prodEnv.parsed?.DIRECT_URL || prodEnv.parsed?.DATABASE_URL;

if (!prodUrl || !prodUrl.includes(":5432/")) {
  console.error("❌ LỖI BẢO MẬT: prodUrl không trỏ đúng vào Production Port 5432!");
  process.exit(1);
}

// Kết nối đến DEV DB (Port 5433) để đối chiếu
const devUrl = process.env.DATABASE_URL;
if (!devUrl || !devUrl.includes(":5433/")) {
  console.error("❌ LỖI BẢO MẬT: devUrl không trỏ đúng vào Dev Port 5433!");
  process.exit(1);
}

const prodAdapter = new PrismaPg({ connectionString: prodUrl });
const prodPrisma = new PrismaClient({ adapter: prodAdapter });

const devAdapter = new PrismaPg({ connectionString: devUrl });
const devPrisma = new PrismaClient({ adapter: devAdapter });

async function restore() {
  console.log("=================================================================");
  console.log("🚀 BẮT ĐẦU QUY TRÌNH KHÔI PHỤC CA 1 VÀ LỊCH LÀM VIỆC TRÊN PRODUCTION");
  console.log("   - Production DB: 140.245.105.160:5432/quanlinhansu");
  console.log("   - Store: SHOPEE FASHION (cmr6l24xx000004lgbkkptb72)");
  console.log("=================================================================\n");

  const companyId = "tokyolife-hcm";
  const storeId = "cmr6l24xx000004lgbkkptb72";
  const shiftTemplateId = "cmr6l253s000104lgbcbpyvjz";

  // 1. Xác định Period ID của tháng 9/2026 trên Production
  const prodPeriod = await prodPrisma.shiftConfigPeriod.findFirst({
    where: {
      companyId,
      storeId,
      name: { contains: "tháng 9" },
    },
  });

  if (!prodPeriod) {
    console.error("❌ Không tìm thấy bảng cấu hình ca tháng 9 trên Production!");
    process.exit(1);
  }

  console.log(`✅ Đã tìm thấy Bảng cấu hình ca tháng 9 trên Prod: [${prodPeriod.id}] "${prodPeriod.name}"`);

  // 2. Kiểm tra xem ShiftTemplate đã tồn tại trên Prod chưa
  const existingShift = await prodPrisma.shiftTemplate.findUnique({
    where: { id: shiftTemplateId },
  });

  if (!existingShift) {
    console.log("🔄 Đang khôi phục bản ghi ShiftTemplate: Ca 1 (08:00 - 11:00)...");
    await prodPrisma.shiftTemplate.create({
      data: {
        id: shiftTemplateId,
        companyId,
        storeId,
        periodId: prodPeriod.id,
        name: "Ca 1",
        startTime: "08:00",
        endTime: "11:00",
        durationHours: 3,
        sortOrder: 0,
        isActive: true,
      },
    });
    console.log("   -> ✅ Đã tạo thành công ShiftTemplate Ca 1!");
  } else {
    console.log("ℹ️ ShiftTemplate Ca 1 đã tồn tại, đảm bảo isActive = true và gắn đúng periodId...");
    await prodPrisma.shiftTemplate.update({
      where: { id: shiftTemplateId },
      data: {
        isActive: true,
        periodId: prodPeriod.id,
      },
    });
  }

  // 3. Khôi phục 7 StaffingRules (Định biên thứ 2 -> CN)
  console.log("\n🔄 Đang khôi phục 7 quy tắc định biên (StaffingRules)...");
  const ruleIds = [
    { id: "cmr6l2543000204lg7kftyl2f", dayOfWeek: 0, requiredStaff: 1 },
    { id: "cmr6l2543000304lg1h0v81pg", dayOfWeek: 1, requiredStaff: 1 },
    { id: "cmr6l2543000404lgnjoiyoef", dayOfWeek: 2, requiredStaff: 1 },
    { id: "cmr6l2543000504lgr5ojaont", dayOfWeek: 3, requiredStaff: 1 },
    { id: "cmr6l2543000604lg83tr9a48", dayOfWeek: 4, requiredStaff: 1 },
    { id: "cmr6l2543000704lg4dufocaa", dayOfWeek: 5, requiredStaff: 1 },
    { id: "cmr6l2543000804lgjgm2rcht", dayOfWeek: 6, requiredStaff: 1 },
  ];

  for (const r of ruleIds) {
    await prodPrisma.staffingRule.upsert({
      where: {
        storeId_shiftTemplateId_dayOfWeek: {
          storeId,
          shiftTemplateId,
          dayOfWeek: r.dayOfWeek,
        },
      },
      create: {
        id: r.id,
        companyId,
        storeId,
        shiftTemplateId,
        dayOfWeek: r.dayOfWeek,
        requiredStaff: r.requiredStaff,
      },
      update: {
        requiredStaff: r.requiredStaff,
      },
    });
  }
  console.log("   -> ✅ Đã khôi phục thành công 7 StaffingRules!");

  // 4. Khôi phục StaffingOverride (nếu có)
  console.log("\n🔄 Đang khôi phục StaffingOverride ngày 2026-09-09...");
  await prodPrisma.staffingOverride.upsert({
    where: {
      storeId_shiftTemplateId_date: {
        storeId,
        shiftTemplateId,
        date: new Date("2026-09-09T00:00:00.000Z"),
      },
    },
    create: {
      id: "cmtd709rs004w01o654uh4dhl",
      companyId,
      storeId,
      shiftTemplateId,
      date: new Date("2026-09-09T00:00:00.000Z"),
      requiredStaff: 1,
    },
    update: {
      requiredStaff: 1,
    },
  });
  console.log("   -> ✅ Đã khôi phục StaffingOverride!");

  // 5. Khôi phục ShiftAssignments từ dump + Dev DB + ActivityLog
  console.log("\n🔄 Đang đọc và tổng hợp danh sách ShiftAssignment cần khôi phục...");
  
  // A. Lấy từ Dev DB
  const devAssignments = await devPrisma.shiftAssignment.findMany({
    where: {
      shiftTemplateId,
    },
    select: {
      id: true,
      companyId: true,
      storeId: true,
      shiftTemplateId: true,
      employeeId: true,
      date: true,
      slotIndex: true,
      isManual: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // B. Lấy từ dump extracted_ca1_lines.txt
  const dumpLines = fs.readFileSync("./scratch/extracted_ca1_lines.txt", "utf-8").trim().split("\n");
  const dumpAssignments: any[] = [];
  for (const line of dumpLines) {
    const p = line.split("\t");
    if (p.length === 10 && p[1] === companyId && p[2] === storeId && p[3] === shiftTemplateId) {
      dumpAssignments.push({
        id: p[0],
        companyId: p[1],
        storeId: p[2],
        shiftTemplateId: p[3],
        employeeId: p[4] === "\\N" ? null : p[4],
        date: new Date(p[5] + "T00:00:00.000Z"),
        slotIndex: parseInt(p[6]),
        isManual: p[7] === "t",
        createdAt: new Date(p[8]),
        updatedAt: new Date(p[9]),
      });
    }
  }

  // C. Hợp nhất assignments theo key: `${dateStr}_${slotIndex}`
  const assignmentMap = new Map<string, any>();

  // Nạp từ dump trước (gốc lịch sử tháng 7, 8 và đầu tháng 9)
  for (const a of dumpAssignments) {
    const key = `${a.date.toISOString().slice(0, 10)}_${a.slotIndex}`;
    assignmentMap.set(key, a);
  }

  // Nạp từ Dev DB đè lên (chứa cập nhật xếp ca tháng 9)
  for (const a of devAssignments) {
    const key = `${a.date.toISOString().slice(0, 10)}_${a.slotIndex}`;
    assignmentMap.set(key, a);
  }

  // D. Áp dụng các thay đổi từ ActivityLog trên Prod (đặc biệt là các chỉnh sửa thủ công của quản lý)
  const prodLogs = await prodPrisma.activityLog.findMany({
    where: {
      OR: [
        { description: { contains: "Ca 1 (08:00 - 11:00)" } },
        { targetName: { contains: "Ca 1 (08:00 - 11:00)" } },
      ],
      description: { contains: "SHOPEE FASHION" },
    },
    orderBy: { createdAt: "asc" }, // từ cũ đến mới để cập nhật lần lượt
  });

  console.log(`📌 Áp dụng ${prodLogs.length} sự kiện từ ActivityLog của SHOPEE FASHION...`);

  // Tìm employee map để map name sang ID nếu cần
  const allEmployees = await prodPrisma.employee.findMany({
    where: { companyId },
    select: { id: true, name: true },
  });
  const empByName = new Map<string, string>();
  for (const e of allEmployees) {
    empByName.set(e.name.toLowerCase().trim(), e.id);
  }

  for (const log of prodLogs) {
    // Regex tìm ngày: "ngày YYYY-MM-DD"
    const dateMatch = log.description.match(/ngày (\d{4}-\d{2}-\d{2})/);
    if (!dateMatch) continue;
    const dateStr = dateMatch[1];
    const key = `${dateStr}_0`;

    if (log.description.includes("làm trống") || log.description.includes("xoá nhân viên")) {
      const existing = assignmentMap.get(key);
      if (existing) {
        existing.employeeId = null;
      }
    } else if (log.description.includes("Đã xếp nhân viên")) {
      const nameMatch = log.description.match(/Đã xếp nhân viên (.*?) vào/);
      if (nameMatch) {
        const empName = nameMatch[1].trim().toLowerCase();
        const empId = empByName.get(empName);
        if (empId) {
          const existing = assignmentMap.get(key) || {
            companyId,
            storeId,
            shiftTemplateId,
            date: new Date(dateStr + "T00:00:00.000Z"),
            slotIndex: 0,
            isManual: true,
          };
          existing.employeeId = empId;
          assignmentMap.set(key, existing);
        }
      }
    }
  }

  const finalAssignments = Array.from(assignmentMap.values());
  console.log(`\n📋 Tổng số ca làm việc cần khôi phục: ${finalAssignments.length}`);
  
  const sepCount = finalAssignments.filter(a => a.date.toISOString().slice(0, 7) === "2026-09").length;
  console.log(`   - Trong đó có ${sepCount} ca thuộc Tháng 9/2026`);

  // 6. Thực hiện Insert/Upsert vào Production DB
  console.log("\n🚀 Đang nạp các phân công ca vào Production Database...");
  let successCount = 0;
  for (const a of finalAssignments) {
    try {
      await prodPrisma.shiftAssignment.upsert({
        where: {
          storeId_shiftTemplateId_date_slotIndex: {
            storeId,
            shiftTemplateId,
            date: a.date,
            slotIndex: a.slotIndex,
          },
        },
        create: {
          id: a.id || undefined,
          companyId,
          storeId,
          shiftTemplateId,
          employeeId: a.employeeId,
          date: a.date,
          slotIndex: a.slotIndex,
          isManual: a.isManual ?? false,
        },
        update: {
          employeeId: a.employeeId,
          isManual: a.isManual ?? false,
        },
      });
      successCount++;
    } catch (err: any) {
      console.error(`   ⚠️ Lỗi tại ngày ${a.date.toISOString().slice(0, 10)}:`, err.message);
    }
  }

  console.log(`\n🎉 ĐÃ KHÔI PHỤC THÀNH CÔNG ${successCount}/${finalAssignments.length} CA PHÂN CÔNG TRÊN PRODUCTION!`);

  // 7. Đồng bộ store shifts
  const { syncStoreShifts } = await import("@/lib/api-shift-utils");
  try {
    await syncStoreShifts(storeId);
    console.log("✅ Đã đồng bộ lại ca làm việc cửa hàng!");
  } catch (e: any) {
    console.log("ℹ️ Bỏ qua syncStoreShifts:", e.message);
  }

  // 8. Ghi ActivityLog ghi nhận việc khôi phục
  await prodPrisma.activityLog.create({
    data: {
      companyId,
      userId: "system-restore",
      userName: "Hệ thống Khôi phục Sự cố",
      userEmail: "support@apexflow.id.vn",
      userRole: "ADMIN",
      action: "CREATE",
      module: "shift_config",
      targetType: "ShiftTemplate",
      targetId: shiftTemplateId,
      targetName: "Ca 1",
      description: `Đã khôi phục hoàn chỉnh Ca 1 (08:00 - 11:00) và ${successCount} ca làm việc nhân viên bị xoá nhầm`,
      details: {
        store: "SHOPEE FASHION",
        period: prodPeriod.name,
        restoredAssignments: successCount,
        restoredSeptemberAssignments: sepCount,
      },
    },
  });

  console.log("\n✅ ĐÃ GHI NHẬT KÝ KIỂM TOÁN HỆ THỐNG THÀNH CÔNG!");
}

restore()
  .catch((err) => {
    console.error("❌ LỖI TRONG QUÁ TRÌNH KHÔI PHỤC:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prodPrisma.$disconnect();
    await devPrisma.$disconnect();
  });
