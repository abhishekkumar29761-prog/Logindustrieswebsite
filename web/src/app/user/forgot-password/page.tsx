"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";

import { getApiBaseUrl } from "@/lib/api-url";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const email = String(new FormData(event.currentTarget).get("email") || "").trim();
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/forgot-password`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || "Could not send the reset link.");
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send the reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-14 sm:py-20">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-950">Check your email</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">If an account exists for that address, we&apos;ve sent a link to choose a new password. It can take a minute to arrive — check spam too.</p>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold text-slate-950">Forgot your password?</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">Enter your account email and we&apos;ll send you a link to reset it.</p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block text-sm font-medium text-slate-700">Email address
                <input name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-base outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
              </label>
              <button disabled={busy} className="min-h-12 w-full rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60">{busy ? "Sending…" : "Send reset link"}</button>
              {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">{error}</p>}
            </form>
          </>
        )}
        <p className="mt-6 text-center text-sm"><Link href="/user" className="font-semibold text-blue-900 underline underline-offset-4">Back to sign in</Link></p>
      </div>
    </main>
  );
}
