"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-20 text-center">
      <h1 className="text-3xl font-extrabold text-slate-950">Something went wrong</h1>
      <p className="mt-3 text-base leading-7 text-slate-600">We couldn&apos;t load this page. Please try again — if it keeps happening, call us on +91 99102 52510.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white hover:bg-blue-900">Try again</button>
        <Link href="/" className="inline-flex min-h-12 items-center rounded-lg border border-slate-300 px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50">Go to home</Link>
      </div>
    </main>
  );
}
