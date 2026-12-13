import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ProductForm } from "@/components/san-pham/product-form";
import { buttonVariants } from "@/components/ui/button";
import { getLoaiSanPham, getSanPhamById } from "@/lib/supabase/san-pham-server";
import { isOwner } from "@/lib/supabase/user-profile";

type PageProps = { params: Promise<{ id: string }> };

export default async function ChinhSuaSanPhamPage({ params }: PageProps) {
  const { id } = await params;
  if (!(await isOwner())) redirect(`/danh-sach-san-pham/${id}`);
  let product;
  try {
    product = await getSanPhamById(id);
  } catch {
    notFound();
  }
  const categories = await getLoaiSanPham(true);
  return (
    <div className="app-page">
      <div className="app-detail-header mb-4 md:mb-5 w-full max-w-5xl">
        <p className="min-w-0 text-sm text-slate-500"><span className="font-medium text-slate-900">{product.ten_san_pham}</span> · {product.ma_san_pham}</p>
        <Link className={buttonVariants({ variant: "outline" })} href="/danh-sach-san-pham">Quay lại</Link>
      </div>
      <ProductForm categories={categories} product={product} />
    </div>
  );
}

