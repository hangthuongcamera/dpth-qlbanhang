import { TonKhoManager } from "@/components/kho/ton-kho-manager";
import { getMatHangKho } from "@/lib/supabase/kho-server";
import { getDuocNhapHang, isOwner } from "@/lib/supabase/user-profile";

export default async function TonKhoPage() {
  const [items, canKiemKe, canNhapHang] = await Promise.all([getMatHangKho(), isOwner(), getDuocNhapHang()]);
  return <div className="app-page"><TonKhoManager items={items} canKiemKe={canKiemKe} canNhapHang={canNhapHang} /></div>;
}
