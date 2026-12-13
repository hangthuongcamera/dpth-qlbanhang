import { createClient } from "./server";

export type MatHangKho = {
  key: string;
  sanPhamId: string;
  bienTheId: string | null;
  maSanPham: string;
  tenSanPham: string;
  sku: string;
  thuocTinh: string;
  donVi: string;
  ton: number;
  dangKinhDoanh: boolean;
};

export type GiaoDichKho = {
  id: string;
  loai: string;
  so_luong: number;
  ton_sau: number;
  don_hang_id: string | null;
  phieu_nhap_id: string | null;
  ma_tham_chieu: string | null;
  ghi_chu: string | null;
  created_by: string | null;
  created_at: string;
};

export type PhieuNhap = {
  id: string;
  ma_phieu_nhap: string;
  ngay_nhap: string;
  nha_cung_cap: string | null;
  ghi_chu: string | null;
  trang_thai: "nhap" | "da_xac_nhan" | "da_huy";
  created_by: string | null;
  created_at: string;
  xac_nhan_boi: string | null;
  xac_nhan_luc: string | null;
  huy_boi: string | null;
  huy_luc: string | null;
  ly_do_huy: string | null;
};

export type PhieuNhapDong = {
  id: string;
  san_pham_id: string;
  bien_the_san_pham_id: string | null;
  so_luong: number;
  don_gia_nhap: number | null;
  matHang: MatHangKho | null;
};

const attributeLabel = (value: Record<string, string> | null | undefined) =>
  Object.entries(value ?? {}).map(([name, item]) => `${name}: ${item}`).join(" · ");

/** Danh sách mặt hàng đang quản lý tồn kho (biến thể đang kinh doanh, hoặc sản phẩm không có biến thể). */
export async function getMatHangKho(options: { chiDangKinhDoanh?: boolean } = {}): Promise<MatHangKho[]> {
  const supabase = await createClient();
  let productQuery = supabase
    .from("san_pham")
    .select("id, ma_san_pham, ten_san_pham, don_vi_tinh, ton_kho, trang_thai")
    .eq("quan_ly_ton_kho", true)
    .order("ten_san_pham");
  if (options.chiDangKinhDoanh) productQuery = productQuery.eq("trang_thai", true);
  const { data: products, error } = await productQuery;
  if (error) throw new Error("Không thể tải danh sách tồn kho.");
  const ids = (products ?? []).map((product) => product.id);
  if (!ids.length) return [];
  const { data: variants, error: variantError } = await supabase
    .from("bien_the_san_pham")
    .select("id, san_pham_id, ma_sku, thuoc_tinh, ton_kho, trang_thai")
    .in("san_pham_id", ids)
    .eq("trang_thai", true)
    .order("ma_sku");
  if (variantError) throw new Error("Không thể tải biến thể để xem tồn kho.");
  const items: MatHangKho[] = [];
  for (const product of products ?? []) {
    const productVariants = (variants ?? []).filter((variant) => variant.san_pham_id === product.id);
    if (productVariants.length) {
      for (const variant of productVariants) {
        items.push({
          key: `variant:${variant.id}`,
          sanPhamId: product.id,
          bienTheId: variant.id,
          maSanPham: product.ma_san_pham,
          tenSanPham: product.ten_san_pham,
          sku: variant.ma_sku,
          thuocTinh: attributeLabel(variant.thuoc_tinh as Record<string, string>),
          donVi: product.don_vi_tinh,
          ton: Number(variant.ton_kho ?? 0),
          dangKinhDoanh: product.trang_thai,
        });
      }
    } else {
      items.push({
        key: `product:${product.id}`,
        sanPhamId: product.id,
        bienTheId: null,
        maSanPham: product.ma_san_pham,
        tenSanPham: product.ten_san_pham,
        sku: "",
        thuocTinh: "",
        donVi: product.don_vi_tinh,
        ton: Number(product.ton_kho ?? 0),
        dangKinhDoanh: product.trang_thai,
      });
    }
  }
  return items;
}

/** Họ tên người dùng theo user_id (cần hàm ten_nguoi_dung; thiếu thì trả về rỗng). */
export async function getTenNguoiDung(userIds: (string | null | undefined)[]): Promise<Record<string, string>> {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (!ids.length) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ten_nguoi_dung", { p_user_ids: ids });
  if (error || !data) return {};
  return Object.fromEntries((data as { user_id: string; ho_ten: string }[]).map((row) => [row.user_id, row.ho_ten]));
}

export async function getSoKho(sanPhamId: string, bienTheId: string | null, limit = 200) {
  const supabase = await createClient();
  let query = supabase
    .from("giao_dich_kho")
    .select("id, loai, so_luong, ton_sau, don_hang_id, phieu_nhap_id, ma_tham_chieu, ghi_chu, created_by, created_at")
    .eq("san_pham_id", sanPhamId)
    .order("created_at", { ascending: false })
    .limit(limit);
  query = bienTheId ? query.eq("bien_the_san_pham_id", bienTheId) : query.is("bien_the_san_pham_id", null);
  const { data, error } = await query;
  if (error) throw new Error("Không thể tải sổ kho.");
  return (data ?? []).map((row) => ({ ...row, so_luong: Number(row.so_luong), ton_sau: Number(row.ton_sau) })) as GiaoDichKho[];
}

const PHIEU_NHAP_COLUMNS = "id, ma_phieu_nhap, ngay_nhap, nha_cung_cap, ghi_chu, trang_thai, created_by, created_at, xac_nhan_boi, xac_nhan_luc, huy_boi, huy_luc, ly_do_huy";

export async function getDanhSachPhieuNhap(filter: { trangThai: string; tuKhoa: string; page: number; pageSize: number }) {
  const supabase = await createClient();
  let query = supabase.from("phieu_nhap").select(PHIEU_NHAP_COLUMNS, { count: "exact" });
  if (filter.trangThai !== "all") query = query.eq("trang_thai", filter.trangThai);
  if (filter.tuKhoa) {
    const escaped = filter.tuKhoa.replace(/[,%()]/g, "\\$&");
    query = query.or(`ma_phieu_nhap.ilike.%${escaped}%,nha_cung_cap.ilike.%${escaped}%`);
  }
  const from = (filter.page - 1) * filter.pageSize;
  const { data, error, count } = await query
    .order("ngay_nhap", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + filter.pageSize - 1);
  if (error) return { phieu: [] as PhieuNhap[], tong: 0, soLuong: {} as Record<string, { dong: number; tongSoLuong: number }>, dong: [] as { id: string; phieu_nhap_id: string; so_luong: number }[], loi: error.code === "42P01" || error.code === "PGRST205" ? "chua_co_bang" : error.message };
  const phieu = (data ?? []) as PhieuNhap[];
  const ids = phieu.map((item) => item.id);
  const soLuong: Record<string, { dong: number; tongSoLuong: number }> = {};
  let dong: { id: string; phieu_nhap_id: string; so_luong: number }[] = [];
  if (ids.length) {
    const { data: lines } = await supabase.from("phieu_nhap_chi_tiet").select("id, phieu_nhap_id, so_luong").in("phieu_nhap_id", ids);
    dong = (lines ?? []).map((line) => ({ ...line, so_luong: Number(line.so_luong) }));
    for (const line of lines ?? []) {
      const current = soLuong[line.phieu_nhap_id] ?? { dong: 0, tongSoLuong: 0 };
      soLuong[line.phieu_nhap_id] = { dong: current.dong + 1, tongSoLuong: current.tongSoLuong + Number(line.so_luong) };
    }
  }
  return { phieu, tong: count ?? 0, soLuong, dong, loi: null as string | null };
}

/** Giá nhập theo dòng phiếu — chỉ chủ shop gọi được. */
export async function getGiaPhieuNhap(ids: string[]): Promise<Record<string, number | null>> {
  if (!ids.length) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("phieu_nhap_gia", { p_ids: ids });
  if (error || !data) return {};
  return Object.fromEntries((data as { chi_tiet_id: string; don_gia_nhap: number | null }[]).map((row) => [row.chi_tiet_id, row.don_gia_nhap === null ? null : Number(row.don_gia_nhap)]));
}

export async function getPhieuNhap(id: string, layGia: boolean) {
  const supabase = await createClient();
  const { data: phieu, error } = await supabase.from("phieu_nhap").select(PHIEU_NHAP_COLUMNS).eq("id", id).maybeSingle();
  if (error || !phieu) return null;
  const { data: lines, error: lineError } = await supabase
    .from("phieu_nhap_chi_tiet")
    .select("id, san_pham_id, bien_the_san_pham_id, so_luong")
    .eq("phieu_nhap_id", id)
    .order("created_at");
  if (lineError) throw new Error("Không thể tải chi tiết phiếu nhập.");
  const gia = layGia ? await getGiaPhieuNhap([id]) : {};
  const matHang = await getMatHangTheoDong((lines ?? []).map((line) => ({ sanPhamId: line.san_pham_id, bienTheId: line.bien_the_san_pham_id })));
  const dong: PhieuNhapDong[] = (lines ?? []).map((line) => ({
    id: line.id,
    san_pham_id: line.san_pham_id,
    bien_the_san_pham_id: line.bien_the_san_pham_id,
    so_luong: Number(line.so_luong),
    don_gia_nhap: gia[line.id] ?? null,
    matHang: matHang[line.bien_the_san_pham_id ? `variant:${line.bien_the_san_pham_id}` : `product:${line.san_pham_id}`] ?? null,
  }));
  return { phieu: phieu as PhieuNhap, dong };
}

/** Thông tin mặt hàng (kể cả đã tắt quản lý kho / ngừng kinh doanh) cho các dòng phiếu. */
export async function getMatHangTheoDong(items: { sanPhamId: string; bienTheId: string | null }[]): Promise<Record<string, MatHangKho>> {
  if (!items.length) return {};
  const supabase = await createClient();
  const productIds = [...new Set(items.map((item) => item.sanPhamId))];
  const variantIds = [...new Set(items.map((item) => item.bienTheId).filter((value): value is string => Boolean(value)))];
  const [{ data: products }, { data: variants }] = await Promise.all([
    supabase.from("san_pham").select("id, ma_san_pham, ten_san_pham, don_vi_tinh, ton_kho, trang_thai").in("id", productIds),
    variantIds.length
      ? supabase.from("bien_the_san_pham").select("id, san_pham_id, ma_sku, thuoc_tinh, ton_kho").in("id", variantIds)
      : Promise.resolve({ data: [] as { id: string; san_pham_id: string; ma_sku: string; thuoc_tinh: unknown; ton_kho: number }[] }),
  ]);
  const productMap = new Map((products ?? []).map((product) => [product.id, product]));
  const result: Record<string, MatHangKho> = {};
  for (const item of items) {
    const product = productMap.get(item.sanPhamId);
    if (!product) continue;
    const variant = item.bienTheId ? (variants ?? []).find((row) => row.id === item.bienTheId) : null;
    const key = item.bienTheId ? `variant:${item.bienTheId}` : `product:${item.sanPhamId}`;
    result[key] = {
      key,
      sanPhamId: product.id,
      bienTheId: item.bienTheId,
      maSanPham: product.ma_san_pham,
      tenSanPham: product.ten_san_pham,
      sku: variant?.ma_sku ?? "",
      thuocTinh: attributeLabel((variant?.thuoc_tinh ?? null) as Record<string, string> | null),
      donVi: product.don_vi_tinh,
      ton: Number(variant ? variant.ton_kho : product.ton_kho),
      dangKinhDoanh: product.trang_thai,
    };
  }
  return result;
}
