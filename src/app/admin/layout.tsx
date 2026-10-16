import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { isSuperAdmin } from "@/lib/super-admin";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ShieldCheck, ArrowLeft, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  // Chặn tuyệt đối nếu chưa đăng nhập
  if (!session?.user) {
    redirect("/dang-nhap");
  }

  // Chặn tuyệt đối nếu không phải Super Admin (tránh trường hợp người dùng chỉ đổi / trên URL)
  if (!isSuperAdmin(session.user)) {
    redirect("/workspaces");
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#141416] flex flex-col text-slate-900 dark:text-[#E0E0E0] transition-colors">
      <header className="bg-white/85 dark:bg-[#18181C]/85 backdrop-blur-md border-b border-slate-200/80 dark:border-neutral-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="flex items-center gap-2.5">
              <img
                src="/logo-shape.svg"
                alt="Apexflow"
                className="h-7 w-auto object-contain grayscale dark:invert"
              />
              <div className="flex items-center gap-2">
                <span className="font-black text-lg tracking-tight text-slate-900 dark:text-white">
                  ApexFlow
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-900 text-white dark:bg-white dark:text-black shadow-xs">
                  <ShieldCheck className="h-3 w-3 text-emerald-400 dark:text-emerald-600" />
                  Super Admin
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/workspaces">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 h-8 text-xs font-semibold rounded-xl border-slate-200 hover:bg-slate-100 dark:border-[#383838] dark:bg-[#252528] dark:text-[#E0E0E0] dark:hover:bg-[#323236]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Về Workspaces</span>
              </Button>
            </Link>

            <ThemeToggle />

            <div className="text-xs font-medium text-slate-600 dark:text-neutral-300 hidden md:block px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#252528]">
              {session.user.name} ({session.user.email})
            </div>

            <SignOutButton className="text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors" />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8">
        {children}
      </main>

      <footer className="border-t border-slate-200/80 dark:border-[#2C2C2E] py-4 text-center text-xs text-slate-400 dark:text-[#888888]">
        ApexFlow Super Admin Control Center &bull; Bản quyền &copy; 2026 ApexFlow Inc.
      </footer>
    </div>
  );
}
