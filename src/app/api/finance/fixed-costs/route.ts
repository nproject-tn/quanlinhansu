import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/api-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN", "SCHEDULER"], {
    module: "revenue",
    action: "VIEW",
  });
  if (error || !companyId) return error;

  try {
    const config = await prisma.fixedCostConfig.findUnique({
      where: { companyId },
    });

    const rentCost = config?.rentCost || 0;
    const payrollCost = config?.payrollCost || 0;
    const utilitiesCost = config?.utilitiesCost || 0;
    const warehouseCost = config?.warehouseCost || 0;
    const otherCost = config?.otherCost || 0;
    const estimatedMonthlySales = config?.estimatedMonthlySales && config.estimatedMonthlySales > 0 ? config.estimatedMonthlySales : 1000;

    const totalMonthlyFixedCost = rentCost + payrollCost + utilitiesCost + warehouseCost + otherCost;
    const unitFixedCost = Math.round(totalMonthlyFixedCost / estimatedMonthlySales);

    return NextResponse.json({
      config: config || {
        companyId,
        rentCost: 0,
        payrollCost: 0,
        utilitiesCost: 0,
        warehouseCost: 0,
        otherCost: 0,
        estimatedMonthlySales: 1000,
        notes: "",
      },
      totalMonthlyFixedCost,
      unitFixedCost,
    });
  } catch (err: any) {
    console.error("GET /api/finance/fixed-costs error:", err);
    return NextResponse.json({ error: "Lỗi lấy cấu hình chi phí cố định: " + err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { error, companyId } = await requireAuth(["OWNER", "ADMIN"], {
    module: "revenue",
    action: "EDIT",
  });
  if (error || !companyId) return error;

  try {
    const body = await request.json();
    const rentCost = Math.max(0, Number(body.rentCost) || 0);
    const payrollCost = Math.max(0, Number(body.payrollCost) || 0);
    const utilitiesCost = Math.max(0, Number(body.utilitiesCost) || 0);
    const warehouseCost = Math.max(0, Number(body.warehouseCost) || 0);
    const otherCost = Math.max(0, Number(body.otherCost) || 0);
    const estimatedMonthlySales = Math.max(1, Number(body.estimatedMonthlySales) || 1000);
    const notes = typeof body.notes === "string" ? body.notes : null;

    const saved = await prisma.fixedCostConfig.upsert({
      where: { companyId },
      create: {
        companyId,
        rentCost,
        payrollCost,
        utilitiesCost,
        warehouseCost,
        otherCost,
        estimatedMonthlySales,
        notes,
      },
      update: {
        rentCost,
        payrollCost,
        utilitiesCost,
        warehouseCost,
        otherCost,
        estimatedMonthlySales,
        notes,
      },
    });

    const totalMonthlyFixedCost = rentCost + payrollCost + utilitiesCost + warehouseCost + otherCost;
    const unitFixedCost = Math.round(totalMonthlyFixedCost / estimatedMonthlySales);

    return NextResponse.json({
      config: saved,
      totalMonthlyFixedCost,
      unitFixedCost,
      message: "Đã lưu cấu hình chi phí cố định thành công",
    });
  } catch (err: any) {
    console.error("POST /api/finance/fixed-costs error:", err);
    return NextResponse.json({ error: "Lỗi lưu cấu hình chi phí cố định: " + err.message }, { status: 500 });
  }
}
