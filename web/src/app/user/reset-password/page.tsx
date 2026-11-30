"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { PasswordInput } from "@/components/password-input";
import { getApiBaseUrl } from "@/lib/api-url";

let capturedToken: string | null | undefined;

// The email link carries a one-time token in the URL fragment. Read it once, then remove it from the address bar.
function readRecoveryToken() {
  if (capturedToken === undefined) {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    capturedToken = params.get("type") === "recovery" ? params.get("access_token") : null;
    if (capturedToken) window.history.replaceState(null, "", window.location.pathname);
  }
  return capturedToken;
}

const subscribeNothing = () => () => {};

export default function ResetPasswordPage() {
  const recoveryToken = useSyncExternalStore(subscribeNothing, readRecoveryToken, () => undefined);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recoveryToken) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    if (password !== String(form.get("confirm") || "")) { setError("The two passwords don't match."); return; }
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/reset-password`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${recoveryToken}` }, body: JSON.stringify({ password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error || "Could not update your password.");
      setDone(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "mt-2 w-full rounded-lg border border-slate-300 px-3 py-3 text-base outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm";

  return (
    <main className="mx-auto max-w-md px-5 py-14 sm:py-20">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {done ? (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="mt-4 text-xl font-bold text-slate-950">Password updated</h1>
            <p className="mt-2 text-sm text-slate-600">You can now sign in with your new password.</p>
            <Link href="/user" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white hover:bg-blue-900">Sign in to my account</Link>
            <Link href="/admin/login" className="mt-3 inline-block text-sm font-semibold text-slate-600 underline underline-offset-4">Store admin? Sign in here</Link>
          </div>
        ) : recoveryToken === undefined ? (
          <p className="text-center text-sm text-slate-500">Loading…</p>
        ) : recoveryToken === null ? (
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-950">This link isn&apos;t valid</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">The reset link is missing, already used, or has expired.</p>
            <Link href="/user/forgot-password" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white hover:bg-blue-900">Request a new link</Link>
          </div>
        ) : (
          <>
            <h1 className="text-xl font-bold text-slate-950">Choose a new password</h1>
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div><label htmlFor="new-password" className="block text-sm font-medium text-slate-700">New password</label><PasswordInput id="new-password" name="password" minLength={8} required autoComplete="new-password" className={inputClass} /></div>
              <div><label htmlFor="confirm-password" className="block text-sm font-medium text-slate-700">Confirm password</label><PasswordInput id="confirm-password" name="confirm" minLength={8} required autoComplete="new-password" className={inputClass} /></div>
              <p className="text-xs text-slate-500">At least 8 characters.</p>
              <button disabled={busy} className="min-h-12 w-full rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60">{busy ? "Saving…" : "Update password"}</button>
              {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">{error}</p>}
            </form>
          </>
        )}
      </div>
    </main>
  );
}
