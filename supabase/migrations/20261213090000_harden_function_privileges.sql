-- Migration: Siết quyền và cố định search_path theo khuyến nghị Supabase Advisor
-- Ngày: 13/12/2026
-- 1. Cố định search_path cho 4 hàm đang để mặc định (lint 0011_function_search_path_mutable).
-- 2. Thu quyền gọi trực tiếp qua RPC của các hàm trigger SECURITY DEFINER
--    (lint 0028/0029). Trigger vẫn chạy bình thường vì PostgreSQL chỉ kiểm tra
--    quyền EXECUTE lúc tạo trigger, không kiểm tra khi trigger được kích hoạt.

ALTER FUNCTION public.cap_nhat_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.tinh_thanh_tien_chi_tiet() SET search_path = public, pg_temp;
ALTER FUNCTION public.cap_nhat_tong_don_hang() SET search_path = public, pg_temp;
ALTER FUNCTION public.tao_ma_khach_hang() SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.fn_bao_ve_owner_cuoi_cung() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_gan_created_by_don_hang() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_gan_created_by_phieu_thu() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_tao_profile_khi_dang_ky() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.kiem_tra_phan_bo_phieu_thu() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.phieu_thu_tu_dong_tao_ma() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tu_dong_gan_gia_von_chi_tiet() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.xu_ly_cong_no_don_hang() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.xu_ly_xac_nhan_phieu_thu() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
