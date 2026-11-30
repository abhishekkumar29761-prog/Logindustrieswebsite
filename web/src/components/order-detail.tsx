"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Home, MapPin, Package, Phone, XCircle } from "lucide-react";

import { ProductPhoto } from "@/components/product-photo";
import { getApiBaseUrl } from "@/lib/api-url";
import { getCustomerToken, getServerCustomerToken, subscribeToCustomerAuth } from "@/lib/auth-store";

type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
type Order = {
  id: string; order_number: string; status: OrderStatus; payment_status: string; subtotal: number; shipping_fee: number; total: number; created_at: string;
  shipping_address: { phone?: string; address?: string; city?: string; postal_code?: string } | null;
  order_items: { id: string; product_name: string; product_image: string | null; quantity: number; unit_price: number; line_total: number }[];
};

const steps: { status: OrderStatus; label: string; hint: string }[] = [
  { status: "pending", label: "Order placed", hint: "We have received your order." },
  { status: "confirmed", label: "Confirmed", hint: "Our team has confirmed it." },
  { status: "processing", label: "Packing", hint: "Your items are being packed." },
  { status: "shipped", label: "Out for delivery", hint: "On the way to your address." },
  { status: "delivered", label: "Delivered", hint: "Delivered to you." },
];

export function OrderDetail({ orderId }: { orderId: string }) {
  const token = useSyncExternalStore(subscribeToCustomerAuth, getCustomerToken, getServerCustomerToken);
  const justPlaced = useSearchParams().get("placed") === "1";
  const [order, setOrder] = useState<Order | null>(null);
  const [cancellable, setCancellable] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`${getApiBaseUrl()}/api/account/orders/${encodeURIComponent(orderId)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(response.status === 404 ? "We couldn't find this order on your account." : body?.error || "Could not load this order.");
        if (!active) return;
        setOrder(body.item);
        setCancellable(Boolean(body.cancellable));
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load this order."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, orderId]);

  async function cancelOrder() {
    if (!token || !order) return;
    const reason = window.prompt("Cancel this order? Tell us why (optional):");
    if (reason === null) return;
    setCancelling(true);
    setError("");
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/account/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ reason }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || "Could not cancel this order.");
      setOrder({ ...order, status: "cancelled" });
      setCancellable(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel this order.");
    } finally {
      setCancelling(false);
    }
  }

  const shell = "mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14";

  if (!token) {
    return <main className={shell}><div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-xl font-bold text-slate-950">Sign in to view this order</h1><Link href={`/user?next=/user/orders/${orderId}`} className="mt-5 inline-flex min-h-12 items-center rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white hover:bg-blue-900">Sign in</Link></div></main>;
  }
  if (loading) return <main className={shell}><p className="py-20 text-center text-sm text-slate-500">Loading your order…</p></main>;
  if (!order) return <main className={shell}><div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><h1 className="text-xl font-bold text-slate-950">Order not available</h1><p className="mt-2 text-sm text-slate-600">{error}</p><Link href="/user" className="mt-5 inline-flex min-h-12 items-center rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white hover:bg-blue-900">Back to my account</Link></div></main>;

  const cancelled = order.status === "cancelled";
  const currentIndex = steps.findIndex((step) => step.status === order.status);
  const address = order.shipping_address;

  return (
    <main className={shell}>
      {justPlaced && !cancelled && (
        <div role="status" className="mb-6 flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
          <div><h2 className="font-bold text-emerald-900">Thank you! Your order is placed.</h2><p className="mt-1 text-sm leading-6 text-emerald-800">Our team will call you on {address?.phone || "your number"} to confirm delivery and payment. We&apos;ve also emailed you the details.</p></div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-800">Order</p><h1 className="mt-1 text-2xl font-extrabold text-slate-950 sm:text-3xl">{order.order_number}</h1><p className="mt-1 text-sm text-slate-500">Placed {new Date(order.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p></div>
        {cancelled && <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-700"><XCircle className="h-4 w-4" />Cancelled</span>}
      </div>

      {!cancelled && (
        <ol className="mt-8 space-y-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          {steps.map((step, index) => {
            const done = index <= currentIndex;
            return (
              <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
                {index < steps.length - 1 && <span aria-hidden="true" className={`absolute left-[11px] top-6 h-full w-0.5 ${index < currentIndex ? "bg-emerald-500" : "bg-slate-200"}`} />}
                <span className={`relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full ${done ? "bg-emerald-500 text-white" : "border-2 border-slate-300 bg-white"}`}>{done && <CheckCircle2 className="h-4 w-4" />}</span>
                <div><p className={`text-sm font-semibold ${done ? "text-slate-950" : "text-slate-400"}`}>{step.label}{index === currentIndex && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">Current</span>}</p>{index === currentIndex && <p className="mt-0.5 text-sm text-slate-600">{step.hint}</p>}</div>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-950"><Package className="h-4 w-4 text-slate-500" />Items</h2>
        <ul className="mt-4 divide-y divide-slate-100">
          {order.order_items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3">
              <ProductPhoto src={item.product_image || ""} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-lg bg-slate-100 object-contain p-1" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{item.product_name}</p><p className="text-xs text-slate-500">₹{Number(item.unit_price).toLocaleString("en-IN")} × {item.quantity}</p></div>
              <p className="text-sm font-bold text-slate-900">₹{Number(item.line_total).toLocaleString("en-IN")}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
          <div className="flex justify-between text-slate-600"><dt>Items</dt><dd>₹{Number(order.subtotal).toLocaleString("en-IN")}</dd></div>
          <div className="flex justify-between text-slate-600"><dt>Home delivery</dt><dd>{Number(order.shipping_fee) ? `₹${Number(order.shipping_fee).toLocaleString("en-IN")}` : "Free"}</dd></div>
          <div className="flex justify-between text-base font-extrabold text-[#102b43]"><dt>Total</dt><dd>₹{Number(order.total).toLocaleString("en-IN")}</dd></div>
          <div className="flex justify-between text-slate-600"><dt>Payment</dt><dd className="capitalize">{order.payment_status === "pending" ? "Pay on delivery / as confirmed by our team" : order.payment_status}</dd></div>
        </dl>
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-950"><Home className="h-4 w-4 text-slate-500" />Delivering to</h2>
        <p className="mt-3 flex gap-2 text-sm leading-6 text-slate-700"><MapPin className="mt-1 h-4 w-4 shrink-0 text-slate-400" />{[address?.address, address?.city, address?.postal_code].filter(Boolean).join(", ") || "Address on file"}</p>
        {address?.phone && <p className="mt-1 flex gap-2 text-sm text-slate-700"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />{address.phone}</p>}
      </section>

      {error && <p role="alert" className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {cancellable && <button type="button" disabled={cancelling} onClick={cancelOrder} className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-rose-200 px-5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"><XCircle className="h-4 w-4" />{cancelling ? "Cancelling…" : "Cancel order"}</button>}
        {!cancellable && !cancelled && order.status !== "delivered" && <p className="text-sm text-slate-500">Need to change something? Call us on <a className="font-semibold text-blue-900" href="tel:+919910252510">+91 99102 52510</a>.</p>}
        <Link href="/user" className="ml-auto text-sm font-semibold text-blue-900 underline underline-offset-4">All my orders</Link>
      </div>
    </main>
  );
}
