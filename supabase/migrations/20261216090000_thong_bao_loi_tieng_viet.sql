-- Thông báo lỗi của database hiển thị cho người dùng: chuyển sang tiếng Việt có dấu,
-- hiện mã đơn thay vì UUID, định dạng tiền dùng dấu chấm (50.000 ₫).
-- Cách làm: lấy định nghĩa hiện tại của từng hàm, thay đúng chuỗi, CREATE OR REPLACE
-- (giữ nguyên quyền, owner, SECURITY DEFINER, search_path). Mỗi chuỗi phải tìm thấy, nếu không thì dừng.
-- Giữ nguyên mã 'CATEGORY_IN_USE' vì app đang dựa vào mã này.

DO $mig$
DECLARE
  r record;
  v_old text;
  v_new text;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('public.cap_nhat_loai_san_pham(uuid,text,text,boolean)', 'Authentication required.', 'Vui lòng đăng nhập lại.'),
    ('public.cap_nhat_loai_san_pham(uuid,text,text,boolean)', 'Category not found.', 'Không tìm thấy loại sản phẩm.'),
    ('public.cap_nhat_loai_san_pham(uuid,text,text,boolean)', 'Category ID is required.', 'Thiếu loại sản phẩm cần sửa.'),
    ('public.tao_loai_san_pham(text,text)', 'Authentication required.', 'Vui lòng đăng nhập lại.'),
    ('public.xoa_loai_san_pham(uuid)', 'Authentication required.', 'Vui lòng đăng nhập lại.'),
    ('public.xoa_loai_san_pham(uuid)', 'Category not found.', 'Không tìm thấy loại sản phẩm.'),
    ('public.xoa_loai_san_pham(uuid)', 'Category ID is required.', 'Thiếu loại sản phẩm cần xóa.'),
    ('public.kiem_tra_phan_bo_phieu_thu()', 'Phieu thu va don hang phai thuoc cung khach hang', 'Phiếu thu và đơn hàng phải thuộc cùng một khách hàng.'),
    ('public.kiem_tra_phan_bo_phieu_thu()', 'Tong tien phan bo khong duoc lon hon tong tien phieu thu', 'Tổng tiền phân bổ không được lớn hơn số tiền phiếu thu.'),
    ('public.luu_san_pham(uuid,jsonb,jsonb)', 'Product variant not found.', 'Không tìm thấy biến thể sản phẩm.'),
    ('public.luu_san_pham(uuid,jsonb,jsonb)', 'Product variants must be a JSON array.', 'Dữ liệu biến thể không hợp lệ.'),
    ('public.luu_san_pham(uuid,jsonb,jsonb)', 'Product not found.', 'Không tìm thấy sản phẩm.'),
    ('public.luu_san_pham(uuid,jsonb,jsonb)', 'Variant attributes must be a JSON object.', 'Thuộc tính biến thể không hợp lệ.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Payment method is invalid.', 'Phương thức thanh toán không hợp lệ.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Payment amount cannot be negative.', 'Số tiền thanh toán không được âm.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Customer not found or inactive.', 'Khách hàng không tồn tại hoặc đã ngừng hoạt động.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Order item quantity and prices are invalid.', 'Số lượng hoặc đơn giá sản phẩm không hợp lệ.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Customer and at least one order item are required.', 'Cần chọn khách hàng và ít nhất một sản phẩm.'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Order amounts must be non-negative.', 'Số tiền của đơn hàng không hợp lệ (bị âm hoặc không khớp tổng).'),
    ('public.tao_don_hang_voi_chi_tiet_legacy_delivery(uuid,date,date,numeric,numeric,numeric,numeric,text,jsonb,text,numeric,text)', 'Order type is invalid.', 'Loại đơn hàng không hợp lệ.'),
    ('public.thu_tien_don_hang(uuid,numeric,text)', 'Payment exceeds the remaining order balance.', 'Số tiền thu vượt số còn nợ của đơn.'),
    ('public.thu_tien_don_hang(uuid,numeric,text)', 'Payment amount must be greater than zero.', 'Số tiền thu phải lớn hơn 0.'),
    ('public.thu_tien_don_hang(uuid,numeric,text)', 'Payment method is invalid.', 'Phương thức thanh toán không hợp lệ.'),
    ('public.thu_tien_don_hang(uuid,numeric,text)', 'Order not found or canceled.', 'Không tìm thấy đơn hàng hoặc đơn đã hủy.'),
    ('public.tinh_thanh_tien_chi_tiet()', 'Giam gia khong duoc lon hon tien hang', 'Giảm giá không được lớn hơn tiền hàng.'),
    ('public.xoa_san_pham(uuid)', 'Product ID is required.', 'Thiếu sản phẩm cần xóa.'),
    ('public.xoa_san_pham(uuid)', 'Product not found or access denied.', 'Không tìm thấy sản phẩm hoặc bạn không có quyền xóa.'),
    ('public.phan_bo_so_du_phieu_thu(uuid,jsonb)', '''Số phân bổ vượt dư nợ còn lại của đơn %.'', v_order_id', '''Số phân bổ vượt dư nợ còn lại của đơn %.'', coalesce((SELECT ma_don_hang FROM public.don_hang WHERE id = v_order_id), v_order_id::text)'),
    ('public.xac_nhan_phieu_thu(uuid)', '''Khoản phân bổ vượt dư nợ còn lại của đơn %.'', v_alloc.id', '''Khoản phân bổ vượt dư nợ còn lại của đơn %.'', coalesce((SELECT ma_don_hang FROM public.don_hang WHERE id = v_alloc.id), v_alloc.id::text)'),
    ('public.xoa_don_hang(uuid)', 'to_char(v_da_thu, ''FM999,999,999,999'')', 'replace(to_char(v_da_thu, ''FM999,999,999,990''), '','', ''.'')')
  ) AS t(sig, cu, moi)
  LOOP
    v_old := pg_get_functiondef(r.sig::regprocedure);
    IF position(r.cu IN v_old) = 0 THEN
      RAISE EXCEPTION 'Không tìm thấy chuỗi cần thay trong %: %', r.sig, r.cu;
    END IF;
    v_new := replace(v_old, r.cu, r.moi);
    EXECUTE v_new;
  END LOOP;
END
$mig$;
