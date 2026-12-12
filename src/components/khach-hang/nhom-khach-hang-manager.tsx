"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, X, XCircle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ListPagination } from "@/components/ui/list-pagination";
import { SearchInput } from "@/components/ui/search-input";
import { normalizeVietnameseSearch } from "@/lib/search/normalize-vietnamese";
import type { NhomKhachHang } from "@/lib/supabase/nhom-khach-hang-actions";
import { capNhatNhomKhachHang } from "@/lib/supabase/nhom-khach-hang-actions";

type Notice = { type: "success" | "error"; message: string } | null;

export function NhomKhachHangManager({ groups }: { groups: NhomKhachHang[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredGroups = useMemo(() => {
    const query = normalizeVietnameseSearch(search);
    return query ? groups.filter((group) => normalizeVietnameseSearch(group.ten_nhom).includes(query)) : groups;
  }, [groups, search]);
  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const shownGroups = filteredGroups.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const emptyLabel = search.trim() ? "Không tìm thấy nhóm khách hàng phù hợp." : "Chưa có nhóm khách hàng.";

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("created") !== "1") return;
    const timer = window.setTimeout(() => {
      setNotice({ type: "success", message: "Đã thêm nhóm khách hàng thành công." });
      window.history.replaceState(null, "", "/nhom-khach-hang");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function toggle(group: NhomKhachHang, field: "trang_thai" | "ap_dung_bang_gia") {
    setBusyId(group.id);
    try {
      await capNhatNhomKhachHang(group.id, { [field]: !group[field] });
      router.refresh();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Không thể cập nhật nhóm khách hàng." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-w-0 app-page">
      <div className="w-full max-w-[1400px] min-w-0 space-y-4">
      {notice && (
        <div
          role={notice.type === "success" ? "status" : "alert"}
          aria-live={notice.type === "success" ? "polite" : "assertive"}
          className={`app-mobile-toast fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm items-start gap-3 rounded-xl border bg-white p-4 shadow-lg animate-in fade-in-0 slide-in-from-top-3 duration-300 ${notice.type === "success" ? "border-emerald-200" : "border-red-200"}`}
        >
          {notice.type === "success" ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
          <p className={`flex-1 text-sm ${notice.type === "success" ? "text-emerald-800" : "text-red-700"}`}>{notice.message}</p>
          <button type="button" aria-label="Đóng thông báo" onClick={() => setNotice(null)} className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
        </div>
      )}
      <div className="grid min-w-0 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <label className="block min-w-0">
          <span className="sr-only">Tìm theo tên nhóm</span>
          <SearchInput
            type="search"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            onClear={() => { setSearch(""); setPage(1); }}
            clearLabel="Xóa tìm kiếm nhóm khách hàng"
            placeholder="Tìm theo tên nhóm"
            aria-label="Tìm theo tên nhóm"
          />
        </label>
        <Link href="/nhom-khach-hang/them" className={buttonVariants({ className: "w-full md:w-auto" })}><Plus className="mr-2 h-4 w-4" />Thêm nhóm</Link>
      </div>
      <div className="space-y-3 md:hidden">
        {shownGroups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">
            {emptyLabel}
          </div>
        ) : shownGroups.map((group) => <div
          key={group.id}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:bg-slate-50/70"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) return;
            router.push(`/nhom-khach-hang/${group.id}`);
          }}
        >
          <Link href={`/nhom-khach-hang/${group.id}`} className="break-words font-semibold text-slate-900 hover:text-primary hover:underline">{group.ten_nhom}</Link>
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-2">
            <div className="flex min-h-10 items-center justify-between gap-3">
              <span className="text-sm text-slate-600">Đang hoạt động</span>
              <Switch label={`Đang hoạt động: ${group.ten_nhom}`} checked={group.trang_thai} disabled={busyId === group.id} onCheckedChange={() => void toggle(group, "trang_thai")} />
            </div>
            <div className="flex min-h-10 items-center justify-between gap-3">
              <span className="text-sm text-slate-600">Dùng giá nhóm</span>
              <Switch label={`Dùng giá nhóm: ${group.ten_nhom}`} checked={group.ap_dung_bang_gia} disabled={busyId === group.id} onCheckedChange={() => void toggle(group, "ap_dung_bang_gia")} />
            </div>
          </div>
        </div>)}
      </div>
      <div className="hidden overflow-x-auto rounded-xl border bg-white md:block">
        <table className="app-data-table w-full min-w-[560px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600"><tr><th className="px-4 py-3">Tên nhóm</th><th className="px-4 py-3 text-center">Đang hoạt động</th><th className="px-4 py-3 text-center">Dùng giá nhóm</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {shownGroups.map((group) => <tr
              key={group.id}
              className="cursor-pointer hover:bg-slate-50/70"
              onClick={(event) => {
                if ((event.target as HTMLElement).closest("a, button")) return;
                router.push(`/nhom-khach-hang/${group.id}`);
              }}
            >
              <td className="px-4 py-3"><Link href={`/nhom-khach-hang/${group.id}`} className="font-medium text-slate-900 hover:text-primary hover:underline">{group.ten_nhom}</Link></td>
              <td className="px-4 py-3"><div className="flex justify-center"><Switch label={`Đang hoạt động: ${group.ten_nhom}`} checked={group.trang_thai} disabled={busyId === group.id} onCheckedChange={() => void toggle(group, "trang_thai")} /></div></td>
              <td className="px-4 py-3"><div className="flex justify-center"><Switch label={`Dùng giá nhóm: ${group.ten_nhom}`} checked={group.ap_dung_bang_gia} disabled={busyId === group.id} onCheckedChange={() => void toggle(group, "ap_dung_bang_gia")} /></div></td>
            </tr>)}
            {shownGroups.length === 0 && <tr><td colSpan={3} className="px-4 py-12 text-center text-slate-500">{emptyLabel}</td></tr>}
          </tbody>
        </table>
      </div>
      <ListPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalCount={filteredGroups.length}
        pageSize={pageSize}
        itemLabel="nhóm"
        onPageChange={setPage}
        onPageSizeChange={(nextSize) => { setPageSize(nextSize); setPage(1); }}
        emptyLabel={emptyLabel}
      />
      <p className="text-xs text-slate-500">Tắt nhóm sẽ ngăn gán khách hàng mới; khách đã thuộc nhóm vẫn tiếp tục dùng giá nhóm nếu bảng giá được bật.</p>
      </div>
    </div>
  );
}



