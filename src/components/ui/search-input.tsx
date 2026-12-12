"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";

export type SearchInputProps = React.ComponentProps<typeof Input> & {
  containerClassName?: string;
  iconClassName?: string;
  hasError?: boolean;
  onClear?: () => void;
  onClearMouseDown?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  clearLabel?: string;
  clearTitle?: string;
};

export function SearchInput({
  className,
  containerClassName,
  iconClassName,
  hasError = false,
  onClear,
  onClearMouseDown,
  clearLabel = "Xóa tìm kiếm",
  clearTitle,
  value,
  ...props
}: SearchInputProps) {
  const showClear = Boolean(onClear) && Boolean(value);

  return (
    <div className={cn("relative min-w-0", containerClassName)}>
      <Search
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400",
          iconClassName
        )}
      />
      <Input
        value={value}
        className={cn(
          "bg-white pl-9 text-slate-900",
          showClear ? "pr-10" : undefined,
          hasError
            ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-200"
            : undefined,
          className
        )}
        {...props}
      />
      {showClear && (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearTitle ?? clearLabel}
          onMouseDown={onClearMouseDown}
          onClick={onClear}
          className="absolute right-0.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
