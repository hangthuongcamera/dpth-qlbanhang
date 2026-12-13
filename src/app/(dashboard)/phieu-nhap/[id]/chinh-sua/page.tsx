import { notFound, redirect } from "next/navigation";

import { PhieuNhapForm } from "@/components/kho/phieu-nhap-form";
import { createClient } from "@/lib/supabase/server";
import { getMatHangKho, getPhieuNhap } from "@/lib/supabase/kho-server";
import { getDuocNhapHang, isOwner } from "@/lib/supabase/user-profile";

type PageProps = { params: Promise<{ id: string }> };

export default async function SuaPhieuNhapPage({ params }: PageProps) {
  const { id } = await params;
  if (!(await getDuocNhapHang())) redirect("/ton-kho");
  const owner = await isOwner();
  const [data, items, supabase] = await Promise.all([getPhieuNhap(id, owner), getMatHangKho({ chiDangKinhDoanh: true }), createClient()]);
  if (!data) notFound();
  const { data: auth } = await supabase.auth.getUser();
  if (data.phieu.trang_thai !== "nhap" || (!owner && data.phieu.created_by !== auth.user?.id)) redirect(`/phieu-nhap/${id}`);
  const initial = {
    id: data.phieu.id,
    ma_phieu_nhap: data.phieu.ma_phieu_nhap,
    ngay_nhap: data.phieu.ngay_nhap,
    nha_cung_cap: data.phieu.nha_cung_cap,
    ghi_chu: data.phieu.ghi_chu,
    dong: data.dong.filter((line) => line.matHang).map((line) => ({ item: line.matHang!, so_luong: line.so_luong, don_gia_nhap: line.don_gia_nhap })),
  };
  return <div className="app-page"><PhieuNhapForm items={items} owner={owner} initial={initial} /></div>;
}
