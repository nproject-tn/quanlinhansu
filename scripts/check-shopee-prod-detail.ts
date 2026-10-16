import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import path from "path";

const prodEnvPath = path.resolve(process.cwd(), ".env.production.manual");
const envConfig = dotenv.config({ path: prodEnvPath });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;

const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function checkShopeeFashion() {
  const storeId = "cmr6l24xx000004lgbkkptb72";
  const companyId = "tokyolife-hcm";

  console.log("=== BẢNG CẤU HÌNH CA (ShiftConfigPeriod) CỦA SHOPEE FASHION ===");
  const periods = await prisma.shiftConfigPeriod.findMany({
    where: { storeId },
    include: {
      shiftTemplates: {
        orderBy: { startTime: "asc" }
      }
    },
    orderBy: { startDate: "asc" }
  });

  for (const p of periods) {
    console.log(`\nPeriod: [${p.id}] "${p.name}" (${p.startDate.toISOString().slice(0, 10)} -> ${p.endDate.toISOString().slice(0, 10)})`);
    for (const st of p.shiftTemplates) {
      console.log(`  - Template: [${st.id}] ${st.name} (${st.startTime} - ${st.endTime}, ${st.durationHours}h) isActive=${st.isActive}`);
    }
  }

  console.log("\n=== TẤT CẢ SHIFT ASSIGNMENT TRONG THÁNG 9/2026 TRÊN PROD CỦA SHOPEE FASHION ===");
  const assignments = await prisma.shiftAssignment.findMany({
    where: {
      shiftTemplate: {
        storeId
      },
      date: {
        gte: new Date("2026-09-01T00:00:00.000Z"),
        lte: new Date("2026-09-30T23:59:59.999Z")
      }
    },
    include: {
      shiftTemplate: true,
      employee: true
    },
    orderBy: [
      { date: "asc" },
      { shiftTemplate: { startTime: "asc" } }
    ]
  });

  console.log(`Tổng cộng ${assignments.length} assignments trong tháng 9/2026.`);

  // Group by date
  const byDate: Record<string, any[]> = {};
  for (const a of assignments) {
    const d = a.date.toISOString().slice(0, 10);
    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(a);
  }

  for (const [d, list] of Object.entries(byDate)) {
    console.log(`Ngày ${d} (${list.length} ca):`);
    for (const a of list) {
      console.log(`   - ${a.shiftTemplate.name} (${a.shiftTemplate.startTime}-${a.shiftTemplate.endTime}) -> ${a.employee.name} (Tmpl ID: ${a.shiftTemplateId}, Assign ID: ${a.id})`);
    }
  }
}

checkShopeeFashion()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
