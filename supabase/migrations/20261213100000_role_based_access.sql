-- Migration: Siết phân quyền theo vai trò ở tầng database
-- Ngày: 13/12/2026
-- Mục tiêu (khớp với những gì giao diện đang cho phép):
--   * Chỉ tài khoản có hồ sơ user_profiles đang hoạt động mới đọc/ghi dữ liệu nghiệp vụ
--     (chặn tài khoản tự đăng ký, tài khoản bị vô hiệu hóa).
--   * Nhân viên chỉ xem/sửa đơn hàng do mình tạo; chủ shop xem tất cả.
--   * Chỉ chủ shop sửa Cài đặt cửa hàng, xóa sản phẩm.
--   * Tài khoản tự đăng ký (không qua trang Nhân viên) được tạo hồ sơ ở trạng thái inactive.
-- Lệnh gọi bằng khóa máy chủ (auth.uid() IS NULL) không bị chặn ở các RPC.

-- 1. Hàm kiểm tra quyền (SECURITY DEFINER để đọc user_profiles/don_hang không vướng RLS)
CREATE OR REPLACE FUNCTION public.fn_la_nguoi_dung_hoat_dong()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id = auth.uid() AND trang_thai = 'active');
$$;

CREATE OR REPLACE FUNCTION public.fn_la_chu_shop()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id = auth.uid() AND trang_thai = 'active' AND vai_tro = 'owner');
$$;

CREATE OR REPLACE FUNCTION public.fn_co_quyen_don_hang(p_don_hang_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.fn_la_chu_shop()
      OR (public.fn_la_nguoi_dung_hoat_dong()
          AND EXISTS (SELECT 1 FROM public.don_hang WHERE id = p_don_hang_id AND created_by = auth.uid()));
$$;

REVOKE ALL ON FUNCTION public.fn_la_nguoi_dung_hoat_dong() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_la_chu_shop() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fn_co_quyen_don_hang(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_la_nguoi_dung_hoat_dong() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_la_chu_shop() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_co_quyen_don_hang(uuid) TO authenticated;

-- 2. Bảng dùng chung cho mọi tài khoản đang hoạt động: giữ nguyên lệnh của từng policy, đổi điều kiện
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT tablename, policyname, cmd FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('khach_hang','nhom_khach_hang','gia_nhom_khach_hang','loai_san_pham',
                        'san_pham','bien_the_san_pham','phieu_thu','phieu_thu_phan_bo','giao_dich_cong_no')
  LOOP
    IF r.cmd = 'INSERT' THEN
      EXECUTE format('ALTER POLICY %I ON public.%I WITH CHECK (public.fn_la_nguoi_dung_hoat_dong())', r.policyname, r.tablename);
    ELSIF r.cmd IN ('SELECT','DELETE') THEN
      EXECUTE format('ALTER POLICY %I ON public.%I USING (public.fn_la_nguoi_dung_hoat_dong())', r.policyname, r.tablename);
    ELSE
      EXECUTE format('ALTER POLICY %I ON public.%I USING (public.fn_la_nguoi_dung_hoat_dong()) WITH CHECK (public.fn_la_nguoi_dung_hoat_dong())', r.policyname, r.tablename);
    END IF;
  END LOOP;
END $$;

-- 3. Cài đặt cửa hàng: ai đang hoạt động cũng đọc được (in hóa đơn, VietQR); chỉ chủ shop sửa
DROP POLICY IF EXISTS "authenticated_manage_cai_dat_cua_hang" ON public.cai_dat_cua_hang;
CREATE POLICY "cai_dat_select_hoat_dong" ON public.cai_dat_cua_hang FOR SELECT TO authenticated USING (public.fn_la_nguoi_dung_hoat_dong());
CREATE POLICY "cai_dat_insert_chu_shop" ON public.cai_dat_cua_hang FOR INSERT TO authenticated WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "cai_dat_update_chu_shop" ON public.cai_dat_cua_hang FOR UPDATE TO authenticated USING (public.fn_la_chu_shop()) WITH CHECK (public.fn_la_chu_shop());
CREATE POLICY "cai_dat_delete_chu_shop" ON public.cai_dat_cua_hang FOR DELETE TO authenticated USING (public.fn_la_chu_shop());

-- 4. Đơn hàng: chủ shop thấy tất cả, nhân viên chỉ đơn do mình tạo
DROP POLICY IF EXISTS "authenticated_manage_don_hang" ON public.don_hang;
DROP POLICY IF EXISTS "authenticated_insert_don_hang" ON public.don_hang;
DROP POLICY IF EXISTS "authenticated_select_don_hang" ON public.don_hang;
DROP POLICY IF EXISTS "authenticated_update_don_hang" ON public.don_hang;
CREATE POLICY "don_hang_select_theo_vai_tro" ON public.don_hang FOR SELECT TO authenticated
  USING (public.fn_la_chu_shop() OR (created_by = auth.uid() AND public.fn_la_nguoi_dung_hoat_dong()));
CREATE POLICY "don_hang_insert_hoat_dong" ON public.don_hang FOR INSERT TO authenticated
  WITH CHECK (public.fn_la_nguoi_dung_hoat_dong());
CREATE POLICY "don_hang_update_theo_vai_tro" ON public.don_hang FOR UPDATE TO authenticated
  USING (public.fn_la_chu_shop() OR (created_by = auth.uid() AND public.fn_la_nguoi_dung_hoat_dong()))
  WITH CHECK (public.fn_la_chu_shop() OR (created_by = auth.uid() AND public.fn_la_nguoi_dung_hoat_dong()));
CREATE POLICY "don_hang_delete_chu_shop" ON public.don_hang FOR DELETE TO authenticated
  USING (public.fn_la_chu_shop());

-- 5. Chi tiết đơn: theo quyền của đơn cha (RLS của don_hang áp dụng trong truy vấn con)
DROP POLICY IF EXISTS "authenticated_manage_don_hang_chi_tiet" ON public.don_hang_chi_tiet;
DROP POLICY IF EXISTS "authenticated_delete_don_hang_chi_tiet" ON public.don_hang_chi_tiet;
DROP POLICY IF EXISTS "authenticated_insert_don_hang_chi_tiet" ON public.don_hang_chi_tiet;
DROP POLICY IF EXISTS "authenticated_select_don_hang_chi_tiet" ON public.don_hang_chi_tiet;
DROP POLICY IF EXISTS "authenticated_update_don_hang_chi_tiet" ON public.don_hang_chi_tiet;
CREATE POLICY "don_hang_chi_tiet_theo_don" ON public.don_hang_chi_tiet FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.don_hang d WHERE d.id = don_hang_id))
  WITH CHECK (EXISTS (SELECT 1 FROM public.don_hang d WHERE d.id = don_hang_id));

-- 6. Tài khoản tự đăng ký: hồ sơ tạo ở trạng thái inactive (trang Nhân viên vẫn kích hoạt qua nhan_vien_tao_ho_so)
CREATE OR REPLACE FUNCTION public.fn_tao_profile_khi_dang_ky()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $function$
DECLARE v_vai_tro text; v_trang_thai text := 'inactive'; v_ho_ten text; v_base text; v_username text; v_n integer := 1;
BEGIN
  IF lower(NEW.email) = 'admin@dongphucthanhhang.com' OR NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE vai_tro = 'owner') THEN
    v_vai_tro := 'owner'; v_trang_thai := 'active';
  ELSE
    v_vai_tro := 'staff';
  END IF;
  v_ho_ten := coalesce(NEW.raw_user_meta_data->>'ho_ten', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1), 'Người dùng');
  v_base := left(lower(regexp_replace(coalesce(NEW.raw_user_meta_data->>'ten_dang_nhap', split_part(NEW.email, '@', 1), 'nhanvien'), '[^a-z0-9._-]', '', 'g')), 24);
  IF v_base !~ '^[a-z0-9]' THEN v_base := 'nv' || v_base; END IF;
  IF length(v_base) < 3 THEN v_base := 'nvx'; END IF;
  v_username := v_base;
  WHILE EXISTS (SELECT 1 FROM public.user_profiles WHERE lower(ten_dang_nhap) = v_username) LOOP
    v_username := left(v_base, 27) || v_n::text; v_n := v_n + 1;
  END LOOP;
  INSERT INTO public.user_profiles(user_id, ho_ten, vai_tro, trang_thai, ten_dang_nhap, email, auth_email)
  VALUES (NEW.id, v_ho_ten, v_vai_tro, v_trang_thai, v_username, nullif(NEW.raw_user_meta_data->>'email_lien_he',''), NEW.email)
  ON CONFLICT (user_id) DO UPDATE SET ho_ten=EXCLUDED.ho_ten, vai_tro=EXCLUDED.vai_tro, ten_dang_nhap=EXCLUDED.ten_dang_nhap, email=EXCLUDED.email, auth_email=EXCLUDED.auth_email;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.fn_tao_profile_khi_dang_ky() FROM PUBLIC, anon, authenticated;

-- 7. Chèn kiểm tra quyền vào đầu các RPC nghiệp vụ SECURITY DEFINER (bỏ qua khi gọi bằng khóa máy chủ)
DO $$
DECLARE
  r record; v_def text; v_guard text; v_new text;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef AND p.prolang = (SELECT oid FROM pg_language WHERE lanname = 'plpgsql')
      AND p.proname IN ('cap_nhat_don_hang','cap_nhat_loai_san_pham','cap_nhat_phieu_thu_nhap','cap_nhat_trang_thai_don_hang',
                        'huy_phieu_thu','phan_bo_so_du_phieu_thu','tao_don_hang_voi_chi_tiet','tao_loai_san_pham',
                        'tao_ma_don_hang','tao_phieu_thu_doc_lap','thu_tien_don_hang','tinh_tong_don_hang',
                        'xac_nhan_phieu_thu','xoa_don_hang','xoa_loai_san_pham','xoa_phieu_thu_nhap','xoa_san_pham')
  LOOP
    v_def := pg_get_functiondef(r.oid);
    CONTINUE WHEN position('[guard-quyen]' in v_def) > 0;
    IF r.proname IN ('cap_nhat_don_hang','cap_nhat_trang_thai_don_hang','thu_tien_don_hang','xoa_don_hang') THEN
      v_guard := E'\n  -- [guard-quyen] chủ shop hoặc người tạo đơn\n  IF auth.uid() IS NOT NULL AND NOT public.fn_co_quyen_don_hang(p_don_hang_id) THEN\n    RAISE EXCEPTION ''Bạn không có quyền thao tác trên đơn hàng này.'' USING ERRCODE = ''42501'';\n  END IF;';
    ELSIF r.proname = 'xoa_san_pham' THEN
      v_guard := E'\n  -- [guard-quyen] chỉ chủ shop\n  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN\n    RAISE EXCEPTION ''Chỉ chủ cửa hàng được xóa sản phẩm.'' USING ERRCODE = ''42501'';\n  END IF;';
    ELSE
      v_guard := E'\n  -- [guard-quyen] tài khoản đang hoạt động\n  IF auth.uid() IS NOT NULL AND NOT public.fn_la_nguoi_dung_hoat_dong() THEN\n    RAISE EXCEPTION ''Tài khoản không có quyền thực hiện.'' USING ERRCODE = ''42501'';\n  END IF;';
    END IF;
    v_new := regexp_replace(v_def, '(\$function\$.*?\mBEGIN\M)', '\1' || replace(v_guard, '\', '\\'), 'i');
    IF v_new = v_def THEN
      RAISE EXCEPTION 'Không chèn được kiểm tra quyền vào hàm %', r.proname;
    END IF;
    EXECUTE v_new;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
