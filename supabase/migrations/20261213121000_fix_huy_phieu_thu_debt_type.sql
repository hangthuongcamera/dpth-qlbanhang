-- Migration: Sửa lỗi không hủy được phiếu thu đã xác nhận
-- Ngày: 13/12/2026
-- Hàm huy_phieu_thu ghi giao dịch đảo công nợ loại 'huy_phieu_thu' nhưng ràng buộc bảng
-- giao_dich_cong_no chưa có loại này → mọi lần hủy phiếu đã phân bổ đều lỗi.
-- Giao diện sổ công nợ đã có nhãn "Đảo giao dịch khi hủy phiếu thu" cho loại này.
-- v_cong_no_khach_hang cộng mọi loại; v_cong_no_don_hang chỉ cộng loại bán hàng/điều chỉnh → không ảnh hưởng.

ALTER TABLE public.giao_dich_cong_no DROP CONSTRAINT IF EXISTS giao_dich_cong_no_loai_giao_dich_check;
ALTER TABLE public.giao_dich_cong_no ADD CONSTRAINT giao_dich_cong_no_loai_giao_dich_check
  CHECK (loai_giao_dich = ANY (ARRAY['ban_hang'::text, 'huy_ban_hang'::text, 'thanh_toan'::text,
    'dieu_chinh_tang'::text, 'dieu_chinh_giam'::text, 'huy_phieu_thu'::text]));
