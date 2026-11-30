import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-20 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-blue-800">Error 404</p>
      <h1 className="mt-3 text-3xl font-extrabold text-slate-950 sm:text-4xl">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-base leading-7 text-slate-600">The link may be old, or the product may no longer be available.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products" className="inline-flex min-h-12 items-center rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white hover:bg-blue-900">Browse products</Link>
        <Link href="/" className="inline-flex min-h-12 items-center rounded-lg border border-slate-300 px-6 text-sm font-semibold text-slate-800 hover:bg-slate-50">Go to home</Link>
      </div>
    </main>
  );
}
