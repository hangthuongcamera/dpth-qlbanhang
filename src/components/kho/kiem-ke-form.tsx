"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Save } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { kiemKeTonKho } from "@/lib/supabase/kho-actions";
import type { MatHangKho } from "@/lib/supabase/kho-server";
import { normalizeKho, tonClass } from "@/lib/kho-utils";
import { formatNumber } from "@/types/don-hang";

/** Kiểm kê: nhập số đếm thực tế; chỉ những dòng có nhập số mới được ghi, chênh lệch vào sổ kho. */
export function KiemKeForm({ items }: { items: MatHangKho[] }) {
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const visible = useMemo(() => {
    const keyword = normalizeKho(search);
    if (!keyword) return items;
    return items.filter((item) => normalizeKho(`${item.maSanPham} ${item.tenSanPham} ${item.sku} ${item.thuocTinh}`).includes(keyword));
  }, [items, search]);

  const entered = items
    .filter((item) => (counts[item.key] ?? "").trim() !== "")
    .map((item) => ({ item, value: Number(counts[item.key]) }));
  const invalid = entered.some(({ value }) => !Number.isSafeInteger(value) || value < 0);
  const changed = entered.filter(({ item, value }) => Number.isSafeInteger(value) && value >= 0 && value !== item.ton);

  const save = async () => {
    setMessage(null);
    if (invalid) { setMessage({ type: "error", text: "Số đếm thực tế phải là số nguyên không âm." }); return; }
    if (!changed.length) { setMessage({ type: "error", text: "Chưa có mặt hàng nào lệch so với số tồn trên phần mềm." }); return; }
    setSaving(true);
    try {
      const count = await kiemKeTonKho(changed.map(({ item, value }) => ({ san_pham_id: item.sanPhamId, bien_the_san_pham_id: item.bienTheId, ton_thuc_te: value })), note);
      setCounts({});
      setNote("");
      setMessage({ type: "success", text: `Đã điều chỉnh tồn kho cho ${count} mặt hàng.` });
      router.refresh();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể lưu kiểm kê." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="w-full max-w-[1400px] space-y-4 md:space-y-5">
      <div className="rounded-xl border bg-white p-4 text-sm text-slate-600">
        Đếm hàng thực tế rồi nhập vào cột <strong>Số đếm thực tế</strong>. Để trống những mặt hàng không kiểm. Khi lưu, phần mềm đặt tồn kho bằng số đếm và ghi phần chênh lệch vào sổ kho. Lần đầu dùng chức năng kho, hãy kiểm kê để nhập số tồn ban đầu.
      </div>
      <div className="grid gap-2 rounded-xl border bg-white p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch("")} placeholder="Tìm mã, tên, SKU..." aria-label="Tìm mặt hàng kiểm kê" />
        <Input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Ghi chú kiểm kê (không bắt buộc)" aria-label="Ghi chú kiểm kê" />
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-white px-4 py-10 text-center text-sm text-slate-500">Chưa có sản phẩm nào bật “Quản lý tồn kho”. Vào Sửa sản phẩm để bật trước khi kiểm kê.</div>
      ) : (
        <div className="app-data-table-shell overflow-x-auto">
          <table className="app-data-table min-w-[640px]">
            <thead><tr><th>Mã SP / SKU</th><th>Sản phẩm</th><th className="text-right">Tồn phần mềm</th><th className="w-40 text-right">Số đếm thực tế</th><th className="text-right">Chênh lệch</th></tr></thead>
            <tbody>
              {visible.map((item) => {
                const raw = counts[item.key] ?? "";
                const value = raw.trim() === "" ? null : Number(raw);
                const diff = value === null || !Number.isFinite(value) ? null : value - item.ton;
                return (
                  <tr key={item.key}>
                    <td className="whitespace-nowrap font-medium">{item.sku || item.maSanPham}</td>
                    <td><span className="block">{item.tenSanPham}</span>{item.thuocTinh && <span className="text-xs text-slate-500">{item.thuocTinh}</span>}</td>
                    <td className={`text-right font-medium ${tonClass(item.ton)}`}>{formatNumber(item.ton)}</td>
                    <td className="text-right"><Input type="text" inputMode="numeric" value={raw} onChange={(event) => setCounts((current) => ({ ...current, [item.key]: event.target.value.replace(/[^\d]/g, "") }))} aria-label={`Số đếm thực tế ${item.sku || item.tenSanPham}`} className="ml-auto h-9 w-32 text-right" /></td>
                    <td className={`text-right font-medium ${diff === null || diff === 0 ? "text-slate-400" : diff > 0 ? "text-emerald-700" : "text-red-600"}`}>{diff === null ? "—" : `${diff > 0 ? "+" : ""}${formatNumber(diff)}`}</td>
                  </tr>
                );
              })}
              {!visible.length && <tr><td colSpan={5} className="py-10 text-center text-slate-500">Không có mặt hàng phù hợp.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {message && <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{message.text}</p>}
      <div className="app-form-actions">
        <Link href="/ton-kho" className={buttonVariants({ variant: "outline" })}>Quay lại</Link>
        <Button type="button" onClick={save} disabled={saving || items.length === 0}><Save className="mr-2 h-4 w-4" />{saving ? "Đang lưu..." : `Lưu kiểm kê${changed.length ? ` (${changed.length})` : ""}`}</Button>
      </div>
    </section>
  );
}
