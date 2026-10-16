"use client";

import React, { useState, useMemo } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNotifications } from "@/components/notifications/notification-center";
import {
  RefreshCcw,
  Trash2,
  ChevronDown,
  ChevronRight,
  Search,
  Building2,
  Users,
  Store as StoreIcon,
  Crown,
  ShieldCheck,
  CalendarDays,
  User as UserIcon,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface AdminCompanyMember {
  id: string;
  userId: string;
  role: string;
  createdAt: string | Date;
  companyRole?: { id: string; name: string } | null;
  user: {
    id: string;
    name?: string | null;
    email: string;
    image?: string | null;
    isSuperAdmin?: boolean;
    createdAt: string | Date;
  };
}

interface AdminCompanyStore {
  id: string;
  name: string;
  address?: string | null;
  isActive?: boolean;
}

export interface AdminCompanyItem {
  id: string;
  name: string;
  logo?: string | null;
  isActive: boolean;
  createdAt: string | Date;
  _count: {
    members: number;
    stores: number;
    employees: number;
  };
  members: AdminCompanyMember[];
  stores?: AdminCompanyStore[];
}

interface AdminCompanyListProps {
  companies: AdminCompanyItem[];
  selectedCompanyId?: string | null;
  onSelectUser?: (email: string) => void;
}

export function AdminCompanyList({
  companies,
  selectedCompanyId,
  onSelectUser,
}: AdminCompanyListProps) {
  const { notify } = useNotifications();
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (selectedCompanyId) {
      init[selectedCompanyId] = true;
    }
    return init;
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto-expand if selectedCompanyId changes
  React.useEffect(() => {
    if (selectedCompanyId) {
      setExpandedIds((prev) => ({
        ...prev,
        [selectedCompanyId]: true,
      }));
    }
  }, [selectedCompanyId]);

  const toggleExpand = (companyId: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [companyId]: !prev[companyId],
    }));
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleAction = async (companyId: string, action: "RESTORE" | "DELETE") => {
    if (action === "DELETE") {
      if (!confirm("Bạn có chắc chắn muốn xóa VĨNH VIỄN doanh nghiệp này? Mọi dữ liệu sẽ mất hoàn toàn.")) return;
    }

    setLoadingId(companyId);
    try {
      const res = await fetch(`/api/admin/companies/${companyId}`, {
        method: action === "RESTORE" ? "PUT" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      if (!res.ok) throw new Error("Thao tác thất bại");

      notify({
        tone: "success",
        title: "Thành công",
        body: action === "RESTORE" ? "Đã khôi phục doanh nghiệp" : "Đã xóa vĩnh viễn doanh nghiệp",
      });
      router.refresh();
    } catch (error: any) {
      notify({ tone: "error", title: "Lỗi", body: error.message });
    } finally {
      setLoadingId(null);
    }
  };

  const filteredCompanies = useMemo(() => {
    if (!searchTerm.trim()) return companies;
    const term = searchTerm.toLowerCase().trim();
    return companies.filter((c) => {
      const matchName = c.name?.toLowerCase().includes(term);
      const matchId = c.id?.toLowerCase().includes(term);
      const matchMember = c.members?.some(
        (m) =>
          m.user?.email.toLowerCase().includes(term) ||
          m.user?.name?.toLowerCase().includes(term)
      );
      const matchStore = c.stores?.some((s) => s.name.toLowerCase().includes(term));
      return matchName || matchId || matchMember || matchStore;
    });
  }, [companies, searchTerm]);

  return (
    <div className="space-y-4 font-sans">
      {/* Thanh tìm kiếm & đếm */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Tìm kiếm theo tên doanh nghiệp, ID, cửa hàng hoặc email thành viên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 h-10 text-xs rounded-xl bg-white dark:bg-[#1E1E1E] dark:border-[#383838] dark:text-white"
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-[#9D9D9D]">
          Hiển thị <strong>{filteredCompanies.length}</strong> / <strong>{companies.length}</strong> doanh nghiệp
        </div>
      </div>

      {/* Danh sách doanh nghiệp */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs dark:bg-[#1E1E1E] dark:border-[#333333]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200 dark:bg-[#252528] dark:text-[#AAAAAA] dark:border-[#333333]">
              <tr>
                <th className="px-5 py-3.5 w-10"></th>
                <th className="px-5 py-3.5">Tên doanh nghiệp</th>
                <th className="px-5 py-3.5">ID Không gian</th>
                <th className="px-5 py-3.5">Chủ sở hữu (Owner)</th>
                <th className="px-5 py-3.5">Quy mô</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
              {filteredCompanies.map((company) => {
                const isExpanded = !!expandedIds[company.id];
                const isHighlighted = selectedCompanyId === company.id;

                const owners = (company.members || []).filter((m) => m.role === "OWNER");

                return (
                  <React.Fragment key={company.id}>
                    <tr
                      onClick={() => toggleExpand(company.id)}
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

                      {/* Cột Tên doanh nghiệp */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 text-white font-bold text-sm shadow-xs dark:from-[#333338] dark:to-[#252528]">
                            {company.logo ? (
                              <img
                                src={company.logo}
                                alt={company.name}
                                className="h-10 w-10 rounded-xl object-cover"
                              />
                            ) : (
                              company.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-white text-sm truncate block">
                              {company.name}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-[#888888]">
                              Tạo ngày: {format(new Date(company.createdAt), "dd/MM/yyyy")}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Cột ID Không gian */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#252528] px-2 py-0.5 rounded border border-slate-200 dark:border-[#383838]">
                            {company.id}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyToClipboard(company.id, `comp-${company.id}`);
                            }}
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors p-1"
                            title="Copy ID"
                          >
                            {copiedId === `comp-${company.id}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Cột Chủ sở hữu */}
                      <td className="px-5 py-4">
                        {owners.length > 0 ? (
                          <div className="space-y-1">
                            {owners.map((owner) => (
                              <div key={owner.id} className="flex items-center gap-1.5 text-xs">
                                <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                                  {owner.user?.name || owner.user?.email}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-[#888888] italic">
                            Chưa có chủ sở hữu
                          </span>
                        )}
                      </td>

                      {/* Cột Quy mô */}
                      <td className="px-5 py-4 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-slate-700 dark:text-neutral-300 font-medium">
                            <Users className="h-3.5 w-3.5 text-slate-400" />
                            <span>{company._count.members} thành viên</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 dark:text-[#9D9D9D]">
                            <StoreIcon className="h-3.5 w-3.5 text-slate-400" />
                            <span>{company._count.stores} cửa hàng</span>
                          </div>
                        </div>
                      </td>

                      {/* Cột Trạng thái */}
                      <td className="px-5 py-4">
                        {company.isActive ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300/80 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800">
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300/80 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800">
                            Đã giải tán
                          </span>
                        )}
                      </td>

                      {/* Cột Thao tác */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleExpand(company.id)}
                            className="h-8 text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white"
                          >
                            {isExpanded ? "Thu gọn" : `Thành viên (${company._count.members})`}
                          </Button>

                          {!company.isActive && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                                onClick={() => handleAction(company.id, "RESTORE")}
                                disabled={loadingId === company.id}
                              >
                                <RefreshCcw className="h-3.5 w-3.5 mr-1" /> Khôi phục
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                className="h-8 text-xs font-semibold"
                                onClick={() => handleAction(company.id, "DELETE")}
                                disabled={loadingId === company.id}
                              >
                                <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa vĩnh viễn
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Vùng chi tiết mở rộng: Danh sách người dùng & vai trò trong doanh nghiệp này */}
                    {isExpanded && (
                      <tr className="bg-slate-50/90 dark:bg-[#1A1A1C]">
                        <td colSpan={7} className="px-6 py-5 border-y border-slate-200/80 dark:border-[#333333]">
                          <div className="space-y-4">
                            {/* Header chi tiết doanh nghiệp & cửa hàng */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60 dark:border-[#2C2C2E]">
                              <div>
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                  <Users className="h-4 w-4 text-slate-500" />
                                  <span>Danh sách thành viên trong {company.name} ({company.members?.length || 0})</span>
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-0.5">
                                  Xem danh sách các tài khoản người dùng và vai trò được phân quyền trong doanh nghiệp này.
                                </p>
                              </div>

                              {/* Danh sách các cửa hàng */}
                              {company.stores && company.stores.length > 0 && (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-[#AAAAAA]">
                                    Cửa hàng ({company.stores.length}):
                                  </span>
                                  {company.stores.map((store) => (
                                    <span
                                      key={store.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-white text-slate-700 border border-slate-200 dark:bg-[#252528] dark:text-[#CCCCCC] dark:border-[#383838]"
                                    >
                                      <StoreIcon className="h-3 w-3 text-slate-400" />
                                      <span>{store.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Bảng thành viên trong doanh nghiệp */}
                            {(!company.members || company.members.length === 0) ? (
                              <div className="p-4 rounded-xl bg-white dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333333] text-center text-xs text-slate-500 dark:text-[#9D9D9D] italic">
                                Doanh nghiệp này chưa có thành viên nào.
                              </div>
                            ) : (
                              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-2xs dark:bg-[#1E1E1E] dark:border-[#333333]">
                                <table className="w-full text-xs text-left">
                                  <thead className="bg-slate-50/80 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:bg-[#252528] dark:text-[#AAAAAA] dark:border-[#333333]">
                                    <tr>
                                      <th className="px-4 py-2.5">Thành viên</th>
                                      <th className="px-4 py-2.5">Email</th>
                                      <th className="px-4 py-2.5">Vai trò trong doanh nghiệp</th>
                                      <th className="px-4 py-2.5">Ngày tham gia</th>
                                      <th className="px-4 py-2.5 text-right">Thao tác</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                                    {company.members.map((member) => (
                                      <tr
                                        key={member.id}
                                        className="hover:bg-slate-50/50 dark:hover:bg-[#252528]/40 transition-colors"
                                      >
                                        <td className="px-4 py-3">
                                          <div className="flex items-center gap-2.5">
                                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-white font-bold text-xs dark:bg-[#333338]">
                                              {member.user?.image ? (
                                                <img
                                                  src={member.user.image}
                                                  alt={member.user.name || member.user.email}
                                                  className="h-7 w-7 rounded-lg object-cover"
                                                />
                                              ) : (
                                                (member.user?.name || member.user?.email || "U")
                                                  .charAt(0)
                                                  .toUpperCase()
                                              )}
                                            </div>
                                            <span className="font-semibold text-slate-900 dark:text-white">
                                              {member.user?.name || "Chưa đặt tên"}
                                            </span>
                                            {member.user?.isSuperAdmin && (
                                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950 dark:text-purple-300">
                                                <ShieldAlert className="h-2.5 w-2.5" />
                                                Super Admin
                                              </span>
                                            )}
                                          </div>
                                        </td>

                                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                                          {member.user?.email}
                                        </td>

                                        <td className="px-4 py-3">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            {member.role === "OWNER" && (
                                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800 shadow-xs">
                                                <Crown className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                                                Chủ sở hữu (OWNER)
                                              </span>
                                            )}
                                            {member.role === "ADMIN" && (
                                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-800 shadow-xs">
                                                <ShieldCheck className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                                                Quản trị viên (ADMIN)
                                              </span>
                                            )}
                                            {member.role === "SCHEDULER" && (
                                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 shadow-xs">
                                                <CalendarDays className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                                Điều phối ca (SCHEDULER)
                                              </span>
                                            )}
                                            {member.role === "EMPLOYEE" && (
                                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-[#2A2A2D] dark:text-slate-300 dark:border-[#383838]">
                                                <UserIcon className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                                                Nhân viên (EMPLOYEE)
                                              </span>
                                            )}

                                            {member.companyRole?.name && (
                                              <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-[#252528] dark:text-[#CCCCCC] dark:border-[#383838]">
                                                {member.companyRole.name}
                                              </span>
                                            )}
                                          </div>
                                        </td>

                                        <td className="px-4 py-3 text-slate-500 dark:text-[#9D9D9D]">
                                          {format(new Date(member.createdAt), "dd/MM/yyyy")}
                                        </td>

                                        <td className="px-4 py-3 text-right">
                                          {onSelectUser && member.user?.email && (
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() => onSelectUser(member.user.email)}
                                              className="h-7 text-xs font-semibold gap-1 text-slate-600 hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white"
                                            >
                                              <span>Xem người dùng</span>
                                              <ExternalLink className="h-3 w-3" />
                                            </Button>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredCompanies.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500 dark:text-[#888888]">
                    Không tìm thấy doanh nghiệp nào phù hợp với từ khóa tìm kiếm.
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
