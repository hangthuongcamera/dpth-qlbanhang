"use client";

import * as React from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "cn";

/** yyyy-mm-dd → dd/mm/yyyy (để trống nếu không hợp lệ). */
function hienThiNgay(value?: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

type DateInputProps = Omit<React.ComponentProps<"input">, "type">;

/**
 * Ô chọn ngày luôn hiển thị dd/mm/yyyy, không phụ thuộc ngôn ngữ của điện thoại/trình duyệt.
 * Bên dưới vẫn là <input type="date"> trong suốt phủ kín ô: bấm vào mở lịch của máy,
 * giá trị gửi đi/nhận về vẫn là yyyy-mm-dd như cũ.
 */
function DateInput({ className, value, defaultValue, onChange, onClick, placeholder = "dd/mm/yyyy", ...props }: DateInputProps) {
  const [noiBo, setNoiBo] = React.useState(String(defaultValue ?? ""));
  const coDieuKhien = value !== undefined;
  const hienTai = coDieuKhien ? String(value ?? "") : noiBo;
  const chu = hienThiNgay(hienTai);

  return (
    <div
      data-slot="date-input"
      className={cn(
        "relative flex h-10 w-full min-w-0 items-center gap-2 rounded-[3px] border border-input bg-transparent px-3 text-sm transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 has-[input[aria-invalid=true]]:border-destructive",
        className
      )}
    >
      <span className={cn("pointer-events-none min-w-0 flex-1 truncate", !chu && "text-muted-foreground")}>{chu || placeholder}</span>
      <CalendarDays aria-hidden className="pointer-events-none size-4 shrink-0 text-slate-500" />
      <input
        {...props}
        type="date"
        value={coDieuKhien ? value : undefined}
        defaultValue={coDieuKhien ? undefined : defaultValue}
        onChange={(event) => {
          if (!coDieuKhien) setNoiBo(event.target.value);
          onChange?.(event);
        }}
        onClick={(event) => {
          try {
            event.currentTarget.showPicker?.();
          } catch {
            // Trình duyệt không hỗ trợ showPicker: để hành vi mặc định.
          }
          onClick?.(event);
        }}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
      />
    </div>
  );
}

export { DateInput };
