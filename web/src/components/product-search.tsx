"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

import { ProductPhoto } from "@/components/product-photo";
import { getApiBaseUrl } from "@/lib/api-url";

type Suggestion = { slug: string; name: string; category?: string; image?: string; images?: string[]; price: number | null };

export function ProductSearch({ onNavigate, autoFocus = false }: { onNavigate?: () => void; autoFocus?: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const term = query.trim();

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`${getApiBaseUrl()}/api/products?${new URLSearchParams({ q: term, limit: "5" })}`, { signal: controller.signal });
        const body = response.ok ? await response.json() : { items: [] };
        setResults(Array.isArray(body.items) ? body.items : []);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [term]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!term) return;
    onNavigate?.();
    router.push(`/products?q=${encodeURIComponent(term)}`);
  }

  const showPanel = term.length >= 2;

  return (
    <div className="relative w-full">
      <form role="search" onSubmit={submit} className="relative">
        <label htmlFor="site-search" className="sr-only">Search products</label>
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          id="site-search"
          type="search"
          value={query}
          onChange={(event) => { setQuery(event.target.value); if (event.target.value.trim().length < 2) setResults([]); }}
          placeholder="Search water controllers, locks, dispensers…"
          autoComplete="off"
          enterKeyHint="search"
          className="min-h-12 w-full rounded-full border border-slate-300 bg-white pl-12 pr-24 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-200"
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); setResults([]); inputRef.current?.focus(); }} className="absolute right-[4.25rem] top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-500 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        )}
        <button type="submit" className="absolute right-1.5 top-1/2 inline-flex h-9 -translate-y-1/2 items-center rounded-full bg-[#102b43] px-4 text-sm font-semibold text-white transition hover:bg-blue-900">Search</button>
      </form>

      {showPanel && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          {loading && !results.length ? (
            <p className="px-4 py-5 text-sm text-slate-500">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-5 text-sm text-slate-600">No products found for “{term}”. Try a different word.</p>
          ) : (
            <>
              <ul>
                {results.map((item) => (
                  <li key={item.slug}>
                    <Link href={`/product/${item.slug}`} onClick={onNavigate} className="flex items-center gap-3 px-4 py-3 transition hover:bg-blue-50">
                      <ProductPhoto src={item.images?.[0] || item.image || ""} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-lg bg-slate-100 object-contain p-1" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">{item.name}</span>
                        <span className="block text-xs text-slate-500">{item.price != null ? `₹${Number(item.price).toLocaleString("en-IN")}` : "Price on request"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={`/products?q=${encodeURIComponent(term)}`} onClick={onNavigate} className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-semibold text-blue-900 hover:bg-blue-50">See all results for “{term}”</Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
