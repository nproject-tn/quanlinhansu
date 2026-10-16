"use client";

import React from "react";
import { AlertTriangle, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface TabMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  badgeText?: string | null;
  message?: string | null;
}

export function TabMaintenanceModal({
  isOpen,
  onClose,
  title,
  badgeText = "Đang bảo trì",
  message,
}: TabMaintenanceModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1E1E1E] dark:border dark:border-[#333333] space-y-4">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-[#2A2A2E] dark:hover:text-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {title}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                {badgeText || "Đang bảo trì"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-0.5">
              Thông báo từ Ban Quản Trị Hệ Thống
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 dark:bg-[#252528] dark:text-[#CCCCCC] leading-relaxed border border-slate-100 dark:border-[#333333]">
          {message ||
            "Tính năng này đang trong quá trình nâng cấp hệ thống & hoàn thiện trải nghiệm. Vui lòng quay lại sau ít phút!"}
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto h-9 px-5 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
          >
            Đã hiểu
          </Button>
        </div>
      </div>
    </div>
  );
}
