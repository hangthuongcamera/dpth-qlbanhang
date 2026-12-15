"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PackagePlus } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { ListPagination } from "@/components/ui/list-pagination";
import { SearchInput } from "@/components/ui/search-input";
import type { PhieuNhap } from "@/lib/supabase/kho-server";
import { TRANG_THAI_PHIEU_NHAP, dateLabel, trangThaiPhieuNhapClass } from "@/lib/kho-utils";
import { formatCurrency, formatNumber } from "@/types/don-hang";

type Props = {
  phieu: PhieuNhap[];
  soLuong: Record<string, { dong: number; tongSoLuong: number }>;
  giaTri: Record<string, { tong: number; thieuGia: boolean }> | null;
  tenNguoiLap: Record<string, string>;
  totalCount: number;
  page: number;
  pageSize: number;
  status: string;
  search: string;
  loi: string | null;
};

export function PhieuNhapList({ phieu, soLuong, giaTri, tenNguoiLap, totalCount, page, pageSize, status, search, loi }: Props) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(search);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const go = (next: { page?: number; status?: string; search?: string }) => {
    const params = new URLSearchParams();
    const nextStatus = next.status ?? status;
    const nextSearch = next.search ?? search;
    const nextPage = next.page ?? 1;
    if (nextStatus !== "all") params.set("status", nextStatus);
    if (nextSearch) params.set("search", nextSearch);
    if (nextPage > 1) params.set("page", String(nextPage));
    router.push(params.size ? `/phieu-nhap?${params}` : "/phieu-nhap");
  };

  const valueCell = (item: PhieuNhap) => {
    if (!giaTri) return null;
    const value = giaTri[item.id];
    if (!value) return "—";
    return <span>{formatCurrency(value.tong)}{value.thieuGia && <span className="app-badge ml-1 bg-amber-50 text-amber-700">Thiếu giá</span>}</span>;
  };

  return (
    <section className="w-full max-w-[1400px] space-y-4 md:space-y-5">
      <form onSubmit={(event) => { event.preventDefault(); go({ search: searchInput.trim() }); }} className="grid gap-2 rounded-xl border bg-white p-3 md:grid-cols-[minmax(0,1fr)_200px_auto]">
        <SearchInput value={searchInput} onChange={(event) => setSearchInput(event.target.value)} onClear={() => { setSearchInput(""); go({ search: "" }); }} placeholder="Tìm mã phiếu, nhà cung cấp... (Enter)" aria-label="Tìm phiếu nhập" />
        <select aria-label="Lọc trạng thái phiếu nhập" value={status} onChange={(event) => go({ status: event.target.value })} className="h-10 w-full min-w-0 rounded-[3px] border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
          <option value="all">Mọi trạng thái</option>
          <option value="nhap">Nháp</option>
          <option value="da_xac_nhan">Đã xác nhận</option>
          <option value="da_huy">Đã hủy</option>
        </select>
        <Link href="/phieu-nhap/them" className={buttonVariants({ className: "h-10" })}><PackagePlus className="mr-2 h-4 w-4" />Lập phiếu nhập</Link>
      </form>

      {loi ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-6 text-sm text-amber-800">
          {loi === "chua_co_bang" ? "Database chưa có chức năng phiếu nhập. Cần chạy migration 20261214100000_phieu_nhap_quyen_nhap_hang.sql." : `Không thể tải phiếu nhập: ${loi}`}
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {phieu.map((item) => (
              <Link key={item.id} href={`/phieu-nhap/${item.id}`} className="block rounded-xl border bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="text-base font-semibold text-primary">{item.ma_phieu_nhap}</p><p className="text-xs text-slate-500">{dateLabel(item.ngay_nhap)}{item.nha_cung_cap ? ` · ${item.nha_cung_cap}` : ""}</p></div>
                  <span className={`app-badge ${trangThaiPhieuNhapClass(item.trang_thai)}`}>{TRANG_THAI_PHIEU_NHAP[item.trang_thai]}</span>
                </div>
                <div className="mt-2 flex justify-between text-sm"><span>{formatNumber(soLuong[item.id]?.tongSoLuong ?? 0)} sản phẩm · {soLuong[item.id]?.dong ?? 0} dòng</span>{giaTri && <span className="font-medium">{valueCell(item)}</span>}</div>
              </Link>
            ))}
          </div>
          <div className="app-data-table-shell hidden overflow-x-auto md:block">
            <table className="app-data-table">
              <thead><tr><th>Mã phiếu</th><th>Ngày nhập</th><th>Nhà cung cấp</th><th className="text-right">Số lượng</th>{giaTri && <th className="text-right">Giá trị</th>}<th>Người lập</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {phieu.map((item) => (
                  <tr key={item.id}>
                    <td className="font-medium"><Link href={`/phieu-nhap/${item.id}`} className="text-primary hover:underline">{item.ma_phieu_nhap}</Link></td>
                    <td>{dateLabel(item.ngay_nhap)}</td>
                    <td>{item.nha_cung_cap || "—"}</td>
                    <td className="text-right">{formatNumber(soLuong[item.id]?.tongSoLuong ?? 0)}</td>
                    {giaTri && <td className="text-right">{valueCell(item)}</td>}
                    <td>{tenNguoiLap[item.created_by ?? ""] ?? "—"}</td>
                    <td><span className={`app-badge ${trangThaiPhieuNhapClass(item.trang_thai)}`}>{TRANG_THAI_PHIEU_NHAP[item.trang_thai]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!phieu.length && <div className="rounded-xl border border-dashed bg-white px-4 py-10 text-center text-sm text-slate-500">Chưa có phiếu nhập nào.</div>}
          <ListPagination currentPage={Math.min(page, totalPages)} totalPages={totalPages} totalCount={totalCount} pageSize={pageSize} itemLabel="phiếu nhập" onPageChange={(next) => go({ page: next })} />
        </>
      )}
    </section>
  );
}
