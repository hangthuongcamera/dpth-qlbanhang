"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CheckCircle2, Save, Trash2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/kho/confirm-dialog";
import { SearchInput } from "@/components/ui/search-input";
import { luuPhieuNhap } from "@/lib/supabase/kho-actions";
import type { MatHangKho } from "@/lib/supabase/kho-server";
import { homNayVN, normalizeKho } from "@/lib/kho-utils";
import { formatCurrency, formatNumber, parseCurrencyInput } from "@/types/don-hang";
import { DateInput } from "@/components/ui/date-input";

type Line = { key: string; item: MatHangKho; qty: number; price: number | null };

export type PhieuNhapFormInitial = {
  id: string;
  ma_phieu_nhap: string;
  ngay_nhap: string;
  nha_cung_cap: string | null;
  ghi_chu: string | null;
  dong: { item: MatHangKho; so_luong: number; don_gia_nhap: number | null }[];
};

export function PhieuNhapForm({ items, owner, initial }: { items: MatHangKho[]; owner: boolean; initial?: PhieuNhapFormInitial }) {
  const router = useRouter();
  const [date, setDate] = useState(initial?.ngay_nhap ?? homNayVN());
  const [supplier, setSupplier] = useState(initial?.nha_cung_cap ?? "");
  const [note, setNote] = useState(initial?.ghi_chu ?? "");
  const [lines, setLines] = useState<Line[]>(() => (initial?.dong ?? []).map((line) => ({ key: line.item.key, item: line.item, qty: line.so_luong, price: line.don_gia_nhap })));
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const matches = useMemo(() => {
    const keyword = normalizeKho(search);
    return items
      .filter((item) => !keyword || normalizeKho(`${item.maSanPham} ${item.tenSanPham} ${item.sku} ${item.thuocTinh}`).includes(keyword))
      .slice(0, 30);
  }, [items, search]);

  const addLine = (item: MatHangKho) => {
    setLines((current) => current.some((line) => line.key === item.key)
      ? current.map((line) => line.key === item.key ? { ...line, qty: line.qty + 1 } : line)
      : [...current, { key: item.key, item, qty: 1, price: null }]);
    setSearch("");
    setSearchOpen(false);
    setError("");
  };

  const totalQty = lines.reduce((sum, line) => sum + line.qty, 0);
  const totalValue = lines.reduce((sum, line) => sum + (line.price ?? 0) * line.qty, 0);
  const missingPrice = lines.some((line) => line.price === null);

  const validate = () => {
    setError("");
    if (!lines.length) { setError("Vui lòng thêm ít nhất một mặt hàng."); return false; }
    if (lines.some((line) => !Number.isSafeInteger(line.qty) || line.qty < 1)) { setError("Số lượng nhập phải là số nguyên lớn hơn 0."); return false; }
    return true;
  };

  const save = async (confirm: boolean) => {
    if (!validate()) return;
    setSaving(true);
    try {
      const result = await luuPhieuNhap(initial?.id ?? null, {
        ngay_nhap: date,
        nha_cung_cap: supplier,
        ghi_chu: note,
        chi_tiet: lines.map((line) => ({ san_pham_id: line.item.sanPhamId, bien_the_san_pham_id: line.item.bienTheId, so_luong: line.qty, don_gia_nhap: owner ? line.price : null })),
      }, confirm);
      router.push(`/phieu-nhap/${result.id}`);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Không thể lưu phiếu nhập.");
      setSaving(false);
      setConfirmOpen(false);
    }
  };

  return (
    <section className="w-full max-w-5xl space-y-4 md:space-y-5">
      <div className="grid gap-4 rounded-xl border bg-white p-4 md:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-medium">Ngày nhập<DateInput value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label className="grid gap-1.5 text-sm font-medium">Nhà cung cấp<Input value={supplier} onChange={(event) => setSupplier(event.target.value)} maxLength={255} placeholder="Tên xưởng, cửa hàng..." /></label>
        <label className="grid gap-1.5 text-sm font-medium">Ghi chú<Input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="Ghi chú phiếu nhập" /></label>
      </div>

      <div className="space-y-3 rounded-xl border bg-white p-4">
        <h2 className="font-semibold text-slate-900">Hàng nhập</h2>
        <div className="relative">
          <SearchInput
            value={search}
            onChange={(event) => { setSearch(event.target.value); setSearchOpen(true); }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
            onClear={() => setSearch("")}
            placeholder="Chọn hoặc gõ mã, SKU, tên sản phẩm..."
            aria-label="Tìm mặt hàng nhập"
          />
          {searchOpen && (
            <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-white py-1 shadow-lg">
              {matches.map((item) => (
                <button key={item.key} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => addLine(item)} className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-50">
                  <span className="block font-medium">{item.tenSanPham}{item.thuocTinh ? ` – ${item.thuocTinh}` : ""}</span>
                  <span className="text-xs text-slate-500">{item.sku || item.maSanPham} · Tồn: {formatNumber(item.ton)} {item.donVi}</span>
                </button>
              ))}
              {!matches.length && <p className="px-3 py-3 text-sm text-slate-500">{items.length ? "Không tìm thấy mặt hàng phù hợp." : "Chưa có sản phẩm nào bật quản lý tồn kho."}</p>}
            </div>
          )}
        </div>

        {lines.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Chưa có mặt hàng trong phiếu.</p>
        ) : (
          <div className="divide-y rounded-lg border">
            {lines.map((line) => (
              <div key={line.key} className="grid gap-2 p-3 md:grid-cols-[minmax(0,1fr)_120px_160px_40px] md:items-center">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{line.item.tenSanPham}</p>
                  <p className="text-xs text-slate-500">{line.item.sku || line.item.maSanPham}{line.item.thuocTinh ? ` · ${line.item.thuocTinh}` : ""} · Tồn hiện tại: {formatNumber(line.item.ton)}</p>
                </div>
                <label className="grid gap-1 text-xs text-slate-500">Số lượng<Input type="text" inputMode="numeric" value={formatNumber(line.qty)} onChange={(event) => { const qty = parseCurrencyInput(event.target.value); setLines((current) => current.map((item) => item.key === line.key ? { ...item, qty } : item)); }} className="h-9 text-right" /></label>
                {owner ? (
                  <label className="grid gap-1 text-xs text-slate-500">Giá nhập (₫)<Input type="text" inputMode="numeric" value={line.price === null ? "" : formatNumber(line.price)} placeholder="Chưa có giá" onChange={(event) => { const raw = event.target.value.trim(); setLines((current) => current.map((item) => item.key === line.key ? { ...item, price: raw === "" ? null : parseCurrencyInput(raw) } : item)); }} className="h-9 text-right" /></label>
                ) : <span className="hidden md:block" />}
                <Button type="button" size="icon" variant="ghost" aria-label={`Bỏ ${line.item.tenSanPham}`} onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))} className="h-10 w-10 justify-self-end text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span>Tổng số lượng: <strong>{formatNumber(totalQty)}</strong></span>
          {owner && <span>Giá trị: <strong>{formatCurrency(totalValue)}</strong>{missingPrice && lines.length > 0 && <span className="ml-2 text-amber-700">(có dòng chưa nhập giá)</span>}</span>}
        </div>
        {!owner && <p className="text-xs text-slate-500">Giá nhập do chủ cửa hàng điền sau.</p>}
      </div>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="app-form-actions flex-wrap">
        <Link href={initial ? `/phieu-nhap/${initial.id}` : "/phieu-nhap"} className={buttonVariants({ variant: "outline" })}>Hủy</Link>
        <Button type="button" variant="outline" onClick={() => save(false)} disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Đang lưu..." : "Lưu nháp"}</Button>
        <Button type="button" onClick={() => { if (validate()) setConfirmOpen(true); }} disabled={saving}><CheckCircle2 className="mr-2 h-4 w-4" />Lưu và nhập kho</Button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Lưu và nhập kho?"
        description={`Tồn kho sẽ được cộng ${formatNumber(totalQty)} sản phẩm. Sau khi nhập kho, phiếu không sửa số lượng được nữa.`}
        confirmLabel="Nhập kho"
        working={saving}
        onConfirm={() => void save(true)}
      />
    </section>
  );
}
