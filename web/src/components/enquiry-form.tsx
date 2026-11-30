"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Send } from "lucide-react";

import { getApiBaseUrl } from "@/lib/api-url";

const field = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm";

export function EnquiryForm({ productSlug, defaultMessage = "" }: { productSlug?: string; defaultMessage?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setState("sending");
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"), phone: String(data.get("phone") || "").trim() || undefined,
          email: String(data.get("email") || "").trim() || undefined, message: data.get("message"), product_slug: productSlug,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || "Could not send your message.");
      form.reset();
      setState("sent");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send your message.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
        <h3 className="mt-3 font-bold text-emerald-900">Message sent</h3>
        <p className="mt-1 text-sm text-emerald-800">Thanks! We&apos;ll get back to you shortly.</p>
        <button type="button" onClick={() => setState("idle")} className="mt-4 text-sm font-semibold text-emerald-900 underline underline-offset-4">Send another message</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">Your name<input name="name" required minLength={2} maxLength={120} autoComplete="name" className={field} /></label>
        <label className="block text-sm font-medium text-slate-700">Mobile number<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="10-digit number" className={field} /></label>
      </div>
      <label className="block text-sm font-medium text-slate-700">Email <span className="font-normal text-slate-400">(optional if you gave a mobile number)</span><input name="email" type="email" autoComplete="email" className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">How can we help?<textarea name="message" required minLength={10} maxLength={2000} rows={4} defaultValue={defaultMessage} placeholder="Tell us the product and what you need to know" className={field} /></label>
      <button disabled={state === "sending"} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60 sm:w-auto"><Send className="h-4 w-4" />{state === "sending" ? "Sending…" : "Send message"}</button>
      {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">{error}</p>}
    </form>
  );
}
