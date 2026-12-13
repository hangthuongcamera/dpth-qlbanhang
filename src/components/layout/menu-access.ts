import type { VaiTro } from "@/lib/supabase/user-profile";

/** Mục menu con chỉ hiện với người có quyền. */
export function canSeeMenuChild(href: string, vaiTro: VaiTro, duocNhapHang: boolean) {
  if (href === "/bang-gia-nhom" || href === "/ton-kho/kiem-ke") return vaiTro === "owner";
  if (href === "/phieu-nhap") return vaiTro === "owner" || duocNhapHang;
  return true;
}
