import { NextResponse } from "next/server";
import { getSystemTabConfigs } from "@/lib/tab-config";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const configs = await getSystemTabConfigs();
    return NextResponse.json({ success: true, configs });
  } catch (error) {
    console.error("[GET /api/system/tab-configs] Error:", error);
    return NextResponse.json(
      { error: "Lỗi tải cấu hình tab hệ thống" },
      { status: 500 }
    );
  }
}
