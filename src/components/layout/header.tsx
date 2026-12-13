"use client";

import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MobileSidebar } from "./mobile-sidebar";
import { UserProfileMenu } from "./user-profile-menu";
import { useState } from "react";
import type { VaiTro } from "@/lib/supabase/user-profile";

const pageConfig = {
  "/dashboard": {
    title: "Tổng quan",
    description: "Tổng quan hoạt động kinh doanh.",
  },
  "/danh-sach-khach-hang": {
    title: "Danh sách khách hàng",
    description: "Quản lý thông tin khách hàng.",
  },
  "/nhom-khach-hang/them": {
    title: "Thêm nhóm khách hàng",
    description: "Tạo nhóm và chọn khách hàng áp dụng.",
  },
  "/nhom-khach-hang": {
    title: "Nhóm khách hàng",
    description: "Quản lý nhóm và trạng thái áp dụng giá.",
  },
  "/bang-gia-nhom": {
    title: "Bảng giá nhóm",
    description: "Quản lý giá bán riêng theo nhóm khách hàng.",
  },
  "/danh-sach-san-pham": {
    title: "Danh sách sản phẩm",
    description: "Quản lý danh sách sản phẩm.",
  },
  "/danh-muc-san-pham": {
    title: "Danh mục sản phẩm",
    description: "Quản lý danh mục sản phẩm.",
  },
  "/danh-sach-don-hang": {
    title: "Danh sách đơn hàng",
    description: "Quản lý và theo dõi đơn hàng.",
  },
  "/ban-nhanh": {
    title: "Bán nhanh",
    description: "Tạo đơn bán hàng nhanh tại quầy.",
  },
  "/don-dat-hang": {
    title: "Đơn đặt hàng",
    description: "Tạo đơn đặt may / đặt hàng đồng phục.",
  },
  "/phieu-thu": {
    title: "Phiếu thu",
    description: "Quản lý các khoản tiền khách hàng thanh toán.",
  },
  "/cong-no": {
    title: "Công nợ",
    description: "Theo dõi khách hàng đang nợ và hạn mức công nợ.",
  },
  "/bao-cao": {
    title: "Báo cáo",
    description: "Theo dõi và phân tích tình hình kinh doanh.",
  },
  "/cai-dat": {
    title: "Cài đặt",
    description: "Cấu hình hệ thống.",
  },
  "/nhan-vien": {
    title: "Nhân viên",
    description: "Quản lý tài khoản và phân quyền nhân viên.",
  },
  "/ton-kho": {
    title: "Tồn kho",
    description: "Số lượng tồn của các sản phẩm quản lý kho.",
  },
  "/phieu-nhap": {
    title: "Phiếu nhập",
    description: "Nhập hàng vào kho.",
  },
} as const;

interface HeaderProps {
  showMobileMenu?: boolean;
  vaiTro?: VaiTro;
  hoTen?: string;
  duocNhapHang?: boolean;
}

export function Header({ showMobileMenu = true, vaiTro = "staff", hoTen = "", duocNhapHang = false }: HeaderProps) {
  const pathname = usePathname();
  const isFastSale = pathname.startsWith("/ban-nhanh");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const isEditCustomer = /^\/danh-sach-khach-hang\/[^/]+\/chinh-sua$/.test(pathname);
  const isEditCustomerGroup = /^\/nhom-khach-hang\/[^/]+\/chinh-sua$/.test(pathname);
  const isCustomerGroupDetail = /^\/nhom-khach-hang\/[^/]+$/.test(pathname);
  const isEditProduct = /^\/danh-sach-san-pham\/[^/]+\/chinh-sua$/.test(pathname);
  const isVariantDetail = /^\/danh-sach-san-pham\/[^/]+\/bien-the\/[^/]+$/.test(pathname);
  const isProductDetail = /^\/danh-sach-san-pham\/[^/]+$/.test(pathname);
  const isEditOrder = /^\/danh-sach-don-hang\/[^/]+\/chinh-sua$/.test(pathname);
  const isOrderDetail = /^\/danh-sach-don-hang\/[^/]+$/.test(pathname);
  const isEditReceiptIn = /^\/phieu-nhap\/[^/]+\/chinh-sua$/.test(pathname);
  const isReceiptInDetail = /^\/phieu-nhap\/[^/]+$/.test(pathname) && pathname !== "/phieu-nhap/them";
  const currentPage = pathname === "/danh-sach-khach-hang/them"
    ? { title: "Thêm khách hàng", description: "Tạo hồ sơ khách hàng mới." }
    : isEditCustomer
      ? { title: "Chỉnh sửa khách hàng", description: "Cập nhật thông tin hồ sơ khách hàng." }
      : isEditCustomerGroup
        ? { title: "Chỉnh sửa nhóm khách hàng", description: "Cập nhật tên và thành viên của nhóm." }
        : isCustomerGroupDetail
          ? { title: "Chi tiết nhóm khách hàng", description: "Thông tin nhóm và khách hàng thành viên." }
          : pathname === "/danh-sach-san-pham/them"
            ? { title: "Thêm sản phẩm", description: "Tạo sản phẩm và biến thể mới." }
            : isEditProduct
              ? { title: "Chỉnh sửa sản phẩm", description: "Cập nhật thông tin và biến thể sản phẩm." }
              : isVariantDetail
                ? { title: "Chi tiết biến thể", description: "Thông tin chi tiết biến thể sản phẩm." }
                : isProductDetail
                  ? { title: "Chi tiết sản phẩm", description: "Thông tin chung và danh sách biến thể." }
                  : isEditOrder
                    ? { title: "Chỉnh sửa đơn hàng", description: "Cập nhật thông tin và sản phẩm của đơn hàng." }
                    : isOrderDetail
                      ? { title: "Chi tiết đơn hàng", description: "Thông tin đơn hàng, tiến độ và thanh toán." }
                      : pathname === "/ton-kho/kiem-ke"
                      ? { title: "Kiểm kê tồn kho", description: "Đối chiếu số đếm thực tế với tồn kho trên phần mềm." }
                      : pathname === "/ton-kho/so-kho"
                      ? { title: "Sổ kho", description: "Lịch sử nhập, xuất của mặt hàng." }
                      : pathname === "/phieu-nhap/them"
                      ? { title: "Lập phiếu nhập", description: "Ghi nhận hàng nhập vào kho." }
                      : isEditReceiptIn
                      ? { title: "Sửa phiếu nhập", description: "Cập nhật phiếu nhập nháp." }
                      : isReceiptInDetail
                      ? { title: "Chi tiết phiếu nhập", description: "Thông tin phiếu nhập hàng." }
                      : Object.entries(pageConfig).find(([path]) => {
      if (path === "/dashboard") {
        return pathname === path;
      }

      return pathname === path || pathname.startsWith(`${path}/`);
    })?.[1] ?? pageConfig["/dashboard"];

  const displayName = hoTen || "Admin";
  const roleLabel = vaiTro === "owner" ? "Quản trị viên" : "Nhân viên";

  return (
    <header className={`sticky top-0 z-30 flex items-center justify-between gap-2 px-4 md:px-6 ${isFastSale ? "relative h-[54px] min-h-[54px] bg-primary text-primary-foreground" : "relative min-h-16 border-b border-slate-200 bg-white"}`}>
      <div className="flex min-w-0 flex-1 items-center gap-2 md:gap-3">
        {showMobileMenu && <div className="shrink-0 md:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Mở menu"
            className={isFastSale ? "text-primary-foreground hover:bg-white/15 hover:text-primary-foreground" : undefined}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <MobileSidebar
            open={mobileSidebarOpen}
            onOpenChange={setMobileSidebarOpen}
            vaiTro={vaiTro}
            duocNhapHang={duocNhapHang}
            hoTen={hoTen}
          />
        </div>}

        {isFastSale ? <div id="fast-sale-header-slot" className="flex min-w-0 flex-1 items-center" /> : <div className="min-w-0 flex-1">
          <h1 className="truncate text-center text-base font-semibold text-slate-900 md:text-left md:text-lg">
            {currentPage.title}
          </h1>

          <p className="hidden truncate text-xs text-slate-500 md:block">
            {currentPage.description}
          </p>
        </div>}

        {!isFastSale && showMobileMenu && <div className="w-10 shrink-0 md:hidden" aria-hidden="true" />}
      </div>

      <div className={`${showMobileMenu ? "hidden md:flex" : "flex"} shrink-0 items-center gap-2`}>
        <UserProfileMenu
          displayName={displayName}
          roleLabel={roleLabel}
          vaiTro={vaiTro}
          isFastSale={isFastSale}
        />
      </div>
    </header>
  );
}
