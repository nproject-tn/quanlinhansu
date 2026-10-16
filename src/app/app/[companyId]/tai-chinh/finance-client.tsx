"use client";

import React from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  TrendingUp,
  Receipt,
  Percent,
  Landmark,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RevenueTab } from "./revenue-tab";
import { CostTab } from "./cost-tab";
import { TaxTab } from "./tax-tab";

interface FinanceClientProps {
  companyId: string;
  userRole: string;
  canEdit: boolean;
}

export function FinanceClient({ companyId, canEdit }: FinanceClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentTab = searchParams.get("tab") || "doanh-thu";

  const handleTabChange = (tabKey: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tabKey);
    router.push(`${pathname}?${params.toString()}`);
  };

  const tabs = [
    {
      key: "doanh-thu",
      label: "Doanh thu",
      icon: TrendingUp,
      desc: "Tổng hợp GMV & Tiền về ví",
    },
    {
      key: "chi-phi",
      label: "Chi phí",
      icon: Receipt,
      desc: "Giá vốn, Phí sàn & Khuyến mãi",
    },
    {
      key: "thue",
      label: "Thuế",
      icon: Percent,
      desc: "Kê khai thuế & Cài đặt phí sàn",
    },
  ];

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tài chính doanh nghiệp
            </h1>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Quản trị toàn diện Doanh thu tiền về ví, Cơ cấu Chi phí và Nghĩa vụ Thuế TMĐT theo quy định
            </p>
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="border-b border-slate-200 dark:border-[#333333]">
        <div className="flex space-x-1 sm:space-x-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={cn(
                  "group relative flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-all border-b-2",
                  isActive
                    ? "border-slate-900 text-slate-900 dark:border-white dark:text-white"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4", isActive ? "text-slate-900 dark:text-white" : "text-slate-400 group-hover:text-slate-600")} />
                <span>{tab.label}</span>
                {isActive && (
                  <span className="absolute inset-x-0 bottom-[-2px] h-[2px] bg-slate-900 dark:bg-white rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Contents */}
      <div>
        {currentTab === "doanh-thu" && (
          <RevenueTab companyId={companyId} canEdit={canEdit} />
        )}
        {currentTab === "chi-phi" && (
          <CostTab companyId={companyId} canEdit={canEdit} />
        )}
        {currentTab === "thue" && (
          <TaxTab companyId={companyId} canEdit={canEdit} />
        )}
      </div>
    </div>
  );
}
