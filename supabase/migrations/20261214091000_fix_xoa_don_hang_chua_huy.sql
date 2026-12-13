-- Migration: Sửa lỗi không xóa được đơn chưa hủy (lỗi có từ trước)
-- Ngày: 14/12/2026
-- xoa_don_hang xóa giao dịch công nợ rồi xóa dòng đơn; trigger cap_nhat_tong_don_hang tính lại tổng = 0
-- và xu_ly_cong_no_don_hang ghi thêm giao dịch điều chỉnh → DELETE don_hang vi phạm khóa ngoại
-- giao_dich_cong_no_don_hang_id_fkey. Sửa: bật cờ bỏ qua tính lại tổng trước khi xóa dòng đơn.

DO $$
DECLARE v_def text; v_new text;
BEGIN
  v_def := pg_get_functiondef('public.xoa_don_hang(uuid)'::regprocedure);
  IF position('skip_order_detail_recalc' in v_def) > 0 THEN RETURN; END IF;
  v_new := replace(v_def,
    '-- 5. Delete debt transactions in giao_dich_cong_no associated with this order',
    E'-- 5a. Không tính lại tổng đơn khi xóa dòng (tránh sinh giao dịch công nợ mới)\r\n  PERFORM set_config(''thanhhang.skip_order_detail_recalc'', ''on'', true);\r\n\r\n  -- 5. Delete debt transactions in giao_dich_cong_no associated with this order');
  v_new := replace(v_new,
    E'DELETE FROM public.don_hang WHERE id = p_don_hang_id;',
    E'DELETE FROM public.don_hang WHERE id = p_don_hang_id;\r\n  PERFORM set_config(''thanhhang.skip_order_detail_recalc'', ''off'', true);');
  IF v_new = v_def OR position('skip_order_detail_recalc'', ''off''' in v_new) = 0 THEN
    RAISE EXCEPTION 'Không sửa được hàm xoa_don_hang';
  END IF;
  EXECUTE v_new;
END $$;
