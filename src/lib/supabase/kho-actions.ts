"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "./server";
import { getDuocNhapHang, isOwner } from "./user-profile";

export type KiemKeInput = { san_pham_id: string; bien_the_san_pham_id: string | null; ton_thuc_te: number };
export type PhieuNhapChiTietInput = { san_pham_id: string; bien_the_san_pham_id: string | null; so_luong: number; don_gia_nhap: number | null };
export type PhieuNhapInput = { ngay_nhap: string; nha_cung_cap: string; ghi_chu: string; chi_tiet: PhieuNhapChiTietInput[] };

const CHUA_CO_CHUC_NANG = "Database chưa có chức năng nhập hàng. Hãy chạy migration 20261214100000_phieu_nhap_quyen_nhap_hang.sql.";

function thongBaoLoi(error: { code?: string; message: string }) {
  if (error.code === "PGRST202" || error.code === "42883" || error.code === "42P01") return CHUA_CO_CHUC_NANG;
  return error.message;
}

function lamMoiKho(id?: string) {
  revalidatePath("/ton-kho");
  revalidatePath("/phieu-nhap");
  if (id) revalidatePath(`/phieu-nhap/${id}`);
}

function laSoNguyenKhongAm(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export async function kiemKeTonKho(items: KiemKeInput[], ghiChu: string) {
  if (!(await isOwner())) throw new Error("Chỉ chủ cửa hàng được kiểm kê tồn kho.");
  const changed = items.filter((item) => item.san_pham_id);
  if (!changed.length) throw new Error("Chưa có mặt hàng nào thay đổi số tồn.");
  if (changed.some((item) => !laSoNguyenKhongAm(item.ton_thuc_te))) throw new Error("Số tồn thực tế phải là số nguyên không âm.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("kiem_ke_ton_kho", { p_chi_tiet: changed, p_ghi_chu: ghiChu.trim() || null });
  if (error) throw new Error(error.message);
  lamMoiKho();
  return Number(data ?? 0);
}

function kiemTraPhieu(input: PhieuNhapInput) {
  if (!input.chi_tiet.length) throw new Error("Phiếu nhập cần ít nhất một mặt hàng.");
  if (input.chi_tiet.some((item) => !Number.isSafeInteger(item.so_luong) || item.so_luong < 1)) throw new Error("Số lượng nhập phải là số nguyên lớn hơn 0.");
  if (input.chi_tiet.some((item) => item.don_gia_nhap !== null && !laSoNguyenKhongAm(item.don_gia_nhap))) throw new Error("Giá nhập phải là số nguyên VND không âm.");
}

export async function luuPhieuNhap(id: string | null, input: PhieuNhapInput, xacNhanLuon = false) {
  if (!(await getDuocNhapHang())) throw new Error("Bạn chưa được cấp quyền nhập hàng.");
  kiemTraPhieu(input);
  const owner = await isOwner();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("luu_phieu_nhap", {
    p_id: id,
    p_ngay_nhap: input.ngay_nhap || null,
    p_nha_cung_cap: input.nha_cung_cap,
    p_ghi_chu: input.ghi_chu,
    // Nhân viên không gửi giá nhập; database cũng bỏ qua giá do nhân viên gửi.
    p_chi_tiet: input.chi_tiet.map((item) => ({ ...item, don_gia_nhap: owner ? item.don_gia_nhap : null })),
  });
  if (error) throw new Error(thongBaoLoi(error));
  const result = data as { id: string; ma_phieu_nhap: string };
  if (xacNhanLuon) {
    const { error: confirmError } = await supabase.rpc("xac_nhan_phieu_nhap", { p_id: result.id });
    if (confirmError) throw new Error(`Đã lưu nháp ${result.ma_phieu_nhap} nhưng chưa xác nhận được: ${thongBaoLoi(confirmError)}`);
  }
  lamMoiKho(result.id);
  return result;
}

export async function xacNhanPhieuNhap(id: string) {
  if (!(await getDuocNhapHang())) throw new Error("Bạn chưa được cấp quyền nhập hàng.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("xac_nhan_phieu_nhap", { p_id: id });
  if (error) throw new Error(thongBaoLoi(error));
  lamMoiKho(id);
}

export async function xoaPhieuNhapNhap(id: string) {
  if (!(await getDuocNhapHang())) throw new Error("Bạn chưa được cấp quyền nhập hàng.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("xoa_phieu_nhap_nhap", { p_id: id });
  if (error) throw new Error(thongBaoLoi(error));
  lamMoiKho();
}

export async function huyPhieuNhap(id: string, lyDo: string) {
  if (!(await isOwner())) throw new Error("Chỉ chủ cửa hàng được hủy phiếu nhập.");
  if (!lyDo.trim()) throw new Error("Vui lòng nhập lý do hủy.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("huy_phieu_nhap", { p_id: id, p_ly_do: lyDo.trim() });
  if (error) throw new Error(thongBaoLoi(error));
  lamMoiKho(id);
}

export async function capNhatGiaPhieuNhap(id: string, gia: { id: string; don_gia_nhap: number | null }[]) {
  if (!(await isOwner())) throw new Error("Chỉ chủ cửa hàng được sửa giá nhập.");
  if (gia.some((item) => item.don_gia_nhap !== null && !laSoNguyenKhongAm(item.don_gia_nhap))) throw new Error("Giá nhập phải là số nguyên VND không âm.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("cap_nhat_gia_phieu_nhap", { p_id: id, p_gia: gia });
  if (error) throw new Error(thongBaoLoi(error));
  lamMoiKho(id);
  revalidatePath("/danh-sach-san-pham");
}

export async function capQuyenNhapHang(profileId: string, choPhep: boolean) {
  if (!(await isOwner())) throw new Error("Chỉ chủ cửa hàng được cấp quyền nhập hàng.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("nhan_vien_cap_quyen_nhap_hang", { p_profile_id: profileId, p_cho_phep: choPhep });
  if (error) throw new Error(thongBaoLoi(error));
  revalidatePath("/nhan-vien");
}
