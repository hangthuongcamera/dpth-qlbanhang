"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Pencil, RotateCcw, Save, Trash2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/kho/confirm-dialog";
import { capNhatGiaPhieuNhap, huyPhieuNhap, xacNhanPhieuNhap, xoaPhieuNhapNhap } from "@/lib/supabase/kho-actions";
import type { PhieuNhap, PhieuNhapDong } from "@/lib/supabase/kho-server";
import { TRANG_THAI_PHIEU_NHAP, dateLabel, dateTimeLabel, soKhoHref, trangThaiPhieuNhapClass } from "@/lib/kho-utils";
import { formatCurrency, formatNumber, parseCurrencyInput } from "@/types/don-hang";

type Props = { phieu: PhieuNhap; dong: PhieuNhapDong[]; owner: boolean; canEditDraft: boolean; names: Record<string, string> };

export function PhieuNhapDetail({ phieu, dong, owner, canEditDraft, names }: Props) {
  const router = useRouter();
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmAction, setConfirmAction] = useState<"xac_nhan" | "xoa" | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(dong.map((line) => [line.id, line.don_gia_nhap === null ? "" : formatNumber(line.don_gia_nhap)])));

  const isDraft = phieu.trang_thai === "nhap";
  const isConfirmed = phieu.trang_thai === "da_xac_nhan";
  const totalQty = dong.reduce((sum, line) => sum + line.so_luong, 0);
  const priceOf = (lineId: string) => (prices[lineId] ?? "").trim() === "" ? null : parseCurrencyInput(prices[lineId]);
  const totalValue = dong.reduce((sum, line) => sum + (priceOf(line.id) ?? 0) * line.so_luong, 0);
  const priceChanged = dong.some((line) => priceOf(line.id) !== line.don_gia_nhap);

  const run = async (action: () => Promise<unknown>, success: string, after?: () => void) => {
    setWorking(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: "success", text: success });
      after?.();
      router.refresh();
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể thực hiện." });
    } finally {
      setWorking(false);
    }
  };

  const confirmReceipt = () => {
    void run(() => xacNhanPhieuNhap(phieu.id), "Đã xác nhận phiếu nhập và cộng tồn kho.").then(() => setConfirmAction(null));
  };

  const deleteDraft = () => {
    setWorking(true);
    xoaPhieuNhapNhap(phieu.id)
      .then(() => { router.push("/phieu-nhap"); router.refresh(); })
      .catch((error) => { setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể xóa phiếu." }); setWorking(false); setConfirmAction(null); });
  };

  const savePrices = () => run(
    () => capNhatGiaPhieuNhap(phieu.id, dong.map((line) => ({ id: line.id, don_gia_nhap: priceOf(line.id) }))),
    isConfirmed ? "Đã lưu giá nhập và cập nhật giá nhập sản phẩm theo lần nhập mới nhất." : "Đã lưu giá nhập.",
  );

  return (
    <section className="w-full max-w-5xl space-y-4 md:space-y-5">
      <header className="app-detail-header">
        <div>
          <p className="text-sm text-slate-500">Phiếu nhập hàng</p>
          <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold text-slate-900">{phieu.ma_phieu_nhap}<span className={`app-badge ${trangThaiPhieuNhapClass(phieu.trang_thai)}`}>{TRANG_THAI_PHIEU_NHAP[phieu.trang_thai]}</span></h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/phieu-nhap" className={buttonVariants({ variant: "outline" })}>Quay lại</Link>
          {isDraft && canEditDraft && <>
            <Button type="button" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" disabled={working} onClick={() => setConfirmAction("xoa")}><Trash2 className="mr-2 h-4 w-4" />Xóa nháp</Button>
            <Link href={`/phieu-nhap/${phieu.id}/chinh-sua`} className={buttonVariants({ variant: "outline" })}><Pencil className="mr-2 h-4 w-4" />Sửa</Link>
            <Button type="button" disabled={working} onClick={() => setConfirmAction("xac_nhan")}><CheckCircle2 className="mr-2 h-4 w-4" />Xác nhận nhập kho</Button>
          </>}
          {isConfirmed && owner && <Button type="button" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700" disabled={working} onClick={() => setCancelOpen(true)}><RotateCcw className="mr-2 h-4 w-4" />Hủy phiếu</Button>}
        </div>
      </header>

      <div className="grid gap-4 rounded-xl border bg-white p-4 text-sm md:grid-cols-3">
        <div><p className="text-slate-500">Ngày nhập</p><p className="mt-1 font-medium">{dateLabel(phieu.ngay_nhap)}</p></div>
        <div><p className="text-slate-500">Nhà cung cấp</p><p className="mt-1 font-medium">{phieu.nha_cung_cap || "—"}</p></div>
        <div><p className="text-slate-500">Người lập</p><p className="mt-1 font-medium">{names[phieu.created_by ?? ""] ?? "—"} · {dateTimeLabel(phieu.created_at)}</p></div>
        {phieu.xac_nhan_luc && <div><p className="text-slate-500">Xác nhận nhập kho</p><p className="mt-1 font-medium">{names[phieu.xac_nhan_boi ?? ""] ?? "—"} · {dateTimeLabel(phieu.xac_nhan_luc)}</p></div>}
        {phieu.huy_luc && <div className="md:col-span-2"><p className="text-slate-500">Đã hủy</p><p className="mt-1 font-medium">{names[phieu.huy_boi ?? ""] ?? "—"} · {dateTimeLabel(phieu.huy_luc)} · Lý do: {phieu.ly_do_huy || "—"}</p></div>}
        {phieu.ghi_chu && <div className="md:col-span-3"><p className="text-slate-500">Ghi chú</p><p className="mt-1 whitespace-pre-wrap">{phieu.ghi_chu}</p></div>}
      </div>

      <div className="app-data-table-shell overflow-x-auto">
        <table className="app-data-table min-w-[620px]">
          <thead><tr><th>Mặt hàng</th><th>SKU</th><th className="text-right">Số lượng</th>{owner && <th className="w-44 text-right">Giá nhập (₫)</th>}{owner && <th className="text-right">Thành tiền</th>}</tr></thead>
          <tbody>
            {dong.map((line) => {
              const price = priceOf(line.id);
              return (
                <tr key={line.id}>
                  <td>{line.matHang ? <Link href={soKhoHref(line.matHang)} className="hover:text-primary hover:underline">{line.matHang.tenSanPham}</Link> : "Sản phẩm đã xóa"}{line.matHang?.thuocTinh && <span className="block text-xs text-slate-500">{line.matHang.thuocTinh}</span>}</td>
                  <td>{line.matHang?.sku || line.matHang?.maSanPham || "—"}</td>
                  <td className="text-right font-medium">{formatNumber(line.so_luong)}</td>
                  {owner && <td className="text-right">{phieu.trang_thai === "da_huy" ? (price === null ? "—" : formatNumber(price)) : <Input type="text" inputMode="numeric" value={prices[line.id] ?? ""} placeholder="Chưa có giá" onChange={(event) => setPrices((current) => ({ ...current, [line.id]: event.target.value.trim() === "" ? "" : formatNumber(parseCurrencyInput(event.target.value)) }))} aria-label={`Giá nhập ${line.matHang?.sku ?? ""}`} className="ml-auto h-9 w-36 text-right" />}</td>}
                  {owner && <td className="text-right">{price === null ? <span className="text-amber-700">Chưa có giá</span> : formatCurrency(price * line.so_luong)}</td>}
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr className="border-t font-semibold"><td colSpan={2} className="px-3 py-2">Tổng</td><td className="px-3 py-2 text-right">{formatNumber(totalQty)}</td>{owner && <td />}{owner && <td className="px-3 py-2 text-right">{formatCurrency(totalValue)}</td>}</tr></tfoot>
        </table>
      </div>
      {owner && phieu.trang_thai !== "da_huy" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">{isConfirmed ? "Giá nhập trên phiếu đã xác nhận sẽ cập nhật giá nhập của sản phẩm nếu đây là lần nhập mới nhất." : "Giá nhập sẽ cập nhật vào sản phẩm khi phiếu được xác nhận."}</p>
          <Button type="button" variant="outline" disabled={working || !priceChanged} onClick={() => void savePrices()}><Save className="mr-2 h-4 w-4" />Lưu giá nhập</Button>
        </div>
      )}
      {!owner && <p className="text-xs text-slate-500">Giá nhập do chủ cửa hàng quản lý.</p>}
      {message && <p className={`rounded-lg border px-3 py-2 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-700"}`}>{message.text}</p>}

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => { if (!open) setConfirmAction(null); }}
        title={confirmAction === "xoa" ? `Xóa phiếu nháp ${phieu.ma_phieu_nhap}?` : `Xác nhận nhập kho ${phieu.ma_phieu_nhap}?`}
        description={confirmAction === "xoa" ? "Phiếu nháp sẽ bị xóa hẳn. Thao tác này không hoàn tác được." : `Tồn kho sẽ được cộng ${formatNumber(totalQty)} sản phẩm. Sau khi xác nhận, phiếu không sửa số lượng được nữa.`}
        confirmLabel={confirmAction === "xoa" ? "Xóa phiếu" : "Xác nhận nhập kho"}
        danger={confirmAction === "xoa"}
        working={working}
        onConfirm={() => (confirmAction === "xoa" ? deleteDraft() : confirmReceipt())}
      />
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hủy phiếu nhập {phieu.ma_phieu_nhap}</DialogTitle>
            <DialogDescription>Tồn kho sẽ bị trừ lại đúng số lượng đã nhập. Giá nhập sản phẩm giữ nguyên. Vui lòng ghi lý do hủy.</DialogDescription>
          </DialogHeader>
          <Input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Ví dụ: Nhập nhầm số lượng" aria-label="Lý do hủy phiếu nhập" />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCancelOpen(false)} disabled={working}>Quay lại</Button>
            <Button type="button" disabled={working || !reason.trim()} onClick={() => void run(() => huyPhieuNhap(phieu.id, reason), "Đã hủy phiếu nhập và trừ lại tồn kho.", () => { setCancelOpen(false); setReason(""); })}>Xác nhận hủy</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
