-- Migration: Giai đoạn 5B — Phiếu nhập hàng và quyền "Được nhập hàng"
-- Ngày: 14/12/2026
-- Nghiệp vụ đã chốt 13/12/2026:
--   * Chủ shop luôn được nhập hàng; quyền "Được nhập hàng" cấp riêng từng nhân viên.
--   * Nhân viên có quyền chỉ nhập số lượng, KHÔNG thấy giá nhập; chủ shop điền/sửa giá sau.
--   * Giá nhập sản phẩm = giá của lần nhập mới nhất.
--   * Chỉ chủ shop hủy phiếu nhập đã xác nhận. Nhà cung cấp là ô chữ.
--   * Chỉ nhập cho sản phẩm đã bật quản lý tồn kho.

-- 1. Quyền nhập hàng
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS duoc_nhap_hang boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.user_profiles.duoc_nhap_hang IS 'Nhân viên được lập và xác nhận phiếu nhập hàng';

CREATE OR REPLACE FUNCTION public.fn_duoc_nhap_hang()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id = auth.uid() AND trang_thai = 'active'
                 AND (vai_tro = 'owner' OR duoc_nhap_hang));
$$;
REVOKE ALL ON FUNCTION public.fn_duoc_nhap_hang() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_duoc_nhap_hang() TO authenticated;

CREATE OR REPLACE FUNCTION public.nhan_vien_cap_quyen_nhap_hang(p_profile_id uuid, p_cho_phep boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được cấp quyền nhập hàng.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.user_profiles SET duoc_nhap_hang = coalesce(p_cho_phep, false) WHERE id = p_profile_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy nhân viên.' USING ERRCODE = 'P0002'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.nhan_vien_cap_quyen_nhap_hang(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nhan_vien_cap_quyen_nhap_hang(uuid, boolean) TO authenticated;

-- Danh sách quyền nhập hàng của nhân viên (chủ shop) — không đổi hàm nhan_vien_danh_sach
CREATE OR REPLACE FUNCTION public.nhan_vien_quyen_nhap_hang()
RETURNS TABLE(id uuid, duoc_nhap_hang boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được xem quyền nhập hàng.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT p.id, p.duoc_nhap_hang FROM public.user_profiles p;
END $$;
REVOKE ALL ON FUNCTION public.nhan_vien_quyen_nhap_hang() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nhan_vien_quyen_nhap_hang() TO authenticated;

-- 2. Bảng phiếu nhập
CREATE TABLE IF NOT EXISTS public.phieu_nhap (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ma_phieu_nhap text NOT NULL UNIQUE,
  ngay_nhap date NOT NULL DEFAULT current_date,
  nha_cung_cap text,
  ghi_chu text,
  trang_thai text NOT NULL DEFAULT 'nhap' CHECK (trang_thai IN ('nhap','da_xac_nhan','da_huy')),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  xac_nhan_boi uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  xac_nhan_luc timestamptz,
  huy_boi uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  huy_luc timestamptz,
  ly_do_huy text
);
CREATE TABLE IF NOT EXISTS public.phieu_nhap_chi_tiet (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phieu_nhap_id uuid NOT NULL REFERENCES public.phieu_nhap(id) ON DELETE CASCADE,
  san_pham_id uuid NOT NULL REFERENCES public.san_pham(id) ON DELETE RESTRICT,
  bien_the_san_pham_id uuid REFERENCES public.bien_the_san_pham(id) ON DELETE RESTRICT,
  so_luong numeric(15,2) NOT NULL CHECK (so_luong > 0),
  don_gia_nhap numeric(15,2) CHECK (don_gia_nhap IS NULL OR don_gia_nhap >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS phieu_nhap_chi_tiet_phieu_idx ON public.phieu_nhap_chi_tiet (phieu_nhap_id);
CREATE INDEX IF NOT EXISTS phieu_nhap_ngay_idx ON public.phieu_nhap (ngay_nhap DESC, created_at DESC);

ALTER TABLE public.phieu_nhap ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.phieu_nhap_chi_tiet ENABLE ROW LEVEL SECURITY;
CREATE POLICY "phieu_nhap_select_duoc_nhap" ON public.phieu_nhap FOR SELECT TO authenticated
  USING (public.fn_duoc_nhap_hang());
CREATE POLICY "phieu_nhap_chi_tiet_select_duoc_nhap" ON public.phieu_nhap_chi_tiet FOR SELECT TO authenticated
  USING (public.fn_duoc_nhap_hang());
-- Ghi chỉ qua hàm; cột giá nhập không đọc trực tiếp được (chủ shop đọc qua hàm phieu_nhap_gia)
REVOKE ALL ON public.phieu_nhap FROM anon, authenticated;
REVOKE ALL ON public.phieu_nhap_chi_tiet FROM anon, authenticated;
GRANT SELECT ON public.phieu_nhap TO authenticated;
GRANT SELECT (id, phieu_nhap_id, san_pham_id, bien_the_san_pham_id, so_luong, created_at) ON public.phieu_nhap_chi_tiet TO authenticated;

-- 3. Mã phiếu nhập THPN-YYMMDDXXX
CREATE OR REPLACE FUNCTION public.tao_ma_phieu_nhap(p_ngay date DEFAULT current_date)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_prefix text; v_last text; v_seq integer;
BEGIN
  v_prefix := 'THPN-' || to_char(coalesce(p_ngay, current_date), 'YYMMDD');
  PERFORM pg_advisory_xact_lock(hashtext(v_prefix));
  SELECT ma_phieu_nhap INTO v_last FROM public.phieu_nhap WHERE ma_phieu_nhap LIKE v_prefix || '%'
   ORDER BY ma_phieu_nhap DESC LIMIT 1;
  BEGIN
    v_seq := coalesce(substring(v_last FROM length(v_prefix) + 1)::integer, 0) + 1;
  EXCEPTION WHEN OTHERS THEN v_seq := 1;
  END;
  RETURN v_prefix || CASE WHEN v_seq < 1000 THEN lpad(v_seq::text, 3, '0') ELSE v_seq::text END;
END $$;
REVOKE ALL ON FUNCTION public.tao_ma_phieu_nhap(date) FROM PUBLIC, anon, authenticated;

-- 4. Cập nhật giá nhập sản phẩm theo lần nhập mới nhất (nội bộ)
CREATE OR REPLACE FUNCTION public.fn_cap_nhat_gia_nhap_moi_nhat(p_san_pham_id uuid, p_bien_the_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_gia numeric;
BEGIN
  SELECT ct.don_gia_nhap INTO v_gia
    FROM public.phieu_nhap_chi_tiet ct JOIN public.phieu_nhap pn ON pn.id = ct.phieu_nhap_id
   WHERE pn.trang_thai = 'da_xac_nhan' AND ct.don_gia_nhap IS NOT NULL
     AND ct.san_pham_id = p_san_pham_id AND ct.bien_the_san_pham_id IS NOT DISTINCT FROM p_bien_the_id
   ORDER BY pn.ngay_nhap DESC, pn.xac_nhan_luc DESC NULLS LAST, ct.created_at DESC
   LIMIT 1;
  IF v_gia IS NULL THEN RETURN; END IF;
  IF p_bien_the_id IS NOT NULL THEN
    UPDATE public.bien_the_san_pham SET gia_nhap = v_gia, updated_at = now() WHERE id = p_bien_the_id;
  ELSE
    UPDATE public.san_pham SET gia_nhap = v_gia, updated_at = now() WHERE id = p_san_pham_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.fn_cap_nhat_gia_nhap_moi_nhat(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- 5. Lưu phiếu nhập nháp (tạo mới hoặc sửa)
--    p_chi_tiet: [{san_pham_id, bien_the_san_pham_id, so_luong, don_gia_nhap}]
--    Nhân viên: đơn giá bị bỏ qua, giữ giá chủ shop đã điền cho cùng mặt hàng (nếu có).
CREATE OR REPLACE FUNCTION public.luu_phieu_nhap(p_id uuid, p_ngay_nhap date, p_nha_cung_cap text, p_ghi_chu text, p_chi_tiet jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_chu boolean := auth.uid() IS NULL OR public.fn_la_chu_shop();
  v_phieu public.phieu_nhap%ROWTYPE; v_cu jsonb := '[]'::jsonb; item jsonb;
  v_sp uuid; v_bt uuid; v_sl numeric; v_gia numeric;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_duoc_nhap_hang() THEN
    RAISE EXCEPTION 'Bạn chưa được cấp quyền nhập hàng.' USING ERRCODE = '42501';
  END IF;
  IF p_chi_tiet IS NULL OR jsonb_typeof(p_chi_tiet) <> 'array' OR jsonb_array_length(p_chi_tiet) = 0 THEN
    RAISE EXCEPTION 'Phiếu nhập cần ít nhất một mặt hàng.' USING ERRCODE = '22023';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.phieu_nhap (ma_phieu_nhap, ngay_nhap, nha_cung_cap, ghi_chu, created_by)
    VALUES (public.tao_ma_phieu_nhap(coalesce(p_ngay_nhap, current_date)), coalesce(p_ngay_nhap, current_date),
            nullif(btrim(p_nha_cung_cap), ''), nullif(btrim(p_ghi_chu), ''), auth.uid())
    RETURNING * INTO v_phieu;
  ELSE
    SELECT * INTO v_phieu FROM public.phieu_nhap WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy phiếu nhập.' USING ERRCODE = 'P0002'; END IF;
    IF v_phieu.trang_thai <> 'nhap' THEN
      RAISE EXCEPTION 'Chỉ sửa được phiếu nhập nháp.' USING ERRCODE = '23514';
    END IF;
    IF NOT v_chu AND v_phieu.created_by IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Bạn chỉ sửa được phiếu nhập do mình lập.' USING ERRCODE = '42501';
    END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('san_pham_id', san_pham_id, 'bien_the_san_pham_id', bien_the_san_pham_id, 'don_gia_nhap', don_gia_nhap)), '[]'::jsonb)
      INTO v_cu FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id AND don_gia_nhap IS NOT NULL;
    UPDATE public.phieu_nhap SET ngay_nhap = coalesce(p_ngay_nhap, ngay_nhap),
      nha_cung_cap = nullif(btrim(p_nha_cung_cap), ''), ghi_chu = nullif(btrim(p_ghi_chu), ''), updated_at = now()
     WHERE id = p_id RETURNING * INTO v_phieu;
    DELETE FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id;
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_chi_tiet) LOOP
    v_sp := (item ->> 'san_pham_id')::uuid;
    v_bt := nullif(item ->> 'bien_the_san_pham_id', '')::uuid;
    v_sl := (item ->> 'so_luong')::numeric;
    IF v_sl IS NULL OR v_sl <= 0 OR v_sl <> trunc(v_sl) THEN
      RAISE EXCEPTION 'Số lượng nhập phải là số nguyên lớn hơn 0.' USING ERRCODE = '22023';
    END IF;
    IF NOT public.fn_san_pham_quan_ly_kho(v_sp) THEN
      RAISE EXCEPTION 'Chỉ nhập được sản phẩm đã bật quản lý tồn kho.' USING ERRCODE = '22023';
    END IF;
    IF v_bt IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM public.bien_the_san_pham WHERE id = v_bt AND san_pham_id = v_sp) THEN
        RAISE EXCEPTION 'Biến thể không thuộc sản phẩm đã chọn.' USING ERRCODE = '22023';
      END IF;
    ELSIF EXISTS (SELECT 1 FROM public.bien_the_san_pham WHERE san_pham_id = v_sp AND trang_thai) THEN
      RAISE EXCEPTION 'Sản phẩm có biến thể, vui lòng chọn biến thể.' USING ERRCODE = '22023';
    END IF;
    IF v_chu THEN
      v_gia := nullif(item ->> 'don_gia_nhap', '')::numeric;
      IF v_gia IS NOT NULL AND (v_gia < 0 OR v_gia <> trunc(v_gia)) THEN
        RAISE EXCEPTION 'Giá nhập phải là số nguyên VND không âm.' USING ERRCODE = '22023';
      END IF;
    ELSE
      SELECT (e ->> 'don_gia_nhap')::numeric INTO v_gia FROM jsonb_array_elements(v_cu) e
       WHERE (e ->> 'san_pham_id')::uuid = v_sp AND nullif(e ->> 'bien_the_san_pham_id', '')::uuid IS NOT DISTINCT FROM v_bt LIMIT 1;
    END IF;
    IF EXISTS (SELECT 1 FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = v_phieu.id AND san_pham_id = v_sp AND bien_the_san_pham_id IS NOT DISTINCT FROM v_bt) THEN
      UPDATE public.phieu_nhap_chi_tiet SET so_luong = so_luong + v_sl, don_gia_nhap = coalesce(v_gia, don_gia_nhap)
       WHERE phieu_nhap_id = v_phieu.id AND san_pham_id = v_sp AND bien_the_san_pham_id IS NOT DISTINCT FROM v_bt;
    ELSE
      INSERT INTO public.phieu_nhap_chi_tiet (phieu_nhap_id, san_pham_id, bien_the_san_pham_id, so_luong, don_gia_nhap)
      VALUES (v_phieu.id, v_sp, v_bt, v_sl, v_gia);
    END IF;
  END LOOP;

  RETURN jsonb_build_object('id', v_phieu.id, 'ma_phieu_nhap', v_phieu.ma_phieu_nhap);
END $$;
REVOKE ALL ON FUNCTION public.luu_phieu_nhap(uuid, date, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.luu_phieu_nhap(uuid, date, text, text, jsonb) TO authenticated;

-- 6. Xác nhận phiếu nhập: cộng kho, cập nhật giá nhập mới nhất
CREATE OR REPLACE FUNCTION public.xac_nhan_phieu_nhap(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_phieu public.phieu_nhap%ROWTYPE; r record;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_duoc_nhap_hang() THEN
    RAISE EXCEPTION 'Bạn chưa được cấp quyền nhập hàng.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_phieu FROM public.phieu_nhap WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy phiếu nhập.' USING ERRCODE = 'P0002'; END IF;
  IF v_phieu.trang_thai <> 'nhap' THEN RAISE EXCEPTION 'Phiếu nhập này đã được xử lý.' USING ERRCODE = '23514'; END IF;
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() AND v_phieu.created_by IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Bạn chỉ xác nhận được phiếu nhập do mình lập.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id) THEN
    RAISE EXCEPTION 'Phiếu nhập chưa có mặt hàng.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.phieu_nhap SET trang_thai = 'da_xac_nhan', xac_nhan_boi = auth.uid(), xac_nhan_luc = now(), updated_at = now()
   WHERE id = p_id;
  FOR r IN SELECT * FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id LOOP
    PERFORM public.fn_ghi_kho(r.san_pham_id, r.bien_the_san_pham_id, r.so_luong, 'nhap_hang', NULL, p_id, v_phieu.ma_phieu_nhap, v_phieu.nha_cung_cap);
    PERFORM public.fn_cap_nhat_gia_nhap_moi_nhat(r.san_pham_id, r.bien_the_san_pham_id);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.xac_nhan_phieu_nhap(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xac_nhan_phieu_nhap(uuid) TO authenticated;

-- 7. Chủ shop điền/sửa giá nhập (phiếu nháp hoặc đã xác nhận)
--    p_gia: [{id: chi_tiet_id, don_gia_nhap}]
CREATE OR REPLACE FUNCTION public.cap_nhat_gia_phieu_nhap(p_id uuid, p_gia jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_trang_thai text; item jsonb; v_gia numeric; r record;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được sửa giá nhập.' USING ERRCODE = '42501';
  END IF;
  SELECT trang_thai INTO v_trang_thai FROM public.phieu_nhap WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy phiếu nhập.' USING ERRCODE = 'P0002'; END IF;
  IF v_trang_thai = 'da_huy' THEN RAISE EXCEPTION 'Phiếu nhập đã hủy.' USING ERRCODE = '23514'; END IF;
  IF p_gia IS NULL OR jsonb_typeof(p_gia) <> 'array' THEN RAISE EXCEPTION 'Dữ liệu giá không hợp lệ.' USING ERRCODE = '22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_gia) LOOP
    v_gia := nullif(item ->> 'don_gia_nhap', '')::numeric;
    IF v_gia IS NOT NULL AND (v_gia < 0 OR v_gia <> trunc(v_gia)) THEN
      RAISE EXCEPTION 'Giá nhập phải là số nguyên VND không âm.' USING ERRCODE = '22023';
    END IF;
    UPDATE public.phieu_nhap_chi_tiet SET don_gia_nhap = v_gia
     WHERE id = (item ->> 'id')::uuid AND phieu_nhap_id = p_id;
  END LOOP;
  UPDATE public.phieu_nhap SET updated_at = now() WHERE id = p_id;
  IF v_trang_thai = 'da_xac_nhan' THEN
    FOR r IN SELECT DISTINCT san_pham_id, bien_the_san_pham_id FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id LOOP
      PERFORM public.fn_cap_nhat_gia_nhap_moi_nhat(r.san_pham_id, r.bien_the_san_pham_id);
    END LOOP;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.cap_nhat_gia_phieu_nhap(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cap_nhat_gia_phieu_nhap(uuid, jsonb) TO authenticated;

-- 8. Chủ shop đọc giá nhập của các phiếu
CREATE OR REPLACE FUNCTION public.phieu_nhap_gia(p_ids uuid[])
RETURNS TABLE(chi_tiet_id uuid, phieu_nhap_id uuid, don_gia_nhap numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được xem giá nhập.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT ct.id, ct.phieu_nhap_id, ct.don_gia_nhap FROM public.phieu_nhap_chi_tiet ct
    WHERE ct.phieu_nhap_id = ANY(p_ids);
END $$;
REVOKE ALL ON FUNCTION public.phieu_nhap_gia(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.phieu_nhap_gia(uuid[]) TO authenticated;

-- 9. Hủy phiếu nhập (chỉ chủ shop): phiếu đã xác nhận thì trừ lại kho
CREATE OR REPLACE FUNCTION public.huy_phieu_nhap(p_id uuid, p_ly_do text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_phieu public.phieu_nhap%ROWTYPE; r record;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được hủy phiếu nhập.' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(p_ly_do), '') IS NULL THEN RAISE EXCEPTION 'Vui lòng nhập lý do hủy.' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_phieu FROM public.phieu_nhap WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy phiếu nhập.' USING ERRCODE = 'P0002'; END IF;
  IF v_phieu.trang_thai <> 'da_xac_nhan' THEN
    RAISE EXCEPTION 'Chỉ hủy được phiếu nhập đã xác nhận. Phiếu nháp hãy xóa.' USING ERRCODE = '23514';
  END IF;
  UPDATE public.phieu_nhap SET trang_thai = 'da_huy', huy_boi = auth.uid(), huy_luc = now(),
    ly_do_huy = btrim(p_ly_do), updated_at = now() WHERE id = p_id;
  FOR r IN SELECT * FROM public.phieu_nhap_chi_tiet WHERE phieu_nhap_id = p_id LOOP
    PERFORM public.fn_ghi_kho(r.san_pham_id, r.bien_the_san_pham_id, -r.so_luong, 'huy_phieu_nhap', NULL, p_id, v_phieu.ma_phieu_nhap, btrim(p_ly_do));
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.huy_phieu_nhap(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.huy_phieu_nhap(uuid, text) TO authenticated;

-- 10. Xóa phiếu nhập nháp (người lập hoặc chủ shop)
CREATE OR REPLACE FUNCTION public.xoa_phieu_nhap_nhap(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_phieu public.phieu_nhap%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_duoc_nhap_hang() THEN
    RAISE EXCEPTION 'Bạn chưa được cấp quyền nhập hàng.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_phieu FROM public.phieu_nhap WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Không tìm thấy phiếu nhập.' USING ERRCODE = 'P0002'; END IF;
  IF v_phieu.trang_thai <> 'nhap' THEN RAISE EXCEPTION 'Chỉ xóa được phiếu nhập nháp.' USING ERRCODE = '23514'; END IF;
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() AND v_phieu.created_by IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Bạn chỉ xóa được phiếu nhập do mình lập.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.phieu_nhap WHERE id = p_id;
END $$;
REVOKE ALL ON FUNCTION public.xoa_phieu_nhap_nhap(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xoa_phieu_nhap_nhap(uuid) TO authenticated;

-- 11. Tên người dùng cho các bảng kho (người lập/xác nhận/hủy) — chỉ trả họ tên
CREATE OR REPLACE FUNCTION public.ten_nguoi_dung(p_user_ids uuid[])
RETURNS TABLE(user_id uuid, ho_ten text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.user_id, p.ho_ten FROM public.user_profiles p
   WHERE p.user_id = ANY(p_user_ids) AND public.fn_la_nguoi_dung_hoat_dong();
$$;
REVOKE ALL ON FUNCTION public.ten_nguoi_dung(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ten_nguoi_dung(uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
