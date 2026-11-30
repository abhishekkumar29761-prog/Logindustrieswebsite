"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { ImagePlus, Plus, Save, Tags, Trash2 } from "lucide-react";

import { ProductPhoto } from "@/components/product-photo";
import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";
import { getApiBaseUrl } from "@/lib/api-url";

type Category = { slug: string; name: string; image_url: string | null; sort_order?: number };

const input = "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm";

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function CategoryRow({ category, token, onChanged, onError }: { category: Category; token: string; onChanged: () => void; onError: (message: string) => void }) {
  const [name, setName] = useState(category.name);
  const [order, setOrder] = useState(String(category.sort_order ?? 0));
  const [image, setImage] = useState(category.image_url ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = name.trim() !== category.name || Number(order) !== (category.sort_order ?? 0) || image !== (category.image_url ?? "");

  async function uploadImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) { onError("Choose a JPG, PNG, or WebP image up to 2 MB."); return; }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("files", file);
      const result = await adminRequest<{ items: { url: string }[] }>("/api/admin/uploads", token, { method: "POST", body });
      setImage(result.items[0].url);
      onError("");
    } catch (reason) { onError(reason instanceof Error ? reason.message : "Upload failed."); } finally { setBusy(false); }
  }

  async function save() {
    setBusy(true);
    try {
      await adminRequest(`/api/admin/categories/${encodeURIComponent(category.slug)}`, token, { method: "PATCH", body: JSON.stringify({ name: name.trim(), sort_order: Number(order) || 0, image_url: image || null }) });
      onError("");
      onChanged();
    } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not save category."); } finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm(`Delete the “${category.name}” category? This only works when it has no products.`)) return;
    setBusy(true);
    try {
      await adminRequest(`/api/admin/categories/${encodeURIComponent(category.slug)}`, token, { method: "DELETE" });
      onError("");
      onChanged();
    } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not delete category."); } finally { setBusy(false); }
  }

  return (
    <li className="flex flex-wrap items-center gap-4 py-4">
      <label className="relative grid h-16 w-16 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:border-blue-400">
        {image ? <ProductPhoto src={image} alt="" width={64} height={64} className="h-full w-full object-contain p-1" /> : <ImagePlus className="h-5 w-5 text-slate-400" />}
        <span className="sr-only">Change image for {category.name}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} disabled={busy} className="sr-only" />
      </label>
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_90px]">
        <label className="text-xs font-semibold text-slate-600">Name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} className={input} /></label>
        <label className="text-xs font-semibold text-slate-600">Order<input value={order} onChange={(event) => setOrder(event.target.value)} type="number" step="1" className={input} /></label>
      </div>
      <div className="flex items-center gap-2">
        {dirty && <button type="button" disabled={busy || !name.trim()} onClick={save} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#102b43] px-4 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"><Save className="h-4 w-4" />Save</button>}
        <button type="button" disabled={busy} onClick={remove} aria-label={`Delete ${category.name}`} className="inline-flex min-h-11 items-center rounded-lg border border-red-200 px-3 text-red-700 hover:bg-red-50 disabled:opacity-60"><Trash2 className="h-4 w-4" /></button>
      </div>
      <p className="w-full text-xs text-slate-500">Link: /products?category={category.slug}</p>
    </li>
  );
}

export function AdminCategoryManager() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [items, setItems] = useState<Category[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/categories`, { cache: "no-store" })
      .then((response) => response.json())
      .then((body) => { if (active) setItems(Array.isArray(body.items) ? body.items : []); })
      .catch(() => { if (active) setError("Could not load categories."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [version]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name") || "").trim();
    setCreating(true);
    try {
      await adminRequest("/api/admin/categories", token, { method: "POST", body: JSON.stringify({ slug: toSlug(name), name, sort_order: items.length + 1 }) });
      form.reset();
      setError("");
      setVersion((current) => current + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add category."); } finally { setCreating(false); }
  }

  if (!token) return <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><Tags className="h-9 w-9 text-slate-400" /><h2 className="mt-4 text-lg font-semibold text-slate-950">Sign in to manage categories</h2><Link href="/admin/login" className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white">Admin sign in</Link></section>;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-slate-950">Collections</h2>
      <p className="mt-1 text-sm text-slate-500">These appear on the homepage and as filters on the products page. The image is shown in the homepage carousel — if you leave it empty, a product photo is used.</p>
      <form onSubmit={create} className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600">New category name<input name="name" required maxLength={120} placeholder="e.g. Water Level Sensors" className={input} /></label>
        <button disabled={creating} className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"><Plus className="h-4 w-4" />{creating ? "Adding…" : "Add category"}</button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading…</p> : <ul className="mt-4 divide-y divide-slate-100">{items.map((category) => <CategoryRow key={`${category.slug}-${version}`} category={category} token={token} onChanged={() => setVersion((current) => current + 1)} onError={setError} />)}</ul>}
    </section>
  );
}
