"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";
import { getApiBaseUrl } from "@/lib/api-url";
import { categories as fallbackCategories, products as previewProducts, type Product } from "@/lib/mock-data";

type CategoryOption = { slug: string; name: string };

function useCategoryOptions() {
  const [options, setOptions] = useState<CategoryOption[]>(fallbackCategories);
  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/categories`).then((response) => response.json()).then((body) => {
      if (active && Array.isArray(body.items) && body.items.length) setOptions(body.items);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return options;
}
import { ProductPhoto } from "@/components/product-photo";

type ProductResponse = { items: Product[]; count: number };
type UploadedImages = { items: { url: string; path: string }[] };
const maxProductImages = 50;
const uploadBatchSize = 10;

function toSlug(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isStorageImage(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "kjsajbdkafuvqylpziii.supabase.co"
      && parsed.pathname.startsWith("/storage/v1/object/public/product-images/");
  } catch {
    return false;
  }
}

function ProductEditorForm({
  token,
  product,
  onSaved,
  onCancel,
  onError,
}: {
  token: string;
  product?: Product;
  onSaved: () => Promise<void>;
  onCancel?: () => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const categories = useCategoryOptions();
  const [chosenCategory, setCategorySlug] = useState(product?.categorySlug ?? "");
  const categorySlug = categories.some((category) => category.slug === chosenCategory) ? chosenCategory : categories[0]?.slug ?? "";
  const [images, setImages] = useState<string[]>(product?.images?.length ? product.images : (product?.image ? [product.image] : []));
  const [pendingImageDeletes, setPendingImageDeletes] = useState<string[]>([]);
  const [faqs, setFaqs] = useState(() => (product?.faqs ?? []).map((faq, index) => ({ ...faq, key: String(index) })));
  const [availability, setAvailability] = useState(product?.availability ?? "available");
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function uploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!selected.length) return;
    if (images.length + selected.length > maxProductImages) {
      onError(`A product can have up to ${maxProductImages} photos.`);
      return;
    }
    const invalid = selected.find((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024);
    if (invalid) {
      onError(`${invalid.name}: choose a JPG, PNG, or WebP image no larger than 2 MB.`);
      return;
    }
    setUploading(true);
    try {
      for (let offset = 0; offset < selected.length; offset += uploadBatchSize) {
        const body = new FormData();
        selected.slice(offset, offset + uploadBatchSize).forEach((file) => body.append("files", file));
        const result = await adminRequest<UploadedImages>("/api/admin/uploads", token, { method: "POST", body });
        setImages((current) => [...current, ...result.items.map((item) => item.url)]);
      }
      onError("");
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not upload product photos.");
    } finally {
      setUploading(false);
    }
  }

  function removeImage(index: number) {
    const image = images[index];
    if (isStorageImage(image)) setPendingImageDeletes((current) => [...current, image]);
    setImages((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }

  function moveImage(index: number, offset: number) {
    const destination = index + offset;
    if (destination < 0 || destination >= images.length) return;
    setImages((current) => {
      const ordered = [...current];
      [ordered[index], ordered[destination]] = [ordered[destination], ordered[index]];
      return ordered;
    });
  }

  function updateFaq(key: string, field: "question" | "answer", value: string) {
    setFaqs((current) => current.map((faq) => faq.key === key ? { ...faq, [field]: value } : faq));
  }

  function insertInDescription(marker: string) {
    const field = descriptionRef.current;
    if (!field) return;
    const before = field.value.slice(0, field.selectionStart);
    field.setRangeText(`${before && !before.endsWith("\n") ? "\n" : ""}${marker}`, field.selectionStart, field.selectionEnd, "end");
    field.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const priceValue = String(form.get("price") || "").trim();
    const originalPriceValue = String(form.get("original_price") || "").trim();
    const stockValue = String(form.get("stock") || "").trim();
    const tagline = String(form.get("tagline") || "").trim();
    const addonName = String(form.get("addon_name") || "").trim();
    const addonPrice = String(form.get("addon_price") || "").trim();
    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      category_slug: categorySlug,
      price: priceValue ? Number(priceValue) : null,
      original_price: originalPriceValue ? Number(originalPriceValue) : null,
      stock: stockValue ? Number(stockValue) : null,
      description: String(form.get("description") || "").trim(),
      is_active: form.get("is_active") === "on",
      images,
      ...(availability !== "available" || (product?.availability ?? "available") !== "available" ? { availability } : {}),
      ...(addonName || addonPrice || product?.addon ? { addon_name: addonName, addon_price: addonPrice ? Number(addonPrice) : null } : {}),
      // Sent only when there is something to save or clear, so other edits work before the migration is run.
      ...(tagline || product?.tagline ? { tagline } : {}),
      ...(faqs.length || product?.faqs?.length ? { faqs: faqs.map(({ question, answer }) => ({ question, answer })) } : {}),
    };
    try {
      await adminRequest(
        product ? `/api/admin/products/${encodeURIComponent(String(product.id))}` : "/api/admin/products",
        token,
        { method: product ? "PATCH" : "POST", body: JSON.stringify(payload) },
      );
      let cleanupFailed = false;
      for (const url of pendingImageDeletes) {
        try {
          await adminRequest("/api/admin/uploads", token, { method: "DELETE", body: JSON.stringify({ url }) });
        } catch {
          cleanupFailed = true;
        }
      }
      onError(cleanupFailed ? "Product saved, but one or more removed photos could not be deleted from storage." : "");
      await onSaved();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">Product name
        <input
          name="name"
          value={name}
          onChange={(event) => {
            const previousSlug = toSlug(name);
            const nextName = event.currentTarget.value;
            setName(nextName);
            if (!slug || slug === previousSlug) setSlug(toSlug(nextName));
          }}
          required
          maxLength={200}
          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm"
        />
      </label>
      <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Tagline (optional, shown under the name)
        <input name="tagline" maxLength={200} defaultValue={product?.tagline ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <label className="text-xs font-semibold text-slate-600">Slug
        <input name="slug" value={slug} onChange={(event) => setSlug(event.currentTarget.value)} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <label className="text-xs font-semibold text-slate-600">Category
        <select name="category_slug" value={categorySlug} onChange={(event) => setCategorySlug(event.currentTarget.value)} required className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm">
          {categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-slate-600">Price (blank = quote)
        <input name="price" type="number" min="0" step="0.01" defaultValue={product?.price ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <label className="text-xs font-semibold text-slate-600">Original price
        <input name="original_price" type="number" min="0" step="0.01" defaultValue={product?.originalPrice ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <label className="text-xs font-semibold text-slate-600">Stock
        <input name="stock" type="number" min="0" step="1" defaultValue={product?.stock ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-xs font-semibold text-slate-600">Stock status</legend>
        <div className="flex flex-wrap gap-2">
          {([["available", "Available"], ["coming_soon", "Coming soon"], ["sold_out", "Sold out"]] as const).map(([value, label]) =>
            <button key={value} type="button" aria-pressed={availability === value} onClick={() => setAvailability(value)} className={`min-h-9 rounded-lg border px-3 text-xs font-semibold ${availability === value ? "border-[#102b43] bg-[#102b43] text-white" : "border-slate-300 bg-white text-slate-700"}`}>{label}</button>)}
        </div>
      </fieldset>
      <label className="text-xs font-semibold text-slate-600">Add-on name (optional, e.g. Electric Lock)
        <input name="addon_name" maxLength={100} defaultValue={product?.addon?.name ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <label className="text-xs font-semibold text-slate-600">Add-on extra price (₹)
        <input name="addon_price" type="number" min="0" step="0.01" defaultValue={product?.addon?.price ?? ""} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
      </label>
      <div className="sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={`description-${product?.id ?? "new"}`} className="text-xs font-semibold text-slate-600">Description</label>
          <div className="flex gap-2">
            <button type="button" onClick={() => insertInDescription("## ")} className="min-h-8 border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700">+ Heading</button>
            <button type="button" onClick={() => insertInDescription("- ")} className="min-h-8 border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700">+ Bullet</button>
          </div>
        </div>
        <textarea ref={descriptionRef} id={`description-${product?.id ?? "new"}`} name="description" rows={10} maxLength={10000} defaultValue={product?.description ?? ""} placeholder={"## Key features\n- Automatic motor control\n- Easy installation\n\n## About\nShort description here."} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
        <p className="mt-1 text-xs text-slate-500">Start a line with ## for a section heading, or - for a bullet point.</p>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-xs font-semibold text-slate-600">FAQs (optional)</legend>
        {faqs.map((faq, index) => <div key={faq.key} className="mb-3 rounded-lg border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">FAQ {index + 1}</span>
            <button type="button" onClick={() => setFaqs((current) => current.filter((item) => item.key !== faq.key))} aria-label={`Delete FAQ ${index + 1}`} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50">
              <Trash2 className="h-3.5 w-3.5" />Delete
            </button>
          </div>
          <label className="mt-2 block text-xs font-semibold text-slate-600">Question
            <input required maxLength={300} value={faq.question} onChange={(event) => updateFaq(faq.key, "question", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
          </label>
          <label className="mt-2 block text-xs font-semibold text-slate-600">Answer
            <textarea required rows={2} maxLength={2000} value={faq.answer} onChange={(event) => updateFaq(faq.key, "answer", event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base font-normal text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" />
          </label>
        </div>)}
        <button type="button" disabled={faqs.length >= 20} onClick={() => setFaqs((current) => [...current, { question: "", answer: "", key: crypto.randomUUID() }])} className="inline-flex min-h-9 items-center gap-1.5 border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-800 disabled:opacity-60">
          <Plus className="h-3.5 w-3.5" />Add FAQ
        </button>
      </fieldset>

      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-xs font-semibold text-slate-600">Product photos (JPG, PNG, WebP; up to 2 MB each)</legend>
        <label className="inline-flex min-h-9 cursor-pointer items-center border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-cyan-800">
          {uploading ? "Uploading..." : "Choose photos"}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || images.length >= maxProductImages} onChange={uploadFiles} className="sr-only" />
        </label>
        <p className="mt-1 text-xs text-slate-500">{images.length}/{maxProductImages} photos. The first is the main storefront image. Use the arrows to reorder.</p>
        {images.length > 0 && <div className="mt-3 flex flex-wrap gap-3">
          {images.map((image, index) => <div key={`${image}-${index}`} className={`w-28 border bg-white p-2 ${index === 0 ? "border-cyan-800" : "border-slate-200"}`}>
            <ProductPhoto src={image} alt="" width={100} height={72} className="h-[72px] w-full object-contain" />
            <div className="mt-2 flex items-center justify-between gap-1">
              <span className="min-w-0 truncate text-[10px] font-semibold text-slate-600">{index === 0 ? "Main photo" : `Photo ${index + 1}`}</span>
              <div className="flex shrink-0">
                <button type="button" disabled={index === 0} onClick={() => moveImage(index, -1)} aria-label={`Move photo ${index + 1} earlier`} className="p-1 text-slate-600 disabled:opacity-30"><ArrowUp className="h-3 w-3" /></button>
                <button type="button" disabled={index === images.length - 1} onClick={() => moveImage(index, 1)} aria-label={`Move photo ${index + 1} later`} className="p-1 text-slate-600 disabled:opacity-30"><ArrowDown className="h-3 w-3" /></button>
                <button type="button" onClick={() => void removeImage(index)} aria-label={`Remove photo ${index + 1}`} className="p-1 text-red-600"><X className="h-3 w-3" /></button>
              </div>
            </div>
            {index > 0 && <button type="button" onClick={() => moveImage(index, -index)} className="mt-1 text-[10px] font-semibold text-cyan-900 hover:underline">Make main</button>}
          </div>)}
        </div>}
      </fieldset>

      <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
        <input name="is_active" type="checkbox" defaultChecked={product?.active !== false} className="h-4 w-4 accent-cyan-800" />
        Active on storefront
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button disabled={saving || uploading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-60">
          <Save className="h-4 w-4" />{saving ? "Saving..." : product ? "Save changes" : "Create product"}
        </button>
        {onCancel && <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700">Cancel</button>}
      </div>
    </form>
  );
}

export function AdminProductManager() {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [items, setItems] = useState<Product[]>(previewProducts);
  const [live, setLive] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [query, setQuery] = useState("");
  const visibleItems = items.filter((product) => !query.trim() || `${product.name} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function reload(accessToken: string) {
    const data = await adminRequest<ProductResponse>("/api/admin/products", accessToken);
    setItems(data.items);
    setLive(true);
  }

  useEffect(() => {
    if (!token) return;
    let active = true;
    adminRequest<ProductResponse>("/api/admin/products", token)
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setLive(true);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load products.");
      });
    return () => { active = false; };
  }, [token]);

  async function deleteProduct(product: Product) {
    if (!token || !window.confirm(`Permanently delete ${product.name}? Existing order history will be preserved.`)) return;
    try {
      await adminRequest(`/api/admin/products/${encodeURIComponent(String(product.id))}`, token, { method: "DELETE" });
      setError("");
      await reload(token);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete product.");
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">{live ? "Product catalog" : "Catalog preview"}</h2>
          <p className="mt-1 text-sm text-slate-500">{live ? `${items.length} products from the connected database.` : "Preview only until admin sign-in and Supabase are configured."}</p>
        </div>
        {token && <button type="button" onClick={() => setShowCreate((current) => !current)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#102b43] px-4 text-sm font-semibold text-white transition hover:bg-blue-900">
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{showCreate ? "Close" : "Add product"}
        </button>}
      </div>

      <label className="relative mb-5 block">
        <span className="sr-only">Search products</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="min-h-11 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200" />
      </label>

      {error && <p role="alert" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
      {showCreate && token && <div className="mb-6">
        <ProductEditorForm token={token} onSaved={async () => { setShowCreate(false); await reload(token); }} onCancel={() => setShowCreate(false)} onError={setError} />
      </div>}

      {!visibleItems.length ? <p className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">No products in the catalog.</p> : <div className="divide-y divide-slate-200">
        {visibleItems.map((product) => <div key={product.id} className="py-4">
          {token ? <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <ProductPhoto src={product.images?.[0] || product.image} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-lg bg-slate-100 object-contain p-1" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{product.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{product.category} · {product.price != null ? `₹${product.price.toLocaleString("en-IN")}` : "Price on request"} · {product.active === false ? "Hidden" : "Live"}{product.stock != null ? ` · ${product.stock} in stock` : ""}{product.availability === "coming_soon" ? " · Coming soon" : product.availability === "sold_out" ? " · Sold out" : ""}</p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => setEditingId(editingId === product.id ? null : product.id)} aria-expanded={editingId === product.id} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                  {editingId === product.id ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}{editingId === product.id ? "Close" : "Edit"}
                </button>
                <button type="button" onClick={() => void deleteProduct(product)} aria-label={`Permanently delete ${product.name}`} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-50">
                  <Trash2 className="h-3.5 w-3.5" /><span className="hidden sm:inline">Delete</span>
                </button>
              </div>
            </div>
            {editingId === product.id && <div className="mt-3"><ProductEditorForm key={product.id} token={token} product={product} onSaved={async () => { await reload(token); setEditingId(null); }} onCancel={() => setEditingId(null)} onError={setError} /></div>}
          </div> : <div className="flex items-center gap-3">
            <ProductPhoto src={product.image} alt="" width={56} height={56} className="h-14 w-14 shrink-0 bg-slate-100 object-contain p-1" />
            <div><p className="text-sm font-semibold text-slate-900">{product.name}</p><p className="text-xs text-slate-500">{product.category} · {product.active === false ? "Inactive" : "Active"}</p></div>
          </div>}
        </div>)}
      </div>}
    </section>
  );
}
