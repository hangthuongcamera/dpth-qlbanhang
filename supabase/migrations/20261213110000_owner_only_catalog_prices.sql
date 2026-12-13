-- Migration: Chỉ chủ shop được thêm/sửa sản phẩm, biến thể và bảng giá nhóm
-- Ngày: 13/12/2026
-- Nhân viên vẫn ĐỌC được (cần cho tạo đơn, tính giá nhóm, giá vốn), nhưng mọi thao tác ghi bị chặn.
-- Xóa sản phẩm đã chỉ cho chủ shop qua RPC xoa_san_pham (migration 20261213100000).

-- Sản phẩm
DROP POLICY IF EXISTS "authenticated_insert_san_pham" ON public.san_pham;
DROP POLICY IF EXISTS "authenticated_update_san_pham" ON public.san_pham;
CREATE POLICY "san_pham_insert_chu_shop" ON public.san_pham FOR INSERT TO authenticated
  WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "san_pham_update_chu_shop" ON public.san_pham FOR UPDATE TO authenticated
  USING (public.fn_la_chu_shop()) WITH CHECK (public.fn_la_chu_shop());

-- Biến thể sản phẩm
DROP POLICY IF EXISTS "Authenticated users can manage product variants" ON public.bien_the_san_pham;
CREATE POLICY "bien_the_select_hoat_dong" ON public.bien_the_san_pham FOR SELECT TO authenticated
  USING (public.fn_la_nguoi_dung_hoat_dong());
CREATE POLICY "bien_the_insert_chu_shop" ON public.bien_the_san_pham FOR INSERT TO authenticated
  WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "bien_the_update_chu_shop" ON public.bien_the_san_pham FOR UPDATE TO authenticated
  USING (public.fn_la_chu_shop()) WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "bien_the_delete_chu_shop" ON public.bien_the_san_pham FOR DELETE TO authenticated
  USING (public.fn_la_chu_shop());

-- Bảng giá nhóm khách hàng
DROP POLICY IF EXISTS "authenticated_manage_gia_nhom_khach_hang" ON public.gia_nhom_khach_hang;
CREATE POLICY "gia_nhom_select_hoat_dong" ON public.gia_nhom_khach_hang FOR SELECT TO authenticated
  USING (public.fn_la_nguoi_dung_hoat_dong());
CREATE POLICY "gia_nhom_insert_chu_shop" ON public.gia_nhom_khach_hang FOR INSERT TO authenticated
  WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "gia_nhom_update_chu_shop" ON public.gia_nhom_khach_hang FOR UPDATE TO authenticated
  USING (public.fn_la_chu_shop()) WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "gia_nhom_delete_chu_shop" ON public.gia_nhom_khach_hang FOR DELETE TO authenticated
  USING (public.fn_la_chu_shop());

NOTIFY pgrst, 'reload schema';
