"use client";

import React, { useState, useMemo } from "react";
import { format } from "date-fns";
import {
  Users,
  Search,
  ChevronDown,
  ChevronRight,
  Crown,
  ShieldCheck,
  CalendarDays,
  User as UserIcon,
  Building2,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface AdminUserMembership {
  id: string;
  companyId: string;
  role: string;
  createdAt: string | Date;
  companyRole?: { id: string; name: string } | null;
  company: {
    id: string;
    name: string;
    logo?: string | null;
    isActive: boolean;
    createdAt: string | Date;
    _count: {
      members: number;
      stores: number;
    };
  };
}

export interface AdminUserItem {
  id: string;
  name?: string | null;
  email: string;
  image?: string | null;
  isSuperAdmin?: boolean;
  createdAt: string | Date;
  companyMemberships: AdminUserMembership[];
}

interface AdminUserListProps {
  users: AdminUserItem[];
  selectedUserEmail?: string | null;
  onSelectCompany?: (companyId: string) => void;
}

export function AdminUserList({
  users,
  selectedUserEmail,
  onSelectCompany,
}: AdminUserListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedEmails, setExpandedEmails] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (selectedUserEmail) {
      init[selectedUserEmail.toLowerCase()] = true;
    }
    return init;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto-expand if selectedUserEmail changes
  React.useEffect(() => {
    if (selectedUserEmail) {
      setExpandedEmails((prev) => ({
        ...prev,
        [selectedUserEmail.toLowerCase()]: true,
      }));
    }
  }, [selectedUserEmail]);

  const toggleExpand = (email: string) => {
    const key = email.toLowerCase();
    setExpandedEmails((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredUsers = useMemo(() => {
    if (!searchTerm.trim()) return users;
    const term = searchTerm.toLowerCase().trim();
    return users.filter((u) => {
      const matchName = u.name?.toLowerCase().includes(term);
      const matchEmail = u.email.toLowerCase().includes(term);
      const matchCompany = u.companyMemberships.some((m) =>
        m.company?.name.toLowerCase().includes(term) || m.company?.id.toLowerCase().includes(term)
      );
      return matchName || matchEmail || matchCompany;
    });
  }, [users, searchTerm]);

  return (
    <div className="space-y-4 font-sans">
      {/* Thanh tìm kiếm & đếm */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Tìm kiếm theo tên, email hoặc tên doanh nghiệp..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-10 text-xs rounded-xl bg-white dark:bg-[#1E1E1E] dark:border-[#383838] dark:text-white"
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-[#9D9D9D]">
          Hiển thị <strong>{filteredUsers.length}</strong> / <strong>{users.length}</strong> người dùng
        </div>
      </div>

      {/* Danh sách người dùng */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs dark:bg-[#1E1E1E] dark:border-[#333333]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200 dark:bg-[#252528] dark:text-[#AAAAAA] dark:border-[#333333]">
              <tr>
                <th className="px-5 py-3.5 w-10"></th>
                <th className="px-5 py-3.5">Người dùng / Email</th>
                <th className="px-5 py-3.5">Doanh nghiệp sở hữu (OWNER)</th>
                <th className="px-5 py-3.5">Doanh nghiệp tham gia</th>
                <th className="px-5 py-3.5">Ngày tham gia</th>
                <th className="px-5 py-3.5 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
              {filteredUsers.map((user) => {
                const isExpanded = !!expandedEmails[user.email.toLowerCase()];
                const isHighlighted = selectedUserEmail?.toLowerCase() === user.email.toLowerCase();

                const ownedCompanies = user.companyMemberships.filter((m) => m.role === "OWNER");
                const otherCompanies = user.companyMemberships.filter((m) => m.role !== "OWNER");

                return (
                  <React.Fragment key={user.id}>
                    <tr
                      onClick={() => toggleExpand(user.email)}
                      className={cn(
                        "transition-colors cursor-pointer select-none",
                        isExpanded
                          ? "bg-slate-50/80 dark:bg-[#252528]/60"
                          : "hover:bg-slate-50/60 dark:hover:bg-[#252528]/40",
                        isHighlighted && "ring-2 ring-blue-500/50 bg-blue-50/20 dark:bg-blue-950/20"
                      )}
                    >
                      {/* Cột toggle expand */}
                      <td className="px-5 py-4 text-center">
                        <button
                          type="button"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                          aria-label="Mở rộng chi tiết"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-700 dark:text-white" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </button>
                      </td>

                      {/* Cột Tên & Email */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 text-white font-bold text-sm shadow-xs dark:from-[#333338] dark:to-[#252528]">
                            {user.image ? (
                              <img
                                src={user.image}
                                alt={user.name || user.email}
                                className="h-10 w-10 rounded-xl object-cover"
                              />
                            ) : (
                              (user.name || user.email).charAt(0).toUpperCase()
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white text-sm truncate">
                                {user.name || "Chưa đặt tên"}
                              </span>
                              {user.isSuperAdmin && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-800 shadow-xs">
                                  <ShieldAlert className="h-3 w-3 text-purple-600 dark:text-purple-400" />
                                  Super Admin
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-[#9D9D9D] font-mono mt-0.5 truncate">
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Cột Doanh nghiệp sở hữu */}
                      <td className="px-5 py-4">
                        {ownedCompanies.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            {ownedCompanies.map((m) => (
                              <span
                                key={m.company.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200/90 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50"
                              >
                                <Crown className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span className="truncate max-w-[140px]">{m.company.name}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-[#888888] italic">
                            0 doanh nghiệp
                          </span>
                        )}
                      </td>

                      {/* Cột Doanh nghiệp tham gia */}
                      <td className="px-5 py-4">
                        {otherCompanies.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            {otherCompanies.map((m) => (
                              <span
                                key={m.company.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 dark:bg-[#252528] dark:text-[#CCCCCC] dark:border-[#383838]"
                              >
                                {m.role === "ADMIN" && (
                                  <ShieldCheck className="h-3 w-3 text-blue-500 shrink-0" />
                                )}
                                {m.role === "SCHEDULER" && (
                                  <CalendarDays className="h-3 w-3 text-emerald-500 shrink-0" />
                                )}
                                {m.role === "EMPLOYEE" && (
                                  <UserIcon className="h-3 w-3 text-slate-400 shrink-0" />
                                )}
                                <span className="truncate max-w-[130px]">{m.company.name}</span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  ({m.role})
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-[#888888] italic">
                            0 doanh nghiệp
                          </span>
                        )}
                      </td>

                      {/* Cột Ngày tạo tài khoản */}
                      <td className="px-5 py-4 text-xs text-slate-500 dark:text-[#9D9D9D]">
                        {format(new Date(user.createdAt), "dd/MM/yyyy")}
                      </td>

                      {/* Cột Chi tiết */}
                      <td className="px-5 py-4 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpand(user.email);
                          }}
                          className="h-8 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white"
                        >
                          {isExpanded ? "Thu gọn" : `Chi tiết (${user.companyMemberships.length})`}
                        </Button>
                      </td>
                    </tr>

                    {/* Vùng chi tiết mở rộng khi click vào user */}
                    {isExpanded && (
                      <tr className="bg-slate-50/90 dark:bg-[#1A1A1C]">
                        <td colSpan={6} className="px-6 py-5 border-y border-slate-200/80 dark:border-[#333333]">
                          <div className="space-y-4">
                            {/* Header chi tiết người dùng */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-[#2C2C2E]">
                              <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-slate-200/60 dark:bg-[#252528] text-slate-700 dark:text-slate-300">
                                  <Building2 className="h-4 w-4" />
                                </div>
                                <div>
                                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                    Các doanh nghiệp người dùng này tham gia ({user.companyMemberships.length})
                                  </h4>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs text-slate-500 dark:text-[#9D9D9D]">
                                      User ID:
                                    </span>
                                    <span className="font-mono text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-[#252528] px-2 py-0.5 rounded border border-slate-200 dark:border-[#383838]">
                                      {user.id}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(user.id, `user-${user.id}`)}
                                      className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                                      title="Copy ID"
                                    >
                                      {copiedId === `user-${user.id}` ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Danh sách các công ty người này sở hữu hoặc tham gia */}
                            {user.companyMemberships.length === 0 ? (
                              <div className="p-4 rounded-xl bg-white dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333333] text-center text-xs text-slate-500 dark:text-[#9D9D9D] italic">
                                Người dùng này hiện tại chưa tham gia bất kỳ doanh nghiệp nào trên hệ thống.
                              </div>
                            ) : (
                              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {user.companyMemberships.map((membership) => {
                                  const comp = membership.company;
                                  return (
                                    <div
                                      key={membership.id}
                                      className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs dark:bg-[#1E1E1E] dark:border-[#333333] flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-[#444444] transition-all"
                                    >
                                      <div>
                                        <div className="flex items-start justify-between gap-2">
                                          <div className="min-w-0">
                                            <h5 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                                              {comp.name}
                                            </h5>
                                            <div className="text-[11px] font-mono text-slate-400 dark:text-[#888888] truncate mt-0.5">
                                              ID: {comp.id}
                                            </div>
                                          </div>

                                          <span
                                            className={cn(
                                              "px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border",
                                              comp.isActive
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60"
                                                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60"
                                            )}
                                          >
                                            {comp.isActive ? "Hoạt động" : "Đã giải tán"}
                                          </span>
                                        </div>

                                        {/* Vai trò của người dùng trong công ty */}
                                        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[#2C2C2E] flex items-center justify-between">
                                          <span className="text-xs text-slate-500 dark:text-[#9D9D9D]">
                                            Vai trò:
                                          </span>
                                          {membership.role === "OWNER" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800 shadow-xs">
                                              <Crown className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                                              Chủ sở hữu (OWNER)
                                            </span>
                                          )}
                                          {membership.role === "ADMIN" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-800 shadow-xs">
                                              <ShieldCheck className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                                              Quản trị viên (ADMIN)
                                            </span>
                                          )}
                                          {membership.role === "SCHEDULER" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 shadow-xs">
                                              <CalendarDays className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                              Điều phối ca (SCHEDULER)
                                            </span>
                                          )}
                                          {membership.role === "EMPLOYEE" && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-[#2A2A2D] dark:text-slate-300 dark:border-[#383838]">
                                              <UserIcon className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                                              Nhân viên (EMPLOYEE)
                                            </span>
                                          )}
                                        </div>

                                        {membership.companyRole?.name && (
                                          <div className="mt-1 flex items-center justify-between text-xs">
                                            <span className="text-slate-500 dark:text-[#9D9D9D]">
                                              Chức vụ:
                                            </span>
                                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                                              {membership.companyRole.name}
                                            </span>
                                          </div>
                                        )}

                                        <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-[#9D9D9D]">
                                          <span>Quy mô:</span>
                                          <span>
                                            {comp._count.members} thành viên · {comp._count.stores} cửa hàng
                                          </span>
                                        </div>
                                      </div>

                                      {/* Nút xem nhanh doanh nghiệp này */}
                                      {onSelectCompany && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onSelectCompany(comp.id);
                                          }}
                                          className="w-full mt-2 h-7.5 text-xs font-semibold gap-1.5 border-slate-200 hover:bg-slate-100 dark:border-[#383838] dark:hover:bg-[#252528]"
                                        >
                                          <span>Xem chi tiết doanh nghiệp này</span>
                                          <ExternalLink className="h-3 w-3" />
                                        </Button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500 dark:text-[#888888]">
                    Không tìm thấy người dùng nào phù hợp với từ khóa tìm kiếm.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
