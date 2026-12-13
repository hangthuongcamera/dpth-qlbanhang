import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { DeleteProductButton } from "@/components/san-pham/delete-product-button";
import { getSanPhamById } from "@/lib/supabase/san-pham-server";
import { getCurrentUserProfile } from "@/lib/supabase/user-profile";
import { formatCurrency } from "@/types/don-hang";
import { soKhoHref, tonClass } from "@/lib/kho-utils";

type PageProps = { params: Promise<{ id: string }> };

export default async function ChiTietSanPhamPage({ params }: PageProps) {
  const { id } = await params;
  const userProfile = await getCurrentUserProfile();
  const isStaff = userProfile?.vai_tro === "staff";
  let product;
  try {
    product = await getSanPhamById(id);
  } catch {
    notFound();
  }

  const variants = product.bien_the_san_pham ?? [];
  const hasActiveVariants = variants.some((variant) => variant.trang_thai && Object.keys(variant.thuoc_tinh ?? {}).length > 0);
  return <div className="app-page">
    <div className="w-full max-w-5xl space-y-4 md:space-y-5">
      <header className="app-detail-header">
        <div><p className="text-sm text-slate-500">Chi tiết sản phẩm · {product.ma_san_pham}</p><h1 className="mt-1 text-xl font-semibold text-slate-900">{product.ten_san_pham}</h1></div>
        <div className="flex w-full flex-wrap gap-2 md:w-auto [&>a]:flex-1 [&>button]:flex-1 md:[&>a]:flex-none md:[&>button]:flex-none">
          <Link href="/danh-sach-san-pham" className={buttonVariants({ variant: "outline" })}>Quay lại</Link>
          {!isStaff && <DeleteProductButton productId={product.id} productName={product.ten_san_pham} productCode={product.ma_san_pham} variantCount={variants.length} />}
          {!isStaff && <Link href={`/danh-sach-san-pham/${product.id}/chinh-sua`} className={buttonVariants()}>Sửa sản phẩm</Link>}
        </div>
      </header>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Thông tin chung</h2>
        <dl className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-sm text-slate-500">Mã sản phẩm</dt><dd className="mt-1 font-medium">{product.ma_san_pham}</dd></div>
          <div><dt className="text-sm text-slate-500">Tên sản phẩm</dt><dd className="mt-1 font-medium">{product.ten_san_pham}</dd></div>
          <div><dt className="text-sm text-slate-500">Loại sản phẩm</dt><dd className="mt-1">{product.loai_san_pham?.ten_loai ?? "—"}</dd></div>
          <div><dt className="text-sm text-slate-500">Đơn vị tính</dt><dd className="mt-1">{product.don_vi_tinh}</dd></div>
          <div><dt className="text-sm text-slate-500">Trạng thái</dt><dd className="mt-1">{product.trang_thai ? "Đang kinh doanh" : "Ngừng kinh doanh"}</dd></div>
          <div><dt className="text-sm text-slate-500">Tồn kho</dt><dd className="mt-1">{!product.quan_ly_ton_kho ? "Không quản lý tồn kho" : hasActiveVariants ? "Theo từng biến thể bên dưới" : <Link href={soKhoHref({ sanPhamId: product.id, bienTheId: null })} className={`font-medium hover:underline ${tonClass(Number(product.ton_kho ?? 0))}`}>{Number(product.ton_kho ?? 0).toLocaleString("vi-VN")} {product.don_vi_tinh}</Link>}</dd></div>
          {!hasActiveVariants && <>
            {!isStaff && <div><dt className="text-sm text-slate-500">Giá nhập</dt><dd className="mt-1">{formatCurrency(Number(product.gia_nhap))}</dd></div>}
            <div><dt className="text-sm text-slate-500">Giá bán</dt><dd className="mt-1">{formatCurrency(Number(product.gia_ban))}</dd></div>
          </>}
          <div className="md:col-span-2 lg:col-span-3"><dt className="text-sm text-slate-500">Mô tả</dt><dd className="mt-1 whitespace-pre-wrap">{product.mo_ta || "—"}</dd></div>
        </dl>
      </section>

      {hasActiveVariants && <section className="app-data-table-shell overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-4"><h2 className="font-semibold text-slate-900">Biến thể ({variants.length})</h2><p className="mt-1 text-sm text-slate-500">Chọn biến thể để xem thông tin chi tiết.</p></div>
        <div className="space-y-3 p-3 md:hidden">
          {variants.map((variant) => {
            const attrs = Object.entries(variant.thuoc_tinh ?? {}).map(([name, value]) => `${name}: ${value}`).join(" · ") || "—";
            return (
              <div key={variant.id} className="min-w-0 space-y-2 rounded-lg border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link className="font-semibold text-primary hover:underline" href={`/danh-sach-san-pham/${product.id}/bien-the/${variant.id}`}>
                      {variant.ma_sku}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-600">{attrs}</p>
                    {product.quan_ly_ton_kho && <Link href={soKhoHref({ sanPhamId: product.id, bienTheId: variant.id })} className={`mt-0.5 inline-block text-xs font-medium hover:underline ${tonClass(Number(variant.ton_kho ?? 0))}`}>Tồn: {Number(variant.ton_kho ?? 0).toLocaleString("vi-VN")}</Link>}
                  </div>
                  <span className={`shrink-0 app-badge ${variant.trang_thai ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {variant.trang_thai ? "Đang kinh doanh" : "Ngừng kinh doanh"}
                  </span>
                </div>
                <div className={`grid gap-2 rounded-lg bg-slate-50 p-2.5 text-xs ${!isStaff ? "grid-cols-2" : "grid-cols-1"}`}>
                  {!isStaff && (
                    <div>
                      <span className="block text-slate-500">Giá nhập</span>
                      <strong className="mt-0.5 block text-sm text-slate-800">{formatCurrency(Number(variant.gia_nhap))}</strong>
                    </div>
                  )}
                  <div className={!isStaff ? "text-right" : ""}>
                    <span className="block text-slate-500">Giá bán</span>
                    <strong className="mt-0.5 block text-sm text-slate-900">{formatCurrency(Number(variant.gia_ban))}</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="hidden overflow-x-auto md:block"><table className="app-data-table w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Thuộc tính</th>{!isStaff && <th className="px-4 py-3">Giá nhập</th>}<th className="px-4 py-3">Giá bán</th>{product.quan_ly_ton_kho && <th className="px-4 py-3">Tồn kho</th>}<th className="px-4 py-3">Trạng thái</th></tr></thead><tbody className="divide-y divide-slate-100">{variants.map((variant) => <tr key={variant.id} className="hover:bg-slate-50"><td className="px-4 py-3 font-medium"><Link className="text-primary hover:underline" href={`/danh-sach-san-pham/${product.id}/bien-the/${variant.id}`}>{variant.ma_sku}</Link></td><td className="px-4 py-3">{Object.entries(variant.thuoc_tinh ?? {}).map(([name, value]) => `${name}: ${value}`).join(" · ") || "—"}</td>{!isStaff && <td className="px-4 py-3">{formatCurrency(Number(variant.gia_nhap))}</td>}<td className="px-4 py-3">{formatCurrency(Number(variant.gia_ban))}</td>{product.quan_ly_ton_kho && <td className="px-4 py-3"><Link href={soKhoHref({ sanPhamId: product.id, bienTheId: variant.id })} className={`font-medium hover:underline ${tonClass(Number(variant.ton_kho ?? 0))}`}>{Number(variant.ton_kho ?? 0).toLocaleString("vi-VN")}</Link></td>}<td className="px-4 py-3">{variant.trang_thai ? "Đang kinh doanh" : "Ngừng kinh doanh"}</td></tr>)}</tbody></table></div>
      </section>}
    </div>
  </div>;
}








