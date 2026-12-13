-- Migration: Chỉ chủ shop được xóa đơn hàng và hủy phiếu thu đã xác nhận; lưu người hủy phiếu
-- Ngày: 13/12/2026
-- Nhân viên vẫn chuyển đơn của mình sang "Đã hủy" (cap_nhat_trang_thai_don_hang) và quản lý phiếu nháp.

-- 1. Cột lưu vết hủy phiếu thu
ALTER TABLE public.phieu_thu
  ADD COLUMN IF NOT EXISTS huy_boi uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS huy_luc timestamptz;
COMMENT ON COLUMN public.phieu_thu.huy_boi IS 'Tài khoản đã hủy phiếu thu';
COMMENT ON COLUMN public.phieu_thu.huy_luc IS 'Thời điểm hủy phiếu thu';

-- 2. Xóa đơn hàng: chỉ chủ shop
DO $$
DECLARE v_def text; v_new text;
BEGIN
  v_def := pg_get_functiondef('public.xoa_don_hang(uuid)'::regprocedure);
  v_new := replace(v_def,
    E'-- [guard-quyen] chủ shop hoặc người tạo đơn\n  IF auth.uid() IS NOT NULL AND NOT public.fn_co_quyen_don_hang(p_don_hang_id) THEN\n    RAISE EXCEPTION ''Bạn không có quyền thao tác trên đơn hàng này.'' USING ERRCODE = ''42501'';',
    E'-- [guard-quyen] chỉ chủ shop được xóa đơn\n  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN\n    RAISE EXCEPTION ''Chỉ chủ cửa hàng được xóa đơn hàng. Nhân viên hãy chuyển đơn sang "Đã hủy".'' USING ERRCODE = ''42501'';');
  IF v_new = v_def THEN RAISE EXCEPTION 'Không tìm thấy đoạn kiểm tra quyền trong xoa_don_hang'; END IF;
  EXECUTE v_new;
END $$;

-- 3. Hủy phiếu thu: chỉ chủ shop, ghi người hủy và thời điểm
CREATE OR REPLACE FUNCTION public.huy_phieu_thu(p_phieu_thu_id uuid, p_ly_do text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE v_receipt public.phieu_thu%ROWTYPE; v_net numeric(15,2); v_nguoi_huy text;
BEGIN
  -- [guard-quyen] chỉ chủ shop được hủy phiếu thu
  IF auth.uid() IS NOT NULL AND NOT public.fn_la_chu_shop() THEN
    RAISE EXCEPTION 'Chỉ chủ cửa hàng được hủy phiếu thu đã xác nhận.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_receipt FROM public.phieu_thu WHERE id = p_phieu_thu_id FOR UPDATE;
  IF NOT FOUND OR v_receipt.trang_thai <> 'da_xac_nhan' THEN
    RAISE EXCEPTION 'Chỉ có thể hủy phiếu thu đã xác nhận.' USING ERRCODE = '23514';
  END IF;
  IF nullif(btrim(p_ly_do), '') IS NULL THEN RAISE EXCEPTION 'Vui lòng nhập lý do hủy phiếu.' USING ERRCODE = '22023'; END IF;
  SELECT ho_ten INTO v_nguoi_huy FROM public.user_profiles WHERE user_id = auth.uid();
  UPDATE public.phieu_thu SET trang_thai = 'da_huy',
    huy_boi = auth.uid(), huy_luc = now(),
    ghi_chu = concat_ws(E'\n', ghi_chu, 'Lý do hủy: ' || btrim(p_ly_do)
      || ' (' || coalesce(v_nguoi_huy, 'hệ thống') || ', '
      || to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') || ')'),
    updated_at = now()
   WHERE id = p_phieu_thu_id;
  SELECT coalesce(sum(so_tien), 0)::numeric(15,2) INTO v_net
    FROM public.giao_dich_cong_no WHERE phieu_thu_id = p_phieu_thu_id;
  IF v_net <> 0 THEN
    INSERT INTO public.giao_dich_cong_no (
      khach_hang_id, don_hang_id, phieu_thu_id, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu
    ) VALUES (v_receipt.khach_hang_id, NULL, p_phieu_thu_id, 'huy_phieu_thu', -v_net, now(),
      'Đảo giao dịch công nợ khi hủy phiếu ' || v_receipt.ma_phieu_thu);
  END IF;
END;
$function$;

NOTIFY pgrst, 'reload schema';
