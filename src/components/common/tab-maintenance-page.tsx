"use client";

import React from "react";
import { AlertTriangle, ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface TabMaintenancePageProps {
  title: string;
  badgeText?: string | null;
  message?: string | null;
  companyId?: string;
}

export function TabMaintenancePage({
  title,
  badgeText = "Đang bảo trì",
  message,
  companyId,
}: TabMaintenancePageProps) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="relative mb-6">
        <div className="absolute -inset-2 rounded-full bg-amber-500/20 blur-xl animate-pulse" />
        <div className="relative h-20 w-20 rounded-3xl bg-slate-900 flex items-center justify-center text-amber-400 shadow-xl border border-slate-800 dark:bg-[#252528] dark:border-[#383838]">
          <AlertTriangle className="h-10 w-10 animate-bounce" />
        </div>
      </div>

      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold mb-3 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700">
        <ShieldAlert className="h-3.5 w-3.5" />
        <span>{badgeText || "ĐANG BẢO TRÌ"}</span>
      </div>

      <h2 className="text-2xl font-black text-slate-900 tracking-tight max-w-md dark:text-white">
        Tính năng {title} tạm thời chưa sẵn sàng
      </h2>

      <p className="mt-3 text-sm text-slate-500 max-w-md leading-relaxed dark:text-[#9D9D9D]">
        {message ||
          "Đội ngũ kỹ thuật đang tích cực hoàn thiện và nâng cấp để mang lại trải nghiệm tốt nhất. Tính năng này đang được khóa tạm thời đối với người dùng."}
      </p>

      <div className="mt-8 flex items-center gap-3">
        <Button
          variant="outline"
          onClick={() => window.history.back()}
          className="rounded-xl font-semibold border-slate-200 hover:bg-slate-100 dark:border-[#383838] dark:bg-[#252528] dark:text-white"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Quay lại
        </Button>
        <Link href={companyId ? `/app/${companyId}` : "/workspaces"}>
          <Button className="rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 shadow-md dark:bg-white dark:text-black dark:hover:bg-neutral-200">
            Về Trang chủ
          </Button>
        </Link>
      </div>
    </div>
  );
}
