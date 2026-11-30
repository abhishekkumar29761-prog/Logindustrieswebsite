"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChartNoAxesCombined } from "lucide-react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";

type Analytics = {
  days: number; totalOrders: number; activeOrders: number; revenue: number; paidRevenue: number; outstanding: number; averageOrder: number;
  statuses: Record<string, number>;
  daily: { date: string; orders: number; revenue: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
};

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const statusNames: Record<string, string> = { pending: "New", confirmed: "Confirmed", processing: "Packing", shipped: "Out for delivery", delivered: "Delivered", cancelled: "Cancelled" };

export function AdminAnalytics() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    adminRequest<Analytics>(`/api/admin/analytics?days=${days}`, token)
      .then((result) => { if (active) { setData(result); setError(""); } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load analytics."); });
    return () => { active = false; };
  }, [token, days]);

  if (!token) return <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><ChartNoAxesCombined className="h-9 w-9 text-slate-400" /><h2 className="mt-4 text-lg font-semibold text-slate-950">Sign in to see analytics</h2><Link href="/admin/login" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white">Admin sign in</Link></section>;
  if (error) return <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>;
  if (!data) return <p className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">Loading analytics…</p>;

  const maxRevenue = Math.max(1, ...data.daily.map((day) => day.revenue));
  const tiles = [
    { label: "Orders (not cancelled)", value: String(data.activeOrders) },
    { label: "Order value", value: rupees(data.revenue) },
    { label: "Payment received", value: rupees(data.paidRevenue) },
    { label: "Still to collect", value: rupees(data.outstanding), highlight: data.outstanding > 0 },
    { label: "Average order", value: rupees(data.averageOrder) },
    { label: "Cancelled", value: String(data.statuses.cancelled ?? 0) },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Last {data.days} days · based on real orders</p>
        <div role="group" aria-label="Period" className="flex gap-2">
          {[7, 30, 90].map((value) => <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${days === value ? "border-[#102b43] bg-[#102b43] text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-blue-50"}`}>{value} days</button>)}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((tile) => <div key={tile.label} className={`rounded-2xl border bg-white p-5 shadow-sm ${tile.highlight ? "border-amber-300" : "border-slate-200"}`}><p className="text-sm text-slate-500">{tile.label}</p><p className="mt-3 text-2xl font-bold text-slate-950">{tile.value}</p></div>)}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-bold text-slate-950">Order value per day</h2>
        {data.activeOrders === 0 ? <p className="py-10 text-center text-sm text-slate-500">No orders in this period yet.</p> : (
          <div role="img" aria-label="Bar chart of order value per day" className="mt-5 flex h-44 items-end gap-[3px]">
            {data.daily.map((day) => (
              <div key={day.date} title={`${new Date(day.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}: ${day.orders} orders · ${rupees(day.revenue)}`} className="group flex h-full min-w-0 flex-1 items-end">
                <div className="w-full rounded-t bg-blue-700 transition group-hover:bg-blue-900" style={{ height: `${Math.max(day.revenue ? 4 : 1, (day.revenue / maxRevenue) * 100)}%`, opacity: day.revenue ? 1 : 0.2 }} />
              </div>
            ))}
          </div>
        )}
        <div className="mt-2 flex justify-between text-xs text-slate-500"><span>{new Date(data.daily[0].date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span><span>Today</span></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-950">Best sellers</h2>
          {data.topProducts.length === 0 ? <p className="py-6 text-sm text-slate-500">No sales yet.</p> : <ol className="mt-4 space-y-3">{data.topProducts.map((product, index) => <li key={product.name} className="flex items-center gap-3 text-sm"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-900">{index + 1}</span><span className="min-w-0 flex-1 truncate font-medium text-slate-900">{product.name}</span><span className="shrink-0 text-slate-500">{product.quantity} sold</span><span className="w-20 shrink-0 text-right font-semibold text-slate-900">{rupees(product.revenue)}</span></li>)}</ol>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-bold text-slate-950">Orders by status</h2>
          <ul className="mt-4 space-y-3">{Object.entries(statusNames).map(([key, label]) => { const count = data.statuses[key] ?? 0; return <li key={key} className="flex items-center gap-3 text-sm"><span className="w-32 shrink-0 text-slate-600">{label}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-700" style={{ width: `${data.totalOrders ? (count / data.totalOrders) * 100 : 0}%` }} /></span><span className="w-8 shrink-0 text-right font-semibold text-slate-900">{count}</span></li>; })}</ul>
        </div>
      </div>
    </section>
  );
}
