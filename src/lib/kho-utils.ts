/** Tiện ích dùng chung (máy chủ và trình duyệt) cho phân hệ kho. */

export const LOAI_GIAO_DICH_KHO: Record<string, string> = {
  ban_hang: "Bán hàng",
  sua_don: "Sửa đơn",
  hoan_kho: "Hoàn kho (bỏ khỏi đơn / xóa đơn)",
  huy_don: "Hủy đơn",
  kiem_ke: "Kiểm kê",
  nhap_hang: "Nhập hàng",
  huy_phieu_nhap: "Hủy phiếu nhập",
};

export const TRANG_THAI_PHIEU_NHAP: Record<string, string> = {
  nhap: "Nháp",
  da_xac_nhan: "Đã xác nhận",
  da_huy: "Đã hủy",
};

export const trangThaiPhieuNhapClass = (value: string) =>
  value === "da_xac_nhan" ? "bg-emerald-50 text-emerald-700" : value === "da_huy" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700";

export const soKhoHref = (item: { sanPhamId: string; bienTheId: string | null }) =>
  `/ton-kho/so-kho?sp=${item.sanPhamId}${item.bienTheId ? `&bt=${item.bienTheId}` : ""}`;

export const tonClass = (ton: number) => (ton < 0 ? "text-red-600" : ton === 0 ? "text-amber-600" : "text-slate-900");

export const normalizeKho = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi").trim();

export const dateTimeLabel = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const dateLabel = (value: string | null | undefined) => {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const homNayVN = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
