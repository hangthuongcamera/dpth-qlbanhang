import { notFound, redirect } from "next/navigation";

import { PhieuNhapDetail } from "@/components/kho/phieu-nhap-detail";
import { createClient } from "@/lib/supabase/server";
import { getPhieuNhap, getTenNguoiDung } from "@/lib/supabase/kho-server";
import { getDuocNhapHang, isOwner } from "@/lib/supabase/user-profile";

type PageProps = { params: Promise<{ id: string }> };

export default async function ChiTietPhieuNhapPage({ params }: PageProps) {
  const { id } = await params;
  if (!(await getDuocNhapHang())) redirect("/ton-kho");
  const owner = await isOwner();
  const [data, supabase] = await Promise.all([getPhieuNhap(id, owner), createClient()]);
  if (!data) notFound();
  const { data: auth } = await supabase.auth.getUser();
  const names = await getTenNguoiDung([data.phieu.created_by, data.phieu.xac_nhan_boi, data.phieu.huy_boi]);
  const laNguoiLap = data.phieu.created_by === auth.user?.id;
  return (
    <div className="app-page">
      <PhieuNhapDetail phieu={data.phieu} dong={data.dong} owner={owner} canEditDraft={owner || laNguoiLap} names={names} />
    </div>
  );
}
