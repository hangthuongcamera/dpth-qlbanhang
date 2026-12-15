"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ClipboardCheck, History, PackagePlus } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { ListPagination } from "@/components/ui/list-pagination";
import { SearchInput } from "@/components/ui/search-input";
import type { MatHangKho } from "@/lib/supabase/kho-server";
import { formatNumber } from "@/types/don-hang";
import { normalizeKho as normalize, soKhoHref, tonClass as TonClass } from "@/lib/kho-utils";

export function TonKhoManager({ items, canKiemKe, canNhapHang }: { items: MatHangKho[]; canKiemKe: boolean; canNhapHang: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "con_hang" | "het_hang">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filtered = useMemo(() => {
    const keyword = normalize(search);
    return items.filter((item) => {
      if (filter === "con_hang" && item.ton <= 0) return false;
      if (filter === "het_hang" && item.ton > 0) return false;
      if (!keyword) return true;
      return normalize(`${item.maSanPham} ${item.tenSanPham} ${item.sku} ${item.thuocTinh}`).includes(keyword);
    });
  }, [items, search, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const hetHang = items.filter((item) => item.ton <= 0).length;
  const tongTon = items.reduce((sum, item) => sum + Math.max(item.ton, 0), 0);

  return (
    <section className="w-full max-w-[1400px] space-y-4 md:space-y-5">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Mặt hàng quản lý kho</p><p className="mt-1 text-2xl font-semibold">{formatNumber(items.length)}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Tổng số lượng tồn</p><p className="mt-1 text-2xl font-semibold">{formatNumber(tongTon)}</p></div>
        <div className="rounded-xl border bg-white p-4"><p className="text-sm text-slate-500">Hết hàng hoặc tồn âm</p><p className={`mt-1 text-2xl font-semibold ${hetHang ? "text-red-600" : ""}`}>{formatNumber(hetHang)}</p></div>
      </div>

      <div className="grid gap-2 rounded-xl border bg-white p-3 md:grid-cols-[minmax(0,1fr)_200px_auto]">
        <SearchInput value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} onClear={() => { setSearch(""); setPage(1); }} placeholder="Tìm mã, tên sản phẩm, SKU, thuộc tính..." aria-label="Tìm mặt hàng" />
        <select aria-label="Lọc tồn kho" value={filter} onChange={(event) => { setFilter(event.target.value as typeof filter); setPage(1); }} className="h-10 w-full min-w-0 rounded-[3px] border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">Tất cả mặt hàng</option>
          <option value="con_hang">Còn hàng</option>
          <option value="het_hang">Hết hàng / tồn âm</option>
        </select>
        <div className="flex flex-wrap gap-2 md:justify-end">
          {canNhapHang && <Link href="/phieu-nhap/them" className={buttonVariants({ className: "h-10" })}><PackagePlus className="mr-2 h-4 w-4" />Lập phiếu nhập</Link>}
          {canKiemKe && <Link href="/ton-kho/kiem-ke" className={buttonVariants({ variant: "outline", className: "h-10" })}><ClipboardCheck className="mr-2 h-4 w-4" />Kiểm kê</Link>}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white px-4 py-10 text-center text-sm text-slate-500">
          Chưa có sản phẩm nào bật “Quản lý tồn kho”. {canKiemKe ? "Vào Sửa sản phẩm, bật công tắc Quản lý tồn kho, rồi dùng Kiểm kê để nhập số tồn ban đầu." : "Liên hệ chủ cửa hàng để bật quản lý tồn kho cho sản phẩm."}
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {visible.map((item) => (
              <div key={item.key} className="rounded-xl border bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-slate-900">{item.tenSanPham}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{item.sku || item.maSanPham}{item.thuocTinh ? ` · ${item.thuocTinh}` : ""}</p>
                  </div>
                  <div className="text-right"><p className="text-xs text-slate-500">Tồn</p><p className={`text-lg font-semibold ${TonClass(item.ton)}`}>{formatNumber(item.ton)}</p></div>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span>{item.dangKinhDoanh ? item.donVi : `${item.donVi} · Ngừng kinh doanh`}</span>
                  <Link href={soKhoHref(item)} className="inline-flex h-10 items-center gap-1 font-medium text-primary hover:underline"><History className="h-4 w-4" />Sổ kho</Link>
                </div>
              </div>
            ))}
          </div>
          <div className="app-data-table-shell hidden overflow-x-auto md:block">
            <table className="app-data-table">
              <thead><tr><th>Mã SP / SKU</th><th>Sản phẩm</th><th>Thuộc tính</th><th>Đơn vị</th><th className="text-right">Tồn kho</th><th className="text-right">Sổ kho</th></tr></thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.key}>
                    <td className="whitespace-nowrap font-medium">{item.sku || item.maSanPham}</td>
                    <td><Link href={`/danh-sach-san-pham/${item.sanPhamId}`} className="hover:text-primary hover:underline">{item.tenSanPham}</Link>{!item.dangKinhDoanh && <span className="app-badge ml-2 bg-slate-100 text-slate-600">Ngừng kinh doanh</span>}</td>
                    <td className="text-slate-600">{item.thuocTinh || "—"}</td>
                    <td>{item.donVi}</td>
                    <td className={`text-right font-semibold ${TonClass(item.ton)}`}>{formatNumber(item.ton)}</td>
                    <td className="text-right"><Link href={soKhoHref(item)} className="inline-flex items-center gap-1 text-primary hover:underline"><History className="h-4 w-4" />Xem</Link></td>
                  </tr>
                ))}
                {!visible.length && <tr><td colSpan={6} className="py-10 text-center text-slate-500">Không có mặt hàng phù hợp.</td></tr>}
              </tbody>
            </table>
          </div>
          <ListPagination currentPage={currentPage} totalPages={totalPages} totalCount={filtered.length} pageSize={pageSize} itemLabel="mặt hàng" onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
        </>
      )}
    </section>
  );
}
