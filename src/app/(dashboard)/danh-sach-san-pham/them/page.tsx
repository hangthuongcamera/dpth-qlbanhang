import Link from "next/link";
import { redirect } from "next/navigation";

import { ProductForm } from "@/components/san-pham/product-form";
import { buttonVariants } from "@/components/ui/button";
import { getLoaiSanPham, getMaSanPhamTiepTheo } from "@/lib/supabase/san-pham-server";
import { isOwner } from "@/lib/supabase/user-profile";

export default async function ThemSanPhamPage() {
  if (!(await isOwner())) redirect("/danh-sach-san-pham");
  const [categories, productCode] = await Promise.all([getLoaiSanPham(), getMaSanPhamTiepTheo()]);
  return (
    <div className="app-page">
      <div className="app-detail-header mb-4 md:mb-5 w-full max-w-5xl">
        <p className="text-sm text-slate-500">Nhập thông tin sản phẩm và các biến thể.</p>
        <Link className={buttonVariants({ variant: "outline" })} href="/danh-sach-san-pham">Quay lại</Link>
      </div>
      <ProductForm categories={categories} initialProductCode={productCode} />
    </div>
  );
}

