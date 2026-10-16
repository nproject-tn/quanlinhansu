import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import dotenv from "dotenv";
import path from "path";

const prodEnvPath = path.resolve(process.cwd(), ".env.production.manual");
const envConfig = dotenv.config({ path: prodEnvPath });
const url = envConfig.parsed?.DIRECT_URL || envConfig.parsed?.DATABASE_URL;

const adapter = new PrismaPg({ connectionString: url });
const prisma = new PrismaClient({ adapter });

async function run() {
  const storeId = "cmr6l24xx000004lgbkkptb72";
  const periods = await prisma.shiftConfigPeriod.findMany({
    where: { storeId },
    include: {
      shiftTemplates: {
        orderBy: { startTime: "asc" }
      }
    },
    orderBy: { startDate: "asc" }
  });

  console.log("=== ALL PERIODS FOR SHOPEE FASHION ===");
  for (const p of periods) {
    console.log(`\nPeriod ID: ${p.id} | Name: "${p.name}" | Range: ${p.startDate.toISOString().slice(0, 10)} -> ${p.endDate.toISOString().slice(0, 10)}`);
    for (const st of p.shiftTemplates) {
      console.log(`  - Tmpl [${st.id}] ${st.name} (${st.startTime}-${st.endTime}, ${st.durationHours}h) isActive=${st.isActive}`);
    }
  }

  const assigns1to7 = await prisma.shiftAssignment.findMany({
    where: {
      shiftTemplate: { storeId },
      date: {
        gte: new Date("2026-09-01T00:00:00.000Z"),
        lte: new Date("2026-09-07T23:59:59.999Z")
      }
    },
    include: { shiftTemplate: true, employee: true },
    orderBy: [{ date: "asc" }, { shiftTemplate: { startTime: "asc" } }]
  });

  console.log("\n=== ASSIGNMENTS SEPT 1 - 7 ===");
  for (const a of assigns1to7) {
    console.log(`${a.date.toISOString().slice(0, 10)} | ${a.shiftTemplate.name} (${a.shiftTemplate.startTime}-${a.shiftTemplate.endTime}) | ${a.employee.name} | AssignID: ${a.id} | TmplID: ${a.shiftTemplateId}`);
  }
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
