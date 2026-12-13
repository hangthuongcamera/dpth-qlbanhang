import { redirect } from "next/navigation";

import { KiemKeForm } from "@/components/kho/kiem-ke-form";
import { getMatHangKho } from "@/lib/supabase/kho-server";
import { isOwner } from "@/lib/supabase/user-profile";

export default async function KiemKePage() {
  if (!(await isOwner())) redirect("/ton-kho");
  const items = await getMatHangKho();
  return <div className="app-page"><KiemKeForm items={items} /></div>;
}
