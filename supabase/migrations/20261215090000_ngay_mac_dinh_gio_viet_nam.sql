-- Ngày mặc định theo giờ Việt Nam (Asia/Ho_Chi_Minh) thay vì UTC.
-- Lỗi: database chạy múi giờ UTC nên CURRENT_DATE / to_char(now()) trong khoảng 0h–7h sáng
-- (giờ VN) trả về ngày hôm trước → đơn bán nhanh, mã đơn, mã PT-, phiếu nhập bỏ trống ngày bị lùi 1 ngày.
-- Cách sửa: lấy định nghĩa hiện tại của từng hàm và thay đúng biểu thức ngày, rồi CREATE OR REPLACE
-- (giữ nguyên quyền, owner, SECURITY DEFINER, search_path).

DO $mig$
DECLARE
  v_vn constant text := '(now() AT TIME ZONE ''Asia/Ho_Chi_Minh'')::date';
  v_sig text;
  v_old text;
  v_new text;
BEGIN
  FOREACH v_sig IN ARRAY ARRAY[
    'public.tao_ma_don_hang(date)',
    'public.tao_ma_phieu_nhap(date)',
    'public.luu_phieu_nhap(uuid,date,text,text,jsonb)',
    'public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)',
    'public.thu_tien_don_hang(uuid,numeric,text)'
  ] LOOP
    v_old := pg_get_functiondef(v_sig::regprocedure);
    v_new := regexp_replace(v_old, '\mcurrent_date\M', v_vn, 'gi');
    v_new := replace(v_new, 'to_char(now(), ''YYYYMMDD'')', 'to_char(now() AT TIME ZONE ''Asia/Ho_Chi_Minh'', ''YYYYMMDD'')');
    IF v_new = v_old THEN
      RAISE EXCEPTION 'Không tìm thấy biểu thức ngày cần sửa trong %', v_sig;
    END IF;
    EXECUTE v_new;
  END LOOP;
END
$mig$;

ALTER TABLE public.don_hang ALTER COLUMN ngay_dat SET DEFAULT ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
ALTER TABLE public.phieu_nhap ALTER COLUMN ngay_nhap SET DEFAULT ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date);
