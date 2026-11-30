"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, BellRing, Inbox } from "lucide-react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";
import { products } from "@/lib/mock-data";

type Summary = { products: number; categories: number; orders: number; pendingOrders?: number; activeOrders?: number; paidRevenue: number; currency: string; lowStock?: { id: string; name: string; slug: string; stock: number }[]; cancelledByCustomer?: number; newEnquiries?: number };

export function AdminOverviewData() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    adminRequest<Summary>("/api/admin/summary", token)
      .then(setSummary)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load store summary."));
  }, [token]);

  const pending = summary?.pendingOrders ?? 0;
  const values = [
    { label: "New orders", value: summary ? String(pending) : "–", highlight: pending > 0 },
    { label: "Out for delivery / in progress", value: summary ? String(summary.activeOrders ?? 0) : "–" },
    { label: "All orders", value: summary ? String(summary.orders) : "–" },
    { label: "Payment received", value: summary ? `₹${Number(summary.paidRevenue).toLocaleString("en-IN")}` : "–" },
    { label: "Active products", value: summary ? String(summary.products) : String(products.length) },
    { label: "Collections", value: summary ? String(summary.categories) : "–" },
  ];

  return (
    <section className="space-y-5">
      {pending > 0 && (
        <Link href="/admin/orders" className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300">
          <span className="flex items-center gap-3 text-sm font-semibold text-amber-900"><BellRing className="h-5 w-5" />{pending} new order{pending === 1 ? "" : "s"} waiting to be confirmed</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-900">Review <ArrowRight className="h-4 w-4" /></span>
        </Link>
      )}
      {(summary?.cancelledByCustomer ?? 0) > 0 && (
        <Link href="/admin/orders" className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm font-semibold text-slate-800 transition hover:border-slate-300"><span>{summary?.cancelledByCustomer} order{summary?.cancelledByCustomer === 1 ? " was" : "s were"} cancelled by customers this week</span><span className="inline-flex items-center gap-1 text-blue-900">View <ArrowRight className="h-4 w-4" /></span></Link>
      )}
      {(summary?.newEnquiries ?? 0) > 0 && (
        <Link href="/admin/enquiries" className="flex items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 transition hover:border-blue-300"><span className="flex items-center gap-3 text-sm font-semibold text-blue-900"><Inbox className="h-5 w-5" />{summary?.newEnquiries} new enquir{summary?.newEnquiries === 1 ? "y" : "ies"} to reply to</span><span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-900">Open <ArrowRight className="h-4 w-4" /></span></Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {values.map((item) => (
          <div key={item.label} className={`rounded-2xl border bg-white p-5 shadow-sm ${item.highlight ? "border-amber-300" : "border-slate-200"}`}>
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-3 text-2xl font-bold text-slate-950">{item.value}</p>
          </div>
        ))}
      </div>
      {summary?.lowStock && summary.lowStock.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-rose-900"><AlertTriangle className="h-4 w-4" />Running low on stock</h2>
          <ul className="mt-3 divide-y divide-rose-100">{summary.lowStock.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm"><Link href="/admin/products" className="min-w-0 truncate font-medium text-slate-900 hover:underline">{item.name}</Link><span className={`shrink-0 font-bold ${item.stock === 0 ? "text-rose-700" : "text-amber-700"}`}>{item.stock === 0 ? "Out of stock" : `${item.stock} left`}</span></li>)}</ul>
        </div>
      )}
      {error ? <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</p> : !summary && <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">{token ? "Loading store summary…" : "Sign in with an admin account to load live numbers."}</p>}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="text-lg font-bold text-slate-950">Quick actions</h2><p className="mt-1 text-sm text-slate-600">Handle home delivery orders and keep the catalog up to date.</p></div>
          <div className="flex flex-wrap gap-3"><Link href="/admin/orders" className="inline-flex min-h-11 items-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900">Manage orders</Link><Link href="/admin/products" className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-800 transition hover:border-slate-500">Manage products</Link></div>
        </div>
      </div>
    </section>
  );
}
