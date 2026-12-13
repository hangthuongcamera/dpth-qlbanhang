import { redirect } from "next/navigation";

import { PhieuNhapList } from "@/components/kho/phieu-nhap-list";
import { getDanhSachPhieuNhap, getGiaPhieuNhap, getTenNguoiDung } from "@/lib/supabase/kho-server";
import { getDuocNhapHang, isOwner } from "@/lib/supabase/user-profile";

const PAGE_SIZE = 20;
type PageProps = { searchParams: Promise<{ page?: string; status?: string; search?: string }> };

export default async function PhieuNhapPage({ searchParams }: PageProps) {
  if (!(await getDuocNhapHang())) redirect("/ton-kho");
  const params = await searchParams;
  const requestedPage = Number(params.page ?? "1");
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const status = ["nhap", "da_xac_nhan", "da_huy"].includes(params.status ?? "") ? params.status! : "all";
  const search = params.search?.trim() ?? "";
  const [owner, result] = await Promise.all([isOwner(), getDanhSachPhieuNhap({ trangThai: status, tuKhoa: search, page, pageSize: PAGE_SIZE })]);

  let giaTri: Record<string, { tong: number; thieuGia: boolean }> = {};
  if (owner && result.phieu.length) {
    const gia = await getGiaPhieuNhap(result.phieu.map((item) => item.id));
    giaTri = {};
    for (const line of result.dong) {
      const current = giaTri[line.phieu_nhap_id] ?? { tong: 0, thieuGia: false };
      const price = gia[line.id];
      giaTri[line.phieu_nhap_id] = price === null || price === undefined
        ? { ...current, thieuGia: true }
        : { ...current, tong: current.tong + price * line.so_luong };
    }
  }
  const names = await getTenNguoiDung(result.phieu.map((item) => item.created_by));

  return (
    <div className="app-page">
      <PhieuNhapList
        phieu={result.phieu}
        soLuong={result.soLuong}
        giaTri={owner ? giaTri : null}
        tenNguoiLap={names}
        totalCount={result.tong}
        page={page}
        pageSize={PAGE_SIZE}
        status={status}
        search={search}
        loi={result.loi}
      />
    </div>
  );
}
