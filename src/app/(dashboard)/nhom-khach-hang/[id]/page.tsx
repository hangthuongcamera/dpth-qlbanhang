import Link from "next/link";
import { Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { NhomKhachHangDeleteButton } from "@/components/khach-hang/nhom-khach-hang-delete-button";
import { NhomKhachHangMemberList } from "@/components/khach-hang/nhom-khach-hang-member-list";
import { getKhachHangTrongNhom, getNhomKhachHangById } from "@/lib/supabase/nhom-khach-hang-actions";

export default async function ChiTietNhomKhachHangPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let group;
  let customers;
  try {
    [group, customers] = await Promise.all([getNhomKhachHangById(id), getKhachHangTrongNhom(id)]);
  } catch {
    return <div className="app-page text-sm text-slate-600">Không thể tải thông tin nhóm khách hàng.</div>;
  }
  return (
    <div className="app-page">
      <div className="w-full max-w-5xl space-y-4 md:space-y-5">
      <div className="app-list-actions">
        <Link href="/nhom-khach-hang" className={buttonVariants({ variant: "outline", size: "default" })}>Quay lại</Link>
        <Link href={`/nhom-khach-hang/${group.id}/chinh-sua`} className={buttonVariants({ variant: "outline", size: "default" })}><Pencil />Sửa nhóm</Link>
        <NhomKhachHangDeleteButton group={group} customerCount={customers.length} />
      </div>
      <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-2 md:p-4">
        <div><dt className="text-sm text-slate-500">Tên nhóm</dt><dd className="mt-1 break-words font-medium text-slate-900">{group.ten_nhom}</dd></div>
        <div><dt className="text-sm text-slate-500">Số khách hàng</dt><dd className="mt-1 font-medium text-slate-900">{customers.length}</dd></div>
      </section>
      <NhomKhachHangMemberList customers={customers} />
      </div>
    </div>
  );
}




