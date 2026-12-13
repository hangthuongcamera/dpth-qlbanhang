import { redirect } from "next/navigation";

import { PhieuNhapForm } from "@/components/kho/phieu-nhap-form";
import { getMatHangKho } from "@/lib/supabase/kho-server";
import { getDuocNhapHang, isOwner } from "@/lib/supabase/user-profile";

export default async function ThemPhieuNhapPage() {
  if (!(await getDuocNhapHang())) redirect("/ton-kho");
  const [items, owner] = await Promise.all([getMatHangKho({ chiDangKinhDoanh: true }), isOwner()]);
  return <div className="app-page"><PhieuNhapForm items={items} owner={owner} /></div>;
}
