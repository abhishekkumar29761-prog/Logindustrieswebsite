"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle2, Inbox, Mail, MessageCircle, Phone } from "lucide-react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";

type Enquiry = { id: string; name: string; email: string | null; phone: string | null; message: string; product_slug: string | null; status: "new" | "handled"; created_at: string };

export function AdminEnquiryManager() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [items, setItems] = useState<Enquiry[]>([]);
  const [filter, setFilter] = useState<"new" | "handled">("new");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;
    adminRequest<{ items: Enquiry[] }>("/api/admin/enquiries", token)
      .then((result) => { if (active) setItems(result.items); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? (/relation|schema cache|enquiries/i.test(reason.message) ? "The enquiry inbox isn't set up yet. Run migration 202611300001_store_operations.sql in Supabase." : reason.message) : "Could not load enquiries."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function mark(item: Enquiry, status: "new" | "handled") {
    if (!token) return;
    try {
      await adminRequest(`/api/admin/enquiries/${encodeURIComponent(item.id)}`, token, { method: "PATCH", body: JSON.stringify({ status }) });
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, status } : entry));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update enquiry."); }
  }

  if (!token) return <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><Inbox className="h-9 w-9 text-slate-400" /><h2 className="mt-4 text-lg font-semibold text-slate-950">Sign in to see enquiries</h2><Link href="/admin/login" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white">Admin sign in</Link></section>;

  const visible = items.filter((item) => item.status === filter);
  return (
    <section className="space-y-4">
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {(["new", "handled"] as const).map((value) => (
          <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${filter === value ? "border-[#102b43] bg-[#102b43] text-white" : "border-slate-200 text-slate-700 hover:bg-blue-50"}`}>
            {value === "new" ? "New" : "Handled"}<span className={`rounded-full px-1.5 text-xs ${filter === value ? "bg-white/20" : "bg-slate-100"}`}>{items.filter((item) => item.status === value).length}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      {loading ? <p className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-sm text-slate-500">Loading…</p> : !visible.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center"><Inbox className="mx-auto h-9 w-9 text-slate-400" /><p className="mt-3 text-sm text-slate-600">{filter === "new" ? "No new enquiries." : "Nothing handled yet."}</p></div>
      ) : visible.map((item) => (
        <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-slate-950">{item.name}</p><p className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{item.product_slug && <> · about <Link href={`/product/${item.product_slug}`} className="font-semibold text-blue-900 hover:underline">{item.product_slug}</Link></>}</p></div></div>
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{item.message}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {item.phone && <><a href={`tel:${item.phone}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-blue-50"><Phone className="h-4 w-4" />{item.phone}</a><a href={`https://wa.me/91${item.phone.slice(-10)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-200 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"><MessageCircle className="h-4 w-4" />WhatsApp</a></>}
            {item.email && <a href={`mailto:${item.email}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-blue-50"><Mail className="h-4 w-4" />{item.email}</a>}
            <button type="button" onClick={() => mark(item, item.status === "new" ? "handled" : "new")} className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#102b43] px-4 text-sm font-semibold text-white hover:bg-blue-900"><CheckCircle2 className="h-4 w-4" />{item.status === "new" ? "Mark handled" : "Reopen"}</button>
          </div>
        </article>
      ))}
    </section>
  );
}
