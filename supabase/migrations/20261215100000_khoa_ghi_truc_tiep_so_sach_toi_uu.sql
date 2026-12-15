-- 1) Nhân viên/chủ shop KHÔNG ghi trực tiếp vào sổ công nợ, phiếu thu, phân bổ phiếu thu.
--    Mọi thay đổi đi qua RPC SECURITY DEFINER (đã kiểm tra vai trò) và trigger SECURITY DEFINER.
--    Vẫn giữ quyền XEM như cũ.
DROP POLICY IF EXISTS authenticated_manage_giao_dich_cong_no ON public.giao_dich_cong_no;
DROP POLICY IF EXISTS authenticated_insert_phieu_thu ON public.phieu_thu;
DROP POLICY IF EXISTS authenticated_update_phieu_thu ON public.phieu_thu;
DROP POLICY IF EXISTS authenticated_manage_phieu_thu_phan_bo ON public.phieu_thu_phan_bo;
DROP POLICY IF EXISTS authenticated_insert_phieu_thu_phan_bo ON public.phieu_thu_phan_bo;
DROP POLICY IF EXISTS authenticated_update_phieu_thu_phan_bo ON public.phieu_thu_phan_bo;
DROP POLICY IF EXISTS authenticated_delete_phieu_thu_phan_bo ON public.phieu_thu_phan_bo;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.giao_dich_cong_no FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.phieu_thu FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.phieu_thu_phan_bo FROM anon, authenticated;

-- TRUNCATE bỏ qua RLS: không cấp cho người dùng app ở bất kỳ bảng nào.
DO $t$
DECLARE r record;
BEGIN
  FOR r IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind = 'r' LOOP
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM anon, authenticated', r.relname);
  END LOOP;
END
$t$;

-- 2) Hiệu năng RLS: gọi auth.uid() một lần mỗi câu truy vấn thay vì mỗi dòng.
ALTER POLICY user_profiles_select_own ON public.user_profiles
  USING ((select auth.uid()) = user_id);
ALTER POLICY don_hang_select_theo_vai_tro ON public.don_hang
  USING (fn_la_chu_shop() OR ((created_by = (select auth.uid())) AND fn_la_nguoi_dung_hoat_dong()));
ALTER POLICY don_hang_update_theo_vai_tro ON public.don_hang
  USING (fn_la_chu_shop() OR ((created_by = (select auth.uid())) AND fn_la_nguoi_dung_hoat_dong()))
  WITH CHECK (fn_la_chu_shop() OR ((created_by = (select auth.uid())) AND fn_la_nguoi_dung_hoat_dong()));

-- 3) Chỉ mục cho khóa ngoại.
CREATE INDEX IF NOT EXISTS idx_don_hang_created_by ON public.don_hang (created_by);
CREATE INDEX IF NOT EXISTS idx_don_hang_chi_tiet_bien_the ON public.don_hang_chi_tiet (bien_the_san_pham_id);
CREATE INDEX IF NOT EXISTS idx_gia_nhom_bien_the ON public.gia_nhom_khach_hang (bien_the_san_pham_id);
CREATE INDEX IF NOT EXISTS idx_gia_nhom_san_pham ON public.gia_nhom_khach_hang (san_pham_id);
CREATE INDEX IF NOT EXISTS idx_giao_dich_kho_bien_the ON public.giao_dich_kho (bien_the_san_pham_id);
CREATE INDEX IF NOT EXISTS idx_khach_hang_nhom ON public.khach_hang (nhom_khach_hang_id);
CREATE INDEX IF NOT EXISTS idx_phieu_nhap_created_by ON public.phieu_nhap (created_by);
CREATE INDEX IF NOT EXISTS idx_phieu_nhap_huy_boi ON public.phieu_nhap (huy_boi);
CREATE INDEX IF NOT EXISTS idx_phieu_nhap_xac_nhan_boi ON public.phieu_nhap (xac_nhan_boi);
CREATE INDEX IF NOT EXISTS idx_phieu_nhap_ct_bien_the ON public.phieu_nhap_chi_tiet (bien_the_san_pham_id);
CREATE INDEX IF NOT EXISTS idx_phieu_nhap_ct_san_pham ON public.phieu_nhap_chi_tiet (san_pham_id);
CREATE INDEX IF NOT EXISTS idx_phieu_thu_huy_boi ON public.phieu_thu (huy_boi);
