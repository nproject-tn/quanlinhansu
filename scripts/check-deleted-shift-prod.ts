import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import path from "path";

const prodEnvPath = path.resolve(process.cwd(), ".env.production.manual");
const envConfig = dotenv.config({ path: prodEnvPath });

const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;

if (!url) {
  console.error("❌ Thiếu connection string trong .env.production.manual");
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🔍 [PROD READ-ONLY] Đang kiểm tra nhật ký thao tác và ca làm việc trên Production...");

  // 1. Kiểm tra 30 ActivityLog gần nhất liên quan đến shift_config hoặc schedule
  const recentLogs = await prisma.activityLog.findMany({
    where: {
      OR: [
        { module: "shift_config" },
        { module: "schedule" },
        { action: "DELETE" }
      ]
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  console.log(`\n📋 Tìm thấy ${recentLogs.length} nhật ký thao tác gần nhất (shift_config/schedule/DELETE):`);
  for (const log of recentLogs) {
    console.log(`- [${log.createdAt.toISOString()}] User: ${log.userName} (${log.userEmail}) | Action: ${log.action} | Module: ${log.module} | Target: ${log.targetType} [${log.targetId}] "${log.targetName}"`);
    console.log(`  Mô tả: ${log.description}`);
    if (log.details) {
      console.log(`  Chi tiết: ${JSON.stringify(log.details)}`);
    }
  }

  // 2. Kiểm tra các bảng cấu hình ca (ShiftConfigPeriod)
  const periods = await prisma.shiftConfigPeriod.findMany({
    include: {
      _count: {
        select: { shiftTemplates: true }
      }
    },
    orderBy: { startDate: "desc" }
  });

  console.log(`\n📅 Danh sách bảng cấu hình ca (ShiftConfigPeriod):`);
  for (const p of periods) {
    console.log(`- ID: ${p.id} | Tên: ${p.name} (${p.startDate.toISOString().slice(0, 10)} -> ${p.endDate.toISOString().slice(0, 10)}) | StoreId: ${p.storeId} | Số ca: ${p._count.shiftTemplates}`);
  }

  // 3. Kiểm tra các ShiftTemplate hiện tại (kể cả isActive = false)
  const allTemplates = await prisma.shiftTemplate.findMany({
    select: {
      id: true,
      name: true,
      startTime: true,
      endTime: true,
      durationHours: true,
      isActive: true,
      periodId: true,
      storeId: true,
      _count: {
        select: { shiftAssignments: true }
      }
    },
    orderBy: { startTime: "asc" }
  });

  console.log(`\n⏰ Tổng số ShiftTemplate hiện có trên Prod: ${allTemplates.length}`);
  for (const t of allTemplates) {
    console.log(`- [${t.id}] ${t.name} (${t.startTime}-${t.endTime}, ${t.durationHours}h) | isActive: ${t.isActive} | Period: ${t.periodId} | Store: ${t.storeId} | Phân công: ${t._count.shiftAssignments}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
