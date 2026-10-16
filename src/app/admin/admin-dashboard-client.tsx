"use client";

import React, { useState } from "react";
import { Sliders, Building2, Users, CreditCard } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminTabConfigManager } from "./admin-tab-config-manager";
import { AdminCompanyList } from "./admin-company-list";
import { AdminUserList } from "./admin-user-list";
import { cn } from "@/lib/utils";
import type { SystemTabConfigData } from "@/lib/tab-utils";

interface AdminDashboardClientProps {
  userCount: number;
  companyCount: number;
  subscriptionCount: number;
  companies: any[];
  users: any[];
  tabConfigs: SystemTabConfigData[];
}

export function AdminDashboardClient({
  userCount,
  companyCount,
  subscriptionCount,
  companies,
  users,
  tabConfigs,
}: AdminDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<"tabs" | "system">("tabs");
  const [viewMode, setViewMode] = useState<"companies" | "users">("companies");
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [selectedUserEmail, setSelectedUserEmail] = useState<string | null>(null);

  const handleSelectCompany = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setViewMode("companies");
  };

  const handleSelectUser = (email: string) => {
    setSelectedUserEmail(email);
    setViewMode("users");
  };

  return (
    <div className="space-y-6">
      {/* Admin Top Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-[#2C2C2E] pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Trung tâm Quản trị Toàn hệ thống
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-0.5">
            Phân hệ độc quyền dành cho Super Admin quản lý tính năng và các doanh nghiệp sử dụng ApexFlow.
          </p>
        </div>

        <div className="inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-[#252528] border border-slate-200/80 dark:border-[#383838] self-start sm:self-auto shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("tabs")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200",
              activeTab === "tabs"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-black"
                : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
            )}
          >
            <Sliders className="h-4 w-4" />
            <span>Quản lý Tab &amp; Trạng thái Tính năng</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("system")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-200",
              activeTab === "system"
                ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-black"
                : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
            )}
          >
            <Building2 className="h-4 w-4" />
            <span>Tổng quan &amp; Quản trị ({companyCount})</span>
          </button>
        </div>
      </div>

      {/* Nội dung Tab 1: Quản lý Tab & Trạng thái Tính năng */}
      {activeTab === "tabs" && (
        <AdminTabConfigManager initialConfigs={tabConfigs} />
      )}

      {/* Nội dung Tab 2: Quản lý Tổng quan, Doanh nghiệp & Người dùng */}
      {activeTab === "system" && (
        <div className="space-y-6">
          {/* 3 Thẻ Metric Tổng quan */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card
              onClick={() => setViewMode("users")}
              className={cn(
                "rounded-2xl border transition-all cursor-pointer select-none",
                viewMode === "users"
                  ? "border-slate-900 ring-2 ring-slate-900/10 shadow-sm dark:border-white dark:ring-white/10"
                  : "border-slate-200/80 hover:border-slate-300 dark:border-[#333333] dark:hover:border-[#444444]",
                "dark:bg-[#1E1E1E]"
              )}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AAAAAA]">
                  Tổng số Người dùng
                </CardTitle>
                <Users className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black text-slate-900 dark:text-white">{userCount}</div>
                <p className="text-[11px] text-slate-400 dark:text-[#888888] mt-1">
                  Nhấn để xem danh sách &amp; doanh nghiệp sở hữu
                </p>
              </CardContent>
            </Card>

            <Card
              onClick={() => setViewMode("companies")}
              className={cn(
                "rounded-2xl border transition-all cursor-pointer select-none",
                viewMode === "companies"
                  ? "border-slate-900 ring-2 ring-slate-900/10 shadow-sm dark:border-white dark:ring-white/10"
                  : "border-slate-200/80 hover:border-slate-300 dark:border-[#333333] dark:hover:border-[#444444]",
                "dark:bg-[#1E1E1E]"
              )}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AAAAAA]">
                  Tổng số Doanh nghiệp
                </CardTitle>
                <Building2 className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black text-slate-900 dark:text-white">{companyCount}</div>
                <p className="text-[11px] text-slate-400 dark:text-[#888888] mt-1">
                  Nhấn để xem danh sách &amp; thành viên trong công ty
                </p>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-slate-200/80 dark:border-[#333333] dark:bg-[#1E1E1E]">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AAAAAA]">
                  Gói Subscriptions
                </CardTitle>
                <CreditCard className="h-4 w-4 text-slate-400" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-black text-slate-900 dark:text-white">{subscriptionCount}</div>
                <p className="text-[11px] text-slate-400 dark:text-[#888888] mt-1">
                  Gói dịch vụ kích hoạt
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Thanh chuyển đổi 2 chế độ xem: Theo Doanh nghiệp vs Theo Người dùng/Email */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {viewMode === "companies"
                  ? "Quản lý theo Doanh nghiệp"
                  : "Quản lý theo Người dùng & Email"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-0.5">
                {viewMode === "companies"
                  ? "Click vào bất kỳ doanh nghiệp nào để xem danh sách người dùng và vai trò phân quyền trong doanh nghiệp đó."
                  : "Click vào bất kỳ người dùng/email nào để xem tất cả các doanh nghiệp mà người đó sở hữu hoặc quản lý."}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#252528] border border-slate-200 dark:border-[#383838] self-start sm:self-auto shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode("companies")}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all duration-150",
                  viewMode === "companies"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                )}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Theo Doanh nghiệp ({companies.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("users")}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all duration-150",
                  viewMode === "users"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-[#323236] dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                )}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Theo Người dùng / Email ({users.length})</span>
              </button>
            </div>
          </div>

          {/* Hiển thị danh sách tương ứng */}
          {viewMode === "companies" ? (
            <AdminCompanyList
              companies={companies}
              selectedCompanyId={selectedCompanyId}
              onSelectUser={handleSelectUser}
            />
          ) : (
            <AdminUserList
              users={users}
              selectedUserEmail={selectedUserEmail}
              onSelectCompany={handleSelectCompany}
            />
          )}
        </div>
      )}
    </div>
  );
}
