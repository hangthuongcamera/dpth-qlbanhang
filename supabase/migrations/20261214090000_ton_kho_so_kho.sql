-- Migration: Giai đoạn 5A — Tồn kho, sổ kho, trừ/hoàn kho theo đơn, kiểm kê
-- Ngày: 14/12/2026
-- Nghiệp vụ đã chốt 13/12/2026:
--   * Bật/tắt "Quản lý tồn kho" theo từng sản phẩm; áp dụng cả Bán nhanh và Đơn đặt hàng.
--   * Trừ kho lúc tạo đơn; sửa đơn điều chỉnh theo chênh lệch; hủy/xóa đơn hoàn kho; hoàn thành không đổi.
--   * Hết tồn vẫn cho bán (tồn được âm).
--   * Chỉ chủ shop kiểm kê. Mọi thay đổi tồn đều ghi vào sổ kho giao_dich_kho.
-- Mặc định mọi sản phẩm tắt quản lý kho → không ảnh hưởng dữ liệu và luồng bán hiện tại.

-- 1. Cột mới
ALTER TABLE public.san_pham
  ADD COLUMN IF NOT EXISTS quan_ly_ton_kho boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ton_kho numeric(15,2) NOT NULL DEFAULT 0;
ALTER TABLE public.bien_the_san_pham
  ADD COLUMN IF NOT EXISTS ton_kho numeric(15,2) NOT NULL DEFAULT 0;
ALTER TABLE public.don_hang_chi_tiet
  ADD COLUMN IF NOT EXISTS da_tru_kho boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.san_pham.quan_ly_ton_kho IS 'Bật thì bán hàng sẽ trừ tồn kho';
COMMENT ON COLUMN public.san_pham.ton_kho IS 'Tồn kho của sản phẩm không có biến thể';
COMMENT ON COLUMN public.bien_the_san_pham.ton_kho IS 'Tồn kho của biến thể';
COMMENT ON COLUMN public.don_hang_chi_tiet.da_tru_kho IS 'Dòng đơn đã trừ kho (để hoàn đúng khi sửa/hủy/xóa)';

-- 2. Sổ kho
CREATE TABLE IF NOT EXISTS public.giao_dich_kho (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  san_pham_id uuid NOT NULL REFERENCES public.san_pham(id) ON DELETE CASCADE,
  bien_the_san_pham_id uuid REFERENCES public.bien_the_san_pham(id) ON DELETE CASCADE,
  loai text NOT NULL CHECK (loai IN ('ban_hang','sua_don','hoan_kho','huy_don','kiem_ke','nhap_hang','huy_phieu_nhap')),
  so_luong numeric(15,2) NOT NULL CHECK (so_luong <> 0),
  ton_sau numeric(15,2) NOT NULL,
  don_hang_id uuid,
  phieu_nhap_id uuid,
  ma_tham_chieu text,
  ghi_chu text,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS giao_dich_kho_hang_idx ON public.giao_dich_kho (san_pham_id, bien_the_san_pham_id, created_at DESC);
CREATE INDEX IF NOT EXISTS giao_dich_kho_don_hang_idx ON public.giao_dich_kho (don_hang_id);
ALTER TABLE public.giao_dich_kho ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "giao_dich_kho_select_hoat_dong" ON public.giao_dich_kho;
CREATE POLICY "giao_dich_kho_select_hoat_dong" ON public.giao_dich_kho FOR SELECT TO authenticated
  USING (public.fn_la_nguoi_dung_hoat_dong());
REVOKE ALL ON public.giao_dich_kho FROM anon, authenticated;
GRANT SELECT ON public.giao_dich_kho TO authenticated;

-- 3. Chặn sửa trực tiếp cột tồn kho (chỉ đổi qua sổ kho)
CREATE OR REPLACE FUNCTION public.fn_bao_ve_ton_kho()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF coalesce(current_setting('thanhhang.ghi_kho', true), '') <> 'on' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.ton_kho := 0;
    ELSIF NEW.ton_kho IS DISTINCT FROM OLD.ton_kho THEN
      NEW.ton_kho := OLD.ton_kho;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_bao_ve_ton_kho ON public.san_pham;
CREATE TRIGGER trg_bao_ve_ton_kho BEFORE INSERT OR UPDATE ON public.san_pham
  FOR EACH ROW EXECUTE FUNCTION public.fn_bao_ve_ton_kho();
DROP TRIGGER IF EXISTS trg_bao_ve_ton_kho ON public.bien_the_san_pham;
CREATE TRIGGER trg_bao_ve_ton_kho BEFORE INSERT OR UPDATE ON public.bien_the_san_pham
  FOR EACH ROW EXECUTE FUNCTION public.fn_bao_ve_ton_kho();
REVOKE EXECUTE ON FUNCTION public.fn_bao_ve_ton_kho() FROM PUBLIC, anon, authenticated;

-- 4. Ghi một dòng sổ kho và cập nhật tồn (dùng nội bộ)
CREATE OR REPLACE FUNCTION public.fn_ghi_kho(
  p_san_pham_id uuid, p_bien_the_id uuid, p_so_luong numeric, p_loai text,
  p_don_hang_id uuid DEFAULT NULL, p_phieu_nhap_id uuid DEFAULT NULL,
  p_ma_tham_chieu text DEFAULT NULL, p_ghi_chu text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ton numeric(15,2);
BEGIN
  IF coalesce(p_so_luong, 0) = 0 THEN RETURN NULL; END IF;
  PERFORM set_config('thanhhang.ghi_kho', 'on', true);
  IF p_bien_the_id IS NOT NULL THEN
    UPDATE public.bien_the_san_pham SET ton_kho = ton_kho + p_so_luong
     WHERE id = p_bien_the_id RETURNING ton_kho INTO v_ton;
  ELSE
    UPDATE public.san_pham SET ton_kho = ton_kho + p_so_luong
     WHERE id = p_san_pham_id RETURNING ton_kho INTO v_ton;
  END IF;
  PERFORM set_config('thanhhang.ghi_kho', 'off', true);
  IF v_ton IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy sản phẩm để ghi sổ kho.' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.giao_dich_kho (san_pham_id, bien_the_san_pham_id, loai, so_luong, ton_sau,
    don_hang_id, phieu_nhap_id, ma_tham_chieu, ghi_chu)
  VALUES (p_san_pham_id, p_bien_the_id, p_loai, p_so_luong, v_ton,
    p_don_hang_id, p_phieu_nhap_id, p_ma_tham_chieu, p_ghi_chu);
  RETURN v_ton;
END $$;
REVOKE EXECUTE ON FUNCTION public.fn_ghi_kho(uuid, uuid, numeric, text, uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_san_pham_quan_ly_kho(p_san_pham_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT quan_ly_ton_kho FROM public.san_pham WHERE id = p_san_pham_id), false);
$$;
REVOKE EXECUTE ON FUNCTION public.fn_san_pham_quan_ly_kho(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fn_san_pham_quan_ly_kho(uuid) TO authenticated;

-- 5. Trừ/hoàn kho theo dòng đơn
CREATE OR REPLACE FUNCTION public.fn_kho_theo_chi_tiet_don()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_ma text; v_trang_thai text; v_cung_hang boolean;
BEGIN
  SELECT ma_don_hang, trang_thai INTO v_ma, v_trang_thai
    FROM public.don_hang WHERE id = coalesce(NEW.don_hang_id, OLD.don_hang_id);

  IF TG_OP = 'INSERT' THEN
    NEW.da_tru_kho := public.fn_san_pham_quan_ly_kho(NEW.san_pham_id) AND coalesce(v_trang_thai, '') <> 'da_huy';
    IF NEW.da_tru_kho THEN
      PERFORM public.fn_ghi_kho(NEW.san_pham_id, NEW.bien_the_san_pham_id, -NEW.so_luong, 'ban_hang', NEW.don_hang_id, NULL, v_ma, NULL);
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NOT OLD.da_tru_kho THEN
      NEW.da_tru_kho := false;
      RETURN NEW;
    END IF;
    v_cung_hang := NEW.san_pham_id = OLD.san_pham_id AND NEW.bien_the_san_pham_id IS NOT DISTINCT FROM OLD.bien_the_san_pham_id;
    IF v_cung_hang THEN
      NEW.da_tru_kho := true;
      IF NEW.so_luong <> OLD.so_luong THEN
        PERFORM public.fn_ghi_kho(NEW.san_pham_id, NEW.bien_the_san_pham_id, OLD.so_luong - NEW.so_luong, 'sua_don', NEW.don_hang_id, NULL, v_ma, 'Sửa số lượng trên đơn');
      END IF;
    ELSE
      PERFORM public.fn_ghi_kho(OLD.san_pham_id, OLD.bien_the_san_pham_id, OLD.so_luong, 'sua_don', OLD.don_hang_id, NULL, v_ma, 'Đổi mặt hàng trên đơn');
      NEW.da_tru_kho := public.fn_san_pham_quan_ly_kho(NEW.san_pham_id);
      IF NEW.da_tru_kho THEN
        PERFORM public.fn_ghi_kho(NEW.san_pham_id, NEW.bien_the_san_pham_id, -NEW.so_luong, 'sua_don', NEW.don_hang_id, NULL, v_ma, 'Đổi mặt hàng trên đơn');
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- DELETE: bỏ dòng khỏi đơn hoặc xóa đơn. Đơn đã hủy thì đã hoàn kho lúc hủy.
  IF OLD.da_tru_kho AND coalesce(v_trang_thai, '') <> 'da_huy' THEN
    PERFORM public.fn_ghi_kho(OLD.san_pham_id, OLD.bien_the_san_pham_id, OLD.so_luong, 'hoan_kho', OLD.don_hang_id, NULL, v_ma, NULL);
  END IF;
  RETURN OLD;
END $$;
REVOKE EXECUTE ON FUNCTION public.fn_kho_theo_chi_tiet_don() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_kho_theo_chi_tiet_don ON public.don_hang_chi_tiet;
CREATE TRIGGER trg_kho_theo_chi_tiet_don BEFORE INSERT OR UPDATE OR DELETE ON public.don_hang_chi_tiet
  FOR EACH ROW EXECUTE FUNCTION public.fn_kho_theo_chi_tiet_don();

-- 6. Hủy đơn → hoàn kho
CREATE OR REPLACE FUNCTION public.fn_kho_khi_huy_don()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r record;
BEGIN
  FOR r IN SELECT san_pham_id, bien_the_san_pham_id, so_luong FROM public.don_hang_chi_tiet
            WHERE don_hang_id = NEW.id AND da_tru_kho LOOP
    PERFORM public.fn_ghi_kho(r.san_pham_id, r.bien_the_san_pham_id, r.so_luong, 'huy_don', NEW.id, NULL, NEW.ma_don_hang, NULL);
  END LOOP;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.fn_kho_khi_huy_don() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_kho_khi_huy_don ON public.don_hang;
CREATE TRIGGER trg_kho_khi_huy_don AFTER UPDATE OF trang_thai ON public.don_hang
  FOR EACH ROW WHEN (NEW.trang_thai = 'da_huy' AND OLD.trang_thai IS DISTINCT FROM 'da_huy')
  EXECUTE FUNCTION public.fn_kho_khi_huy_don();

-- 7. Kiểm kê (chỉ chủ shop): đặt tồn về số thực tế, ghi chênh lệch vào sổ kho
CREATE OR REPLACE FUNCTION public.kiem_ke_ton_kho(p_chi_tiet jsonb, p_ghi_chu text DEFAULT NULL)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE item jsonb; v_sp uuid; v_bt uuid; v_thuc_te numeric; v_ton numeric; v_dem integer := 0; v_ma text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được kiểm kê tồn kho.' USING ERRCODE = '42501';
  END IF;
  IF p_chi_tiet IS NULL OR jsonb_typeof(p_chi_tiet) <> 'array' OR jsonb_array_length(p_chi_tiet) = 0 THEN
    RAISE EXCEPTION 'Chưa có mặt hàng nào để kiểm kê.' USING ERRCODE = '22023';
  END IF;
  v_ma := 'KK-' || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYMMDD-HH24MI');
  FOR item IN SELECT value FROM jsonb_array_elements(p_chi_tiet) LOOP
    v_sp := (item ->> 'san_pham_id')::uuid;
    v_bt := nullif(item ->> 'bien_the_san_pham_id', '')::uuid;
    v_thuc_te := (item ->> 'ton_thuc_te')::numeric;
    IF v_thuc_te IS NULL OR v_thuc_te < 0 OR v_thuc_te <> trunc(v_thuc_te) THEN
      RAISE EXCEPTION 'Số tồn thực tế phải là số nguyên không âm.' USING ERRCODE = '22023';
    END IF;
    IF NOT public.fn_san_pham_quan_ly_kho(v_sp) THEN
      RAISE EXCEPTION 'Sản phẩm chưa bật quản lý tồn kho.' USING ERRCODE = '22023';
    END IF;
    IF v_bt IS NOT NULL THEN
      SELECT ton_kho INTO v_ton FROM public.bien_the_san_pham WHERE id = v_bt AND san_pham_id = v_sp FOR UPDATE;
    ELSE
      IF EXISTS (SELECT 1 FROM public.bien_the_san_pham WHERE san_pham_id = v_sp AND trang_thai) THEN
        RAISE EXCEPTION 'Sản phẩm có biến thể, vui lòng kiểm kê theo từng biến thể.' USING ERRCODE = '22023';
      END IF;
      SELECT ton_kho INTO v_ton FROM public.san_pham WHERE id = v_sp FOR UPDATE;
    END IF;
    IF v_ton IS NULL THEN RAISE EXCEPTION 'Không tìm thấy mặt hàng kiểm kê.' USING ERRCODE = 'P0002'; END IF;
    IF v_thuc_te <> v_ton THEN
      PERFORM public.fn_ghi_kho(v_sp, v_bt, v_thuc_te - v_ton, 'kiem_ke', NULL, NULL, v_ma, nullif(btrim(p_ghi_chu), ''));
      v_dem := v_dem + 1;
    END IF;
  END LOOP;
  RETURN v_dem;
END $$;
REVOKE EXECUTE ON FUNCTION public.kiem_ke_ton_kho(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kiem_ke_ton_kho(jsonb, text) TO authenticated;

-- 8. Lưu sản phẩm: nhận thêm cờ quan_ly_ton_kho (giữ nguyên tồn kho)
CREATE OR REPLACE FUNCTION public.luu_san_pham(p_san_pham_id uuid, p_san_pham jsonb, p_bien_the jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  product_id uuid;
  variant jsonb;
  variant_id uuid;
  variant_attributes jsonb;
  sku text;
BEGIN
  IF coalesce(jsonb_typeof(p_bien_the), '') <> 'array' THEN
    RAISE EXCEPTION 'Product variants must be a JSON array.';
  END IF;

  IF p_san_pham_id IS NULL THEN
    INSERT INTO public.san_pham (
      ma_san_pham, ten_san_pham, loai_san_pham_id, don_vi_tinh,
      gia_ban, gia_nhap, mo_ta, trang_thai, quan_ly_ton_kho
    ) VALUES (
      btrim(p_san_pham ->> 'ma_san_pham'),
      btrim(p_san_pham ->> 'ten_san_pham'),
      (p_san_pham ->> 'loai_san_pham_id')::uuid,
      coalesce(nullif(btrim(p_san_pham ->> 'don_vi_tinh'), ''), 'cai'),
      coalesce((p_san_pham ->> 'gia_ban')::numeric, 0),
      coalesce((p_san_pham ->> 'gia_nhap')::numeric, 0),
      nullif(btrim(p_san_pham ->> 'mo_ta'), ''),
      coalesce((p_san_pham ->> 'trang_thai')::boolean, true),
      coalesce((p_san_pham ->> 'quan_ly_ton_kho')::boolean, false)
    ) RETURNING id INTO product_id;
  ELSE
    UPDATE public.san_pham
       SET ma_san_pham = coalesce(nullif(btrim(p_san_pham ->> 'ma_san_pham'), ''), ma_san_pham),
           ten_san_pham = btrim(p_san_pham ->> 'ten_san_pham'),
           loai_san_pham_id = (p_san_pham ->> 'loai_san_pham_id')::uuid,
           don_vi_tinh = coalesce(nullif(btrim(p_san_pham ->> 'don_vi_tinh'), ''), 'cai'),
           gia_ban = coalesce((p_san_pham ->> 'gia_ban')::numeric, gia_ban),
           gia_nhap = coalesce((p_san_pham ->> 'gia_nhap')::numeric, gia_nhap),
           mo_ta = nullif(btrim(p_san_pham ->> 'mo_ta'), ''),
           trang_thai = coalesce((p_san_pham ->> 'trang_thai')::boolean, true),
           quan_ly_ton_kho = coalesce((p_san_pham ->> 'quan_ly_ton_kho')::boolean, quan_ly_ton_kho),
           updated_at = now()
     WHERE id = p_san_pham_id
     RETURNING id INTO product_id;

    IF product_id IS NULL THEN
      RAISE EXCEPTION 'Product not found.';
    END IF;

    UPDATE public.bien_the_san_pham
       SET trang_thai = false, updated_at = now()
     WHERE san_pham_id = product_id;
  END IF;

  FOR variant IN SELECT value FROM jsonb_array_elements(p_bien_the)
  LOOP
    variant_id := nullif(variant ->> 'id', '')::uuid;
    sku := nullif(btrim(variant ->> 'ma_sku'), '');
    variant_attributes := coalesce(variant -> 'thuoc_tinh', '{}'::jsonb);

    IF jsonb_typeof(variant_attributes) <> 'object' THEN
      RAISE EXCEPTION 'Variant attributes must be a JSON object.';
    END IF;

    IF variant_id IS NOT NULL THEN
      UPDATE public.bien_the_san_pham
         SET ma_sku = coalesce(sku, ma_sku),
             thuoc_tinh = variant_attributes,
             gia_ban = (variant ->> 'gia_ban')::numeric,
             gia_nhap = (variant ->> 'gia_nhap')::numeric,
             trang_thai = coalesce((variant ->> 'trang_thai')::boolean, true),
             updated_at = now()
       WHERE id = variant_id AND san_pham_id = product_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product variant not found.';
      END IF;
    ELSE
      INSERT INTO public.bien_the_san_pham (
        san_pham_id, ma_sku, thuoc_tinh, gia_ban, gia_nhap, trang_thai
      ) VALUES (
        product_id,
        coalesce(sku, 'SKU-' || lpad(nextval('public.ma_sku_bien_the_seq'::regclass)::text, 6, '0')),
        variant_attributes,
        (variant ->> 'gia_ban')::numeric,
        (variant ->> 'gia_nhap')::numeric,
        coalesce((variant ->> 'trang_thai')::boolean, true)
      );
    END IF;
  END LOOP;

  RETURN product_id;
END;
$function$;

NOTIFY pgrst, 'reload schema';
