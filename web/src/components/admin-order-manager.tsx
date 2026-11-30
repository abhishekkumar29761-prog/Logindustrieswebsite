"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2, ClipboardList, MapPin, MessageCircle, Phone, Printer, Search, StickyNote, Truck, XCircle } from "lucide-react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";

type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

type AdminOrder = {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total: number;
  created_at: string;
  shipping_address: { phone?: string; address?: string; city?: string; postal_code?: string } | null;
  profiles: { full_name: string | null; phone: string | null } | null;
  admin_note?: string | null;
  cancel_reason?: string | null;
  cancelled_by?: "customer" | "admin" | null;
  order_items: { product_name: string; quantity: number; unit_price?: number; line_total?: number }[];
};

const statusLabels: Record<OrderStatus, string> = {
  pending: "New",
  confirmed: "Confirmed",
  processing: "Packing",
  shipped: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const statusStyles: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  confirmed: "bg-blue-50 text-blue-800 ring-blue-200",
  processing: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  shipped: "bg-cyan-50 text-cyan-800 ring-cyan-200",
  delivered: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  cancelled: "bg-slate-100 text-slate-600 ring-slate-200",
};

// The database only allows moving an order forward one step at a time.
const nextStep: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: "confirmed", label: "Confirm order" },
  confirmed: { status: "processing", label: "Start packing" },
  processing: { status: "shipped", label: "Send for delivery" },
  shipped: { status: "delivered", label: "Mark delivered" },
};

const filters: { value: OrderStatus | "all" | "open"; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "pending", label: "New" },
  { value: "shipped", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
];

const paymentStyles: Record<PaymentStatus, string> = {
  pending: "text-amber-700",
  paid: "text-emerald-700",
  failed: "text-rose-700",
  refunded: "text-slate-600",
};

function whatsappNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
}

export function AdminOrderManager() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<OrderStatus | "all" | "open">("open");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [printing, setPrinting] = useState<AdminOrder | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    function load() {
      adminRequest<{ items: AdminOrder[] }>("/api/admin/orders", token!)
        .then((result) => { if (active) { setOrders(result.items); setError(""); } })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load orders."); })
        .finally(() => { if (active) setLoading(false); });
    }
    load();
    // New orders appear without reloading the page.
    const timer = window.setInterval(load, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [token]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: orders.length, open: 0 };
    for (const order of orders) {
      result[order.status] = (result[order.status] ?? 0) + 1;
      if (order.status !== "delivered" && order.status !== "cancelled") result.open += 1;
    }
    return result;
  }, [orders]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter === "open" && (order.status === "delivered" || order.status === "cancelled")) return false;
      if (filter !== "open" && filter !== "all" && order.status !== filter) return false;
      if (!needle) return true;
      return [order.order_number, order.profiles?.full_name, order.profiles?.phone, order.shipping_address?.phone, order.shipping_address?.city, order.shipping_address?.postal_code]
        .some((value) => value?.toLowerCase().includes(needle));
    });
  }, [orders, filter, query]);

  async function update(order: AdminOrder, patch: { status?: OrderStatus; payment_status?: PaymentStatus; admin_note?: string }) {
    if (!token) return;
    setBusyId(order.id);
    try {
      const result = await adminRequest<{ item: { status: OrderStatus; payment_status: PaymentStatus; admin_note?: string | null } }>(
        `/api/admin/orders/${encodeURIComponent(order.id)}`, token, { method: "PATCH", body: JSON.stringify(patch) },
      );
      setOrders((current) => current.map((entry) => entry.id === order.id
        ? { ...entry, status: result.item.status, payment_status: result.item.payment_status, ...(patch.admin_note !== undefined ? { admin_note: result.item.admin_note ?? null } : {}), ...(patch.status === "cancelled" ? { cancelled_by: entry.cancelled_by ?? "admin" } : {}) }
        : entry));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update order.");
    } finally {
      setBusyId(null);
    }
  }

  function printSlip(order: AdminOrder) {
    setPrinting(order);
    window.setTimeout(() => window.print(), 80);
  }

  function cancel(order: AdminOrder) {
    if (window.confirm(`Cancel order ${order.order_number}? Reserved stock will be returned and this cannot be undone.`)) {
      void update(order, { status: "cancelled" });
    }
  }

  if (!token) return <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><ClipboardList className="h-9 w-9 text-slate-400" /><h2 className="mt-4 text-lg font-semibold text-slate-950">Sign in to manage orders</h2><p className="mt-2 max-w-md text-sm text-slate-600">An admin account is required to view or update customer orders.</p><Link href="/admin/login" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white">Admin sign in</Link></section>;

  return (
    <section className="min-w-0 space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Home delivery orders</h2>
            <p className="mt-0.5 text-sm text-slate-500">Payment is collected by the team at delivery or confirmed separately.</p>
          </div>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search orders</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Order no., name, phone, city" className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
          </label>
        </div>
        <div role="tablist" aria-label="Filter orders" className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {filters.map((item) => (
            <button key={item.value} type="button" role="tab" aria-selected={filter === item.value} onClick={() => setFilter(item.value)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${filter === item.value ? "border-[#102b43] bg-[#102b43] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"}`}>
              {item.label}
              <span className={`rounded-full px-1.5 text-xs ${filter === item.value ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>{counts[item.value] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">Loading orders…</div>
      ) : !visible.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center"><ClipboardList className="mx-auto h-9 w-9 text-slate-400" /><p className="mt-3 text-sm text-slate-600">{orders.length ? "No orders match this view." : "No orders yet."}</p></div>
      ) : (
        <div className="space-y-4">
          {visible.map((order) => {
            const address = order.shipping_address;
            const phone = (address?.phone || order.profiles?.phone || "").trim();
            const step = nextStep[order.status];
            const busy = busyId === order.id;
            const canCancel = order.status !== "delivered" && order.status !== "cancelled";
            const addressText = [address?.address, address?.city, address?.postal_code].filter(Boolean).join(", ");
            return (
              <article key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-950">{order.order_number}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusStyles[order.status]}`}><Truck className="h-3.5 w-3.5" />{order.status === "cancelled" && order.cancelled_by === "customer" ? "Cancelled by customer" : statusLabels[order.status]}</span>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Deliver to</p>
                    <p className="mt-1.5 font-semibold text-slate-900">{order.profiles?.full_name || "Customer"}</p>
                    {addressText ? <p className="mt-1 flex gap-2 text-sm leading-6 text-slate-600"><MapPin className="mt-1 h-4 w-4 shrink-0 text-slate-400" />{addressText}</p> : <p className="mt-1 text-sm text-slate-500">No address on file.</p>}
                    {phone ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <a href={`tel:${phone}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"><Phone className="h-4 w-4" />{phone}</a>
                        <a href={`https://wa.me/${whatsappNumber(phone)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${order.profiles?.full_name || "customer"}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-200 px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"><MessageCircle className="h-4 w-4" />WhatsApp</a>
                      </div>
                    ) : <p className="mt-2 text-sm text-amber-700">No phone number on file.</p>}
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Items</p>
                    <ul className="mt-1.5 space-y-1 text-sm text-slate-700">
                      {order.order_items.map((item, index) => <li key={index} className="flex justify-between gap-3"><span className="min-w-0">{item.product_name}</span><span className="shrink-0 font-semibold">× {item.quantity}</span></li>)}
                    </ul>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-sm text-slate-500">Total · <span className={`font-semibold capitalize ${paymentStyles[order.payment_status]}`}>Payment {order.payment_status}</span></span>
                      <span className="text-lg font-extrabold text-[#102b43]">₹{Number(order.total).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>

                {order.status === "cancelled" && order.cancel_reason && <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"><span className="font-semibold">Reason given:</span> {order.cancel_reason}</p>}
                <OrderNote order={order} busy={busy} onSave={(note) => update(order, { admin_note: note })} />

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  {step && <button type="button" disabled={busy} onClick={() => update(order, { status: step.status })} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#102b43] px-4 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60"><CheckCircle2 className="h-4 w-4" />{busy ? "Updating…" : step.label}</button>}
                  {order.status !== "cancelled" && order.payment_status !== "paid" && order.payment_status !== "refunded" && <button type="button" disabled={busy} onClick={() => update(order, { payment_status: "paid" })} className="inline-flex min-h-11 items-center rounded-lg border border-emerald-300 px-4 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-60">Mark payment received</button>}
                  {order.payment_status === "paid" && order.status === "cancelled" && <button type="button" disabled={busy} onClick={() => update(order, { payment_status: "refunded" })} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60">Mark refunded</button>}
                  <button type="button" onClick={() => printSlip(order)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"><Printer className="h-4 w-4" />Packing slip</button>
                  {canCancel && <button type="button" disabled={busy} onClick={() => cancel(order)} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"><XCircle className="h-4 w-4" />Cancel order</button>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {printing && <PackingSlip order={printing} />}
    </section>
  );
}

function OrderNote({ order, busy, onSave }: { order: AdminOrder; busy: boolean; onSave: (note: string) => void }) {
  const saved = order.admin_note ?? "";
  const [draft, setDraft] = useState(saved);
  const [open, setOpen] = useState(Boolean(saved));
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:underline"><StickyNote className="h-4 w-4" />Add internal note</button>;
  }
  return (
    <div className="mt-4">
      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Internal note <span className="font-normal normal-case tracking-normal">(only your team sees this)</span>
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} rows={2} placeholder="e.g. Customer asked to deliver after 6 pm" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case tracking-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
      </label>
      {draft.trim() !== saved.trim() && <button type="button" disabled={busy} onClick={() => onSave(draft)} className="mt-2 inline-flex min-h-10 items-center rounded-lg bg-[#102b43] px-4 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60">Save note</button>}
    </div>
  );
}

function PackingSlip({ order }: { order: AdminOrder }) {
  const address = order.shipping_address;
  const phone = address?.phone || order.profiles?.phone || "";
  return (
    <div id="print-slip" className="hidden bg-white p-8 text-black">
      <h1 className="text-2xl font-bold">LOG Industries — Delivery slip</h1>
      <p className="mt-1 text-sm">172 Chand Nagar, New Delhi – 110018 · +91 99102 52510</p>
      <hr className="my-4 border-black" />
      <p className="text-lg font-bold">Order {order.order_number}</p>
      <p className="text-sm">{new Date(order.created_at).toLocaleString("en-IN")}</p>
      <div className="mt-4"><p className="text-xs font-bold uppercase">Deliver to</p><p className="text-base font-semibold">{order.profiles?.full_name || "Customer"}</p><p>{[address?.address, address?.city, address?.postal_code].filter(Boolean).join(", ")}</p><p>Phone: {phone}</p></div>
      <table className="mt-6 w-full border-collapse text-sm"><thead><tr className="border-b-2 border-black text-left"><th className="py-2">Item</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>{order.order_items.map((item, index) => <tr key={index} className="border-b border-slate-300"><td className="py-2">{item.product_name}</td><td className="py-2 text-right">{item.quantity}</td><td className="py-2 text-right">{item.line_total != null ? `₹${Number(item.line_total).toLocaleString("en-IN")}` : ""}</td></tr>)}</tbody></table>
      <p className="mt-4 text-right text-lg font-bold">Total: ₹{Number(order.total).toLocaleString("en-IN")}</p>
      <p className="mt-1 text-right text-sm">Payment: {order.payment_status === "paid" ? "Paid" : "To be collected on delivery"}</p>
      {order.admin_note && <p className="mt-6 text-sm"><span className="font-bold">Note:</span> {order.admin_note}</p>}
    </div>
  );
}
