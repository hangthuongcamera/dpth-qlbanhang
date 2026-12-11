"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

interface ListPaginationProps {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  itemLabel: string;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  extraSummary?: string;
  emptyLabel?: string;
  className?: string;
}

export function ListPagination({
  currentPage,
  totalPages,
  totalCount,
  pageSize,
  itemLabel,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  extraSummary,
  emptyLabel = "Chưa có dữ liệu",
  className,
}: ListPaginationProps) {
  const startIndex = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(currentPage * pageSize, totalCount);

  const visiblePages = Array.from(
    new Set(
      [1, totalPages, currentPage - 1, currentPage, currentPage + 1].filter(
        (page) => page >= 1 && page <= totalPages,
      ),
    ),
  ).sort((a, b) => a - b);

  return (
    <div className={cn("border-t border-slate-200 pt-3 md:pt-4", className)}>
      {/* Mobile Compact Pagination */}
      <div className="flex min-w-0 items-center justify-between gap-2 md:hidden">
        <p className="min-w-0 truncate text-xs text-slate-500">
          {totalCount === 0 ? `0 ${itemLabel}` : `${startIndex}–${endIndex} / ${totalCount}`}
        </p>

        {onPageSizeChange && (
          <select
            aria-label={`Số ${itemLabel} mỗi trang`}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} / trang
              </option>
            ))}
          </select>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Trang trước"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-10 text-center text-xs font-medium text-slate-600">
            {currentPage}/{totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Trang sau"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Desktop Full Pagination */}
      <div className="hidden md:flex md:items-center md:justify-between md:gap-4">
        <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
          <span>
            {totalCount === 0
              ? emptyLabel
              : `Hiển thị ${startIndex}–${endIndex} trong ${totalCount} ${itemLabel}`}
            {extraSummary ? ` ${extraSummary}` : ""}
          </span>

          {onPageSizeChange && (
            <label className="flex items-center gap-2">
              <span className="whitespace-nowrap">Số dòng</span>
              <span className="relative">
                <select
                  value={pageSize}
                  onChange={(event) => onPageSizeChange(Number(event.target.value))}
                  className="h-9 appearance-none rounded-md border border-slate-200 bg-white py-1 pl-3 pr-8 text-sm font-medium text-slate-700 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </span>
            </label>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              Trước
            </Button>

            {visiblePages.map((page, index) => {
              const previousPage = visiblePages[index - 1];
              return (
                <span key={page} className="contents">
                  {previousPage !== undefined && page - previousPage > 1 && (
                    <span className="px-1 text-sm text-slate-400">…</span>
                  )}
                  <Button
                    type="button"
                    size="md"
                    variant={page === currentPage ? "default" : "outline"}
                    aria-current={page === currentPage ? "page" : undefined}
                    aria-label={`Trang ${page}`}
                    onClick={() => onPageChange(page)}
                  >
                    {page}
                  </Button>
                </span>
              );
            })}

            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
            >
              Sau
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
