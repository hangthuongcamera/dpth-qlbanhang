import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { LOAI_GIAO_DICH_KHO, dateTimeLabel, tonClass } from "@/lib/kho-utils";
import { getMatHangTheoDong, getSoKho, getTenNguoiDung } from "@/lib/supabase/kho-server";
import { getDuocNhapHang } from "@/lib/supabase/user-profile";
import { formatNumber } from "@/types/don-hang";

type PageProps = { searchParams: Promise<{ sp?: string; bt?: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SoKhoPage({ searchParams }: PageProps) {
  const { sp = "", bt = "" } = await searchParams;
  if (!UUID.test(sp) || (bt && !UUID.test(bt))) notFound();
  const bienTheId = bt || null;
  const [matHangMap, rows, canNhapHang] = await Promise.all([
    getMatHangTheoDong([{ sanPhamId: sp, bienTheId }]),
    getSoKho(sp, bienTheId),
    getDuocNhapHang(),
  ]);
  const item = matHangMap[bienTheId ? `variant:${bienTheId}` : `product:${sp}`];
  if (!item) notFound();
  const names = await getTenNguoiDung(rows.map((row) => row.created_by));

  const reference = (row: (typeof rows)[number]) => {
    const label = row.ma_tham_chieu || "—";
    if (row.don_hang_id) return <Link href={`/danh-sach-don-hang/${row.don_hang_id}`} className="text-primary hover:underline">{label}</Link>;
    if (row.phieu_nhap_id && canNhapHang) return <Link href={`/phieu-nhap/${row.phieu_nhap_id}`} className="text-primary hover:underline">{label}</Link>;
    return label;
  };

  return (
    <div className="app-page">
      <div className="w-full max-w-[1400px] space-y-4 md:space-y-5">
        <header className="app-detail-header">
          <div>
            <p className="text-sm text-slate-500">{item.sku || item.maSanPham}{item.thuocTinh ? ` · ${item.thuocTinh}` : ""}</p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">{item.tenSanPham}</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right"><p className="text-xs text-slate-500">Tồn hiện tại</p><p className={`text-2xl font-semibold ${tonClass(item.ton)}`}>{formatNumber(item.ton)} <span className="text-sm font-normal text-slate-500">{item.donVi}</span></p></div>
            <Link href="/ton-kho" className={buttonVariants({ variant: "outline" })}>Quay lại</Link>
          </div>
        </header>

        <div className="space-y-3 md:hidden">
          {rows.map((row) => (
            <div key={row.id} className="rounded-xl border bg-white p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="font-medium">{LOAI_GIAO_DICH_KHO[row.loai] ?? row.loai}</p><p className="text-xs text-slate-500">{dateTimeLabel(row.created_at)} · {reference(row)}</p></div>
                <div className="text-right"><p className={`font-semibold ${row.so_luong > 0 ? "text-emerald-700" : "text-red-600"}`}>{row.so_luong > 0 ? "+" : ""}{formatNumber(row.so_luong)}</p><p className="text-xs text-slate-500">Tồn sau: {formatNumber(row.ton_sau)}</p></div>
              </div>
              {(row.ghi_chu || row.created_by) && <p className="mt-1 text-xs text-slate-500">{[names[row.created_by ?? ""], row.ghi_chu].filter(Boolean).join(" · ")}</p>}
            </div>
          ))}
        </div>
        <div className="app-data-table-shell hidden overflow-x-auto md:block">
          <table className="app-data-table">
            <thead><tr><th>Thời gian</th><th>Loại</th><th>Mã đơn / phiếu</th><th className="text-right">Tăng / giảm</th><th className="text-right">Tồn sau</th><th>Người thực hiện</th><th>Ghi chú</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap">{dateTimeLabel(row.created_at)}</td>
                  <td>{LOAI_GIAO_DICH_KHO[row.loai] ?? row.loai}</td>
                  <td className="font-medium">{reference(row)}</td>
                  <td className={`text-right font-semibold ${row.so_luong > 0 ? "text-emerald-700" : "text-red-600"}`}>{row.so_luong > 0 ? "+" : ""}{formatNumber(row.so_luong)}</td>
                  <td className={`text-right ${tonClass(row.ton_sau)}`}>{formatNumber(row.ton_sau)}</td>
                  <td>{names[row.created_by ?? ""] ?? "—"}</td>
                  <td className="text-slate-600">{row.ghi_chu || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <div className="rounded-xl border border-dashed bg-white px-4 py-10 text-center text-sm text-slate-500">Mặt hàng chưa có phát sinh nhập, xuất nào.</div>}
        {rows.length >= 200 && <p className="text-xs text-slate-500">Đang hiển thị 200 giao dịch gần nhất.</p>}
      </div>
    </div>
  );
}
