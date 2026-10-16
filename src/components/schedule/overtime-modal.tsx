import { useState } from "react";
import { X, Plus, Minus, Clock, Calendar, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type OvertimeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (employeeId: string, hours: number) => Promise<void>;
  employees: { id: string; name: string }[];
  existingEmployeeIds: Set<string>;
  loading?: boolean;
  initialEmployeeId?: string;
  initialHours?: number;
  mode: "add" | "edit";
  shiftName?: string;
  shiftTime?: string;
  shiftDuration?: number;
  assignedEmployeeIds?: string[];
  date?: string;
};

export function OvertimeModal({
  isOpen,
  onClose,
  onSubmit,
  employees,
  existingEmployeeIds,
  loading,
  initialEmployeeId,
  initialHours,
  mode,
  shiftName,
  shiftTime,
  shiftDuration,
  assignedEmployeeIds = [],
  date,
}: OvertimeModalProps) {
  // Xác định chế độ: Tăng ca (ADD) hay Trừ giờ (SUBTRACT)
  const [adjustmentType, setAdjustmentType] = useState<"ADD" | "SUBTRACT">(() => {
    if (initialHours !== undefined) {
      return initialHours < 0 ? "SUBTRACT" : "ADD";
    }
    return "ADD";
  });

  // Tự động chọn nhân viên nếu trong ca chỉ có 1 người được xếp
  const [employeeId, setEmployeeId] = useState<string>(() => {
    if (initialEmployeeId) return initialEmployeeId;
    if (mode === "add" && assignedEmployeeIds.length === 1) {
      const singleId = assignedEmployeeIds[0];
      if (!existingEmployeeIds.has(singleId)) {
        return singleId;
      }
    }
    return "";
  });

  // Số giờ (lưu dưới dạng chuỗi dương trong input)
  const [hours, setHours] = useState<string>(() => {
    if (initialHours !== undefined) {
      return Math.abs(initialHours).toString();
    }
    return "";
  });

  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !loading) {
      onClose();
    }
  };

  const handleHoursChange = (raw: string) => {
    // Nếu người dùng nhập trực tiếp dấu âm (ví dụ: -1 hoặc -0.5)
    if (raw.startsWith("-")) {
      setAdjustmentType("SUBTRACT");
      setHours(raw.replace(/^-+/, ""));
      return;
    }
    // Nếu người dùng nhập trực tiếp dấu dương (ví dụ: +1)
    if (raw.startsWith("+")) {
      setAdjustmentType("ADD");
      setHours(raw.replace(/^\++/, ""));
      return;
    }
    setHours(raw);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId || !hours || isNaN(Number(hours))) return;
    const num = Math.abs(Number(hours));
    if (num <= 0) return;

    const finalHours = adjustmentType === "SUBTRACT" ? -num : num;
    await onSubmit(employeeId, finalHours);
  };

  // Lọc danh sách nhân viên khả dụng (nếu add thì loại các nhân viên đã có bản ghi trong ca này)
  const availableEmployees = mode === "add"
    ? employees.filter((emp) => !existingEmployeeIds.has(emp.id))
    : employees;

  // Chia nhân viên thành 2 nhóm: Nhân viên trong ca này & Nhân viên khác
  const assignedSet = new Set(assignedEmployeeIds);
  const inShiftEmployees = availableEmployees.filter((emp) => assignedSet.has(emp.id));
  const otherEmployees = availableEmployees.filter((emp) => !assignedSet.has(emp.id));

  const parsedHours = Number(hours) || 0;
  const signedHours = adjustmentType === "SUBTRACT" ? -parsedHours : parsedHours;
  const effectiveHours = shiftDuration !== undefined ? Math.round((shiftDuration + signedHours) * 10) / 10 : undefined;

  // Định dạng ngày hiển thị (DD/MM/YYYY)
  const formattedDate = date
    ? date.includes("-")
      ? date.split("-").reverse().join("/")
      : date
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
      onClick={handleBackdropClick}
    >
      <Card className="w-full max-w-md max-h-[92vh] flex flex-col shadow-2xl border-slate-200 dark:border-[#333333] dark:bg-[#1E1E1E] animate-in zoom-in-95 duration-150 overflow-hidden">
        {/* Header */}
        <CardHeader className="flex flex-row items-start justify-between pb-3 pt-5 px-6 shrink-0 border-b border-slate-100 dark:border-[#2C2C2E]">
          <div>
            <CardTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-700 dark:text-neutral-300" />
              {mode === "edit"
                ? "Sửa điều chỉnh giờ làm"
                : adjustmentType === "ADD"
                ? "Thêm giờ làm thêm (Tăng ca)"
                : "Giảm trừ giờ làm (Đi trễ / Về sớm)"}
            </CardTitle>
            <p className="text-xs text-slate-500 dark:text-[#9D9D9D] mt-1 leading-relaxed">
              Cộng thêm giờ tăng ca hoặc trừ bớt giờ làm thực tế của nhân viên trong ca.
            </p>

            {/* Shift Context Tags */}
            {(shiftName || formattedDate) && (
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                {shiftName && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-[#2C2C2E] dark:text-[#CCCCCC] border border-slate-200/80 dark:border-[#383838]">
                    <span>{shiftName}</span>
                    {shiftTime && <span className="opacity-75">({shiftTime})</span>}
                    {shiftDuration !== undefined && (
                      <span className="text-blue-600 dark:text-blue-400 font-bold">• {shiftDuration}h</span>
                    )}
                  </span>
                )}
                {formattedDate && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#9D9D9D]">
                    <Calendar className="h-3 w-3" />
                    <span>{formattedDate}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#2C2C2E] dark:hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Đóng</span>
          </button>
        </CardHeader>

        {/* Content & Form */}
        <CardContent className="px-6 py-4 flex-1 overflow-y-auto space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Bộ chọn loại điều chỉnh: Tăng ca (+) vs Trừ giờ (-) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                Hình thức điều chỉnh
              </label>
              <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-[#121214] rounded-xl gap-1 border border-slate-200/60 dark:border-[#2C2C2E]">
                <button
                  type="button"
                  onClick={() => setAdjustmentType("ADD")}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold select-none cursor-pointer",
                    adjustmentType === "ADD"
                      ? "bg-white text-emerald-700 shadow-xs dark:bg-[#252528] dark:text-emerald-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full shrink-0",
                      adjustmentType === "ADD"
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-200 dark:bg-[#2D2D30] text-slate-500 dark:text-[#8E8E93]"
                    )}
                  >
                    <Plus className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                  <span>Tăng ca (+)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdjustmentType("SUBTRACT")}
                  className={cn(
                    "flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold select-none cursor-pointer",
                    adjustmentType === "SUBTRACT"
                      ? "bg-white text-rose-700 shadow-xs dark:bg-[#252528] dark:text-rose-400"
                      : "text-slate-600 hover:text-slate-900 dark:text-[#9D9D9D] dark:hover:text-white"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full shrink-0",
                      adjustmentType === "SUBTRACT"
                        ? "bg-rose-500 text-white"
                        : "bg-slate-200 dark:bg-[#2D2D30] text-slate-500 dark:text-[#8E8E93]"
                    )}
                  >
                    <Minus className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                  <span>Trừ giờ (-)</span>
                </button>
              </div>
            </div>

            {/* Chọn Nhân viên */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="employeeId"
                  className="text-xs font-semibold text-slate-700 dark:text-neutral-300"
                >
                  Nhân viên áp dụng
                </label>
                {inShiftEmployees.length > 0 && mode === "add" && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                    {inShiftEmployees.length} nhân viên trong ca
                  </span>
                )}
              </div>

              <Select
                id="employeeId"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={mode === "edit" || loading}
                className="h-10 text-xs rounded-xl"
              >
                <option value="" disabled>
                  -- Chọn nhân viên --
                </option>

                {inShiftEmployees.length > 0 && (
                  <optgroup label="⭐ Nhân viên trong ca này (Khuyên dùng)">
                    {inShiftEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} (Đang làm ca này)
                      </option>
                    ))}
                  </optgroup>
                )}

                {otherEmployees.length > 0 && (
                  <optgroup label="👥 Nhân viên khác">
                    {otherEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </optgroup>
                )}

                {mode === "edit" &&
                  initialEmployeeId &&
                  !availableEmployees.find((e) => e.id === initialEmployeeId) && (
                    <option value={initialEmployeeId}>
                      {employees.find((e) => e.id === initialEmployeeId)?.name || "Nhân viên"}
                    </option>
                  )}
              </Select>
            </div>

            {/* Ô nhập số giờ */}
            <div className="space-y-1.5">
              <label
                htmlFor="hours"
                className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center justify-between"
              >
                <span>
                  {adjustmentType === "ADD"
                    ? "Số giờ làm thêm (tăng ca)"
                    : "Số giờ trừ bớt (đi trễ / về sớm)"}
                </span>
                <span className="text-[11px] font-normal text-slate-400 dark:text-[#888888]">
                  {adjustmentType === "ADD" ? "Ghi nhận: +" : "Ghi nhận: -"}
                  {hours || "0"}h
                </span>
              </label>

              <div className="relative">
                <div
                  className={cn(
                    "absolute left-3 top-1/2 -translate-y-1/2 flex items-center justify-center font-bold text-sm select-none",
                    adjustmentType === "ADD" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                  )}
                >
                  {adjustmentType === "ADD" ? "+" : "−"}
                </div>
                <Input
                  id="hours"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  placeholder={adjustmentType === "ADD" ? "VD: 1 hoặc 1.5" : "VD: 0.5 hoặc 1"}
                  value={hours}
                  onChange={(e) => handleHoursChange(e.target.value)}
                  disabled={loading}
                  className="pl-8 pr-16 h-10 text-sm font-semibold rounded-xl"
                  required
                  autoFocus
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-[#888888] font-medium pointer-events-none">
                  tiếng (h)
                </div>
              </div>
            </div>

            {/* Khung Xem trước Kết quả Tính công (Live Calculation Preview) */}
            {parsedHours > 0 && (
              <div
                className={cn(
                  "p-3 rounded-xl border text-xs transition-colors duration-150 space-y-1.5",
                  adjustmentType === "ADD"
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-900 dark:bg-emerald-950/20 dark:border-emerald-800/40 dark:text-emerald-300"
                    : "bg-rose-50/70 border-rose-200 text-rose-900 dark:bg-rose-950/20 dark:border-rose-800/40 dark:text-rose-300"
                )}
              >
                <div className="flex items-center justify-between font-semibold">
                  <div className="flex items-center gap-1.5">
                    {adjustmentType === "ADD" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-rose-600" />
                    )}
                    <span>
                      {adjustmentType === "ADD" ? "Ghi nhận tăng ca:" : "Ghi nhận giảm trừ giờ làm:"}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold">
                    {adjustmentType === "ADD" ? `+${parsedHours}h` : `-${parsedHours}h`}
                  </span>
                </div>

                {shiftDuration !== undefined && (
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-black/5 dark:border-white/5">
                    <span className="opacity-80">
                      Ca chuẩn {shiftDuration}h {adjustmentType === "ADD" ? "+" : "−"} {parsedHours}h
                    </span>
                    <span className="font-bold">
                      → Thực tế tính công: <span className="underline">{effectiveHours} tiếng</span>
                    </span>
                  </div>
                )}

                {effectiveHours !== undefined && effectiveHours < 0 && (
                  <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold pt-1 flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Lưu ý: Số giờ trừ lớn hơn tổng thời lượng của ca làm việc.</span>
                  </div>
                )}
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#2C2C2E]">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
                className="h-9 px-4 text-xs font-semibold rounded-xl"
              >
                Huỷ
              </Button>
              <Button
                type="submit"
                disabled={loading || !employeeId || !hours || parsedHours <= 0}
                className={cn(
                  "h-9 px-4 text-xs font-bold rounded-xl gap-1.5 shadow-sm text-white transition-colors duration-150",
                  adjustmentType === "ADD"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                )}
              >
                {loading ? (
                  <span>Đang lưu...</span>
                ) : adjustmentType === "ADD" ? (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Lưu tăng ca (+{parsedHours || 0}h)</span>
                  </>
                ) : (
                  <>
                    <Minus className="h-3.5 w-3.5" />
                    <span>Lưu giảm trừ (-{parsedHours || 0}h)</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
