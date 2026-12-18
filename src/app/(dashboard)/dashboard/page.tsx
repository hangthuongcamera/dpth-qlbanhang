import { ShoppingCart, CreditCard, Wallet, TrendingUp, Package } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserProfile } from "@/lib/supabase/user-profile";
import { LoginSuccessToast } from "@/components/auth/login-success-toast";
import { formatCurrency } from "@/types/don-hang";

type Order = { id: string; ma_don_hang: string; khach_hang_id: string | null; ngay_dat: string; tong_tien: number | string };

function dateBangkok(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (key: string) => parts.find((item) => item.type === key)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}
function shiftDate(day: string, amount: number) {
  const date = new Date(day + "T12:00:00+07:00");
  date.setDate(date.getDate() + amount);
  return dateBangkok(date);
}

function shortDate(day: string) {
  const [, month, date] = day.slice(0, 10).split("-");
  return `${date}/${month}`;
}


export default async function DashboardPage() {
  const userProfile = await getCurrentUserProfile();
  const isStaff = userProfile?.vai_tro === "staff";
  const supabase = await createClient();
  const today = dateBangkok(new Date());
  const tomorrow = shiftDate(today, 1);
  const firstDay = shiftDate(today, -6);
  const [ordersResult, receiptsResult, debtResult, recentResult] = await Promise.all([
    supabase.from("don_hang").select("id, ma_don_hang, khach_hang_id, ngay_dat, tong_tien").gte("ngay_dat", firstDay).lt("ngay_dat", tomorrow).neq("trang_thai", "da_huy").order("ngay_dat").order("id"),
    supabase.from("phieu_thu").select("tong_tien").eq("trang_thai", "da_xac_nhan").gte("ngay_thu", `${today}T00:00:00+07:00`).lt("ngay_thu", `${tomorrow}T00:00:00+07:00`).order("id"),
    supabase.from("v_cong_no_khach_hang").select("khach_hang_id, cong_no_hien_tai").gt("cong_no_hien_tai", 0).order("khach_hang_id"),
    supabase.from("don_hang").select("id, ma_don_hang, khach_hang_id, ngay_dat, tong_tien").order("created_at", { ascending: false }).limit(10),
  ]);
  if (ordersResult.error || receiptsResult.error || debtResult.error || recentResult.error) {
    console.error("Lỗi tải Dashboard:", {
      ordersError: ordersResult.error,
      receiptsError: receiptsResult.error,
      debtError: debtResult.error,
      recentError: recentResult.error,
    });
    throw new Error(
      `Không thể tải dữ liệu tổng quan: ${
        ordersResult.error?.message ||
        receiptsResult.error?.message ||
        debtResult.error?.message ||
        recentResult.error?.message ||
        ""
      }`
    );
  }

  const orders = [...(ordersResult.data ?? [])] as Order[];
  for (let offset = 1000; (ordersResult.data?.length ?? 0) === 1000; offset += 1000) {
    const page = await supabase.from("don_hang").select("id, ma_don_hang, khach_hang_id, ngay_dat, tong_tien").gte("ngay_dat", firstDay).lt("ngay_dat", tomorrow).neq("trang_thai", "da_huy").order("ngay_dat").order("id").range(offset, offset + 999);
    if (page.error) throw new Error("Không thể tải đủ đơn hàng để tổng hợp Dashboard.");
    orders.push(...(page.data ?? []));
    if ((page.data?.length ?? 0) < 1000) break;
  }
  const receiptRows = [...(receiptsResult.data ?? [])];
  for (let offset = 1000; (receiptsResult.data?.length ?? 0) === 1000; offset += 1000) {
    const page = await supabase.from("phieu_thu").select("tong_tien").eq("trang_thai", "da_xac_nhan").gte("ngay_thu", `${today}T00:00:00+07:00`).lt("ngay_thu", `${tomorrow}T00:00:00+07:00`).order("id").range(offset, offset + 999);
    if (page.error) throw new Error("Không thể tải đủ phiếu thu trong ngày.");
    receiptRows.push(...(page.data ?? []));
    if ((page.data?.length ?? 0) < 1000) break;
  }
  const debtRows = [...(debtResult.data ?? [])];
  for (let offset = 1000; (debtResult.data?.length ?? 0) === 1000; offset += 1000) {
    const page = await supabase.from("v_cong_no_khach_hang").select("khach_hang_id, cong_no_hien_tai").gt("cong_no_hien_tai", 0).order("khach_hang_id").range(offset, offset + 999);
    if (page.error) throw new Error("Không thể tải đủ số dư công nợ.");
    debtRows.push(...(page.data ?? []));
    if ((page.data?.length ?? 0) < 1000) break;
  }
  const recentOrders = (recentResult.data ?? []) as Order[];
  const todayOrders = orders.filter((order) => order.ngay_dat === today);
  const salesToday = todayOrders.reduce((sum, order) => sum + Number(order.tong_tien), 0);
  const collected = receiptRows.reduce((sum, receipt) => sum + Number(receipt.tong_tien), 0);
  const debt = debtRows.reduce((sum, row) => sum + Number(row.cong_no_hien_tai), 0);
  const days = Array.from({ length: 7 }, (_, index) => shiftDate(firstDay, index));
  const byDay = new Map(days.map((day) => [day, 0]));
  for (const order of orders) byDay.set(order.ngay_dat, (byDay.get(order.ngay_dat) ?? 0) + Number(order.tong_tien));
  const max = Math.max(...byDay.values(), 1);
  const customerIds = [...new Set(recentOrders.flatMap((order) => order.khach_hang_id ? [order.khach_hang_id] : []))];
  const customers = new Map<string, string>();
  for (let offset = 0; offset < customerIds.length; offset += 500) {
    const result = await supabase.from("khach_hang").select("id, ten_khach_hang").in("id", customerIds.slice(offset, offset + 500));
    if (result.error) throw new Error("Không thể tải tên khách hàng của đơn mới nhất.");
    for (const row of result.data ?? []) customers.set(row.id, row.ten_khach_hang);
  }

  const cards = isStaff
    ? [
        { label: "Đơn hàng hôm nay", value: String(todayOrders.length), Icon: ShoppingCart, style: "bg-slate-100 text-slate-700" },
      ]
    : [
        { label: "Doanh số hôm nay", value: formatCurrency(salesToday), Icon: TrendingUp, style: "bg-slate-100 text-slate-700" },
        { label: "Đơn hàng hôm nay", value: String(todayOrders.length), Icon: ShoppingCart, style: "bg-slate-100 text-slate-700" },
        { label: "Dư nợ toàn hệ thống", value: formatCurrency(debt), Icon: CreditCard, style: "bg-slate-100 text-slate-700" },
        { label: "Thực thu trong ngày", value: formatCurrency(collected), Icon: Wallet, style: "bg-slate-100 text-slate-700" },
      ];
  const width = 700, height = 220, bar = 48, gap = (width - days.length * bar) / (days.length + 1);

  return (
    <div className="app-page"><div className="w-full max-w-7xl space-y-4 md:space-y-6">
      <LoginSuccessToast />
      <section aria-label="Chỉ số kinh doanh" className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, Icon, style }) => <article key={label} className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><div className="flex justify-between gap-3"><div className="text-sm font-medium text-slate-500">{label}</div><span className={"rounded-lg p-2 " + style}><Icon aria-hidden="true" className="h-5 w-5" /></span></div><div className="mt-4 text-2xl font-semibold text-slate-900">{value}</div></article>)}
      </section>
      <section className={`grid w-full min-w-0 grid-cols-1 gap-4 md:gap-6 ${isStaff ? "" : "xl:grid-cols-2"}`}>
        {!isStaff && (
          <article className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-semibold text-slate-900">Doanh số 7 ngày</h2>
            <div className="mt-4 space-y-2.5 md:hidden">
              {days.map((day) => {
                const value = byDay.get(day) ?? 0;
                const widthPercent = value > 0 ? Math.max(4, (value / max) * 100) : 0;
                const isToday = day === today;
                return (
                  <div key={day} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-2.5 text-xs">
                    <span className={isToday ? "font-semibold text-primary" : "text-slate-500"}>{shortDate(day)}</span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPercent}%`,
                          backgroundColor: isToday ? "var(--brand-orange)" : "#cbd5e1",
                        }}
                      />
                    </div>
                    <span className={`min-w-20 text-right font-medium ${isToday ? "font-semibold text-slate-900" : "text-slate-700"}`}>
                      {formatCurrency(value)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 hidden overflow-hidden md:block"><svg role="img" aria-label="Biểu đồ doanh số 7 ngày" viewBox={"0 0 " + width + " " + height} className="dashboard-sales-chart h-56 w-full">
              <line x1="0" y1={height - 28} x2={width} y2={height - 28} stroke="#e2e8f0" />
              <line x1="0" y1={(height - 28) / 2} x2={width} y2={(height - 28) / 2} stroke="#f1f5f9" strokeDasharray="4 4" />
              {days.map((day, index) => { const value = byDay.get(day) ?? 0; const barHeight = value ? Math.max(8, (height - 76) * value / max) : 3; const x = gap + index * (bar + gap); const y = height - 29 - barHeight; const compactLabel = value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr` : value >= 1_000 ? `${Math.round(value / 1_000)}k` : value > 0 ? String(value) : ""; return <g key={day}><title>{shortDate(day) + ": " + formatCurrency(value)}</title><rect x={x} y={y} width={bar} height={barHeight} rx="6" fill={day === today ? "var(--brand-orange)" : "#e2e8f0"} />{compactLabel && <text x={x + bar / 2} y={y - 6} textAnchor="middle" fill={day === today ? "#0f172a" : "#64748b"} fontSize="11" fontWeight={day === today ? "600" : "500"}>{compactLabel}</text>}<text x={x + bar / 2} y={height - 8} textAnchor="middle" fill="#64748b" fontSize="12">{shortDate(day)}</text></g>; })}
            </svg></div>
          </article>
        )}
        <article className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2"><Package aria-hidden="true" className="h-5 w-5 text-slate-500" /><h2 className="font-semibold text-slate-900">10 đơn hàng mới nhất</h2></div>
          {recentOrders.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">Chưa có đơn hàng.</p> : <ul className="mt-4 divide-y divide-slate-100">{recentOrders.map((order) => <li key={order.id} className="flex min-w-0 flex-col gap-1 py-3 md:flex-row md:items-center md:gap-2 md:text-xs">
            <div className="flex min-w-0 items-center justify-between gap-2 md:contents">
              <Link title={order.ma_don_hang} href={"/danh-sach-don-hang/" + order.id} className="truncate text-sm font-medium text-primary hover:underline md:w-[8.5rem] md:shrink-0 md:text-xs">{order.ma_don_hang}</Link>
              <span className="shrink-0 whitespace-nowrap text-right text-sm font-semibold text-slate-900 md:order-4 md:w-28 md:text-xs">{formatCurrency(Number(order.tong_tien))}</span>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2 text-xs md:contents">
              <span title={customers.get(order.khach_hang_id ?? "") ?? "Khách lẻ"} className="min-w-0 flex-1 truncate text-slate-600 md:order-2 md:text-slate-700">{customers.get(order.khach_hang_id ?? "") ?? "Khách lẻ"}</span>
              <span className="shrink-0 text-slate-400 md:order-3 md:w-12 md:text-slate-500">{shortDate(order.ngay_dat)}</span>
            </div>
          </li>)}</ul>}
        </article>
      </section>
    </div></div>
  );
}













