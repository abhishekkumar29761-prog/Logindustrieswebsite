"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2 } from "lucide-react";

import { getCustomerToken, getServerCustomerToken, subscribeToCustomerAuth } from "@/lib/auth-store";
import { getCartSnapshot, getServerCartSnapshot, parseCart, removeCartItem, setCartQuantity, clearCart, subscribeToCart } from "@/lib/cart-store";
import { products as previewProducts, type Product } from "@/lib/mock-data";
import { getCatalogProducts } from "@/lib/store-api";
import { getApiBaseUrl } from "@/lib/api-url";
import { ProductPhoto } from "@/components/product-photo";
import { unavailableLabel } from "@/lib/availability";

export function ShoppingCartPage() {
  const router = useRouter();
  const cartSnapshot = useSyncExternalStore(getCartSubscription, getCartSnapshot, getServerCartSnapshot);
  const token = useSyncExternalStore(subscribeToCustomerAuth, getCustomerToken, getServerCustomerToken);
  const [catalog, setCatalog] = useState<Product[]>(previewProducts);
  const [address, setAddress] = useState({ phone: "", street: "", city: "", postalCode: "" });
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [storeConfig, setStoreConfig] = useState<{ minOrder: number; servicePinPrefixes: string[]; deliveryFee: number; freeDeliveryAbove: number }>({ minOrder: 0, servicePinPrefixes: [], deliveryFee: 0, freeDeliveryAbove: 0 });

  useEffect(() => {
    let active = true;
    getCatalogProducts({ limit: 100 }).then(({ items }) => { if (active) setCatalog(items); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/store-config`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => { if (active && body) setStoreConfig({ minOrder: Number(body.minOrder) || 0, servicePinPrefixes: Array.isArray(body.servicePinPrefixes) ? body.servicePinPrefixes : [], deliveryFee: Number(body.deliveryFee) || 0, freeDeliveryAbove: Number(body.freeDeliveryAbove) || 0 }); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`${getApiBaseUrl()}/api/account/profile`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        const item = body?.item;
        if (!active || !item) return;
        const saved = item.shipping_address ?? {};
        setAddress((current) => ({
          phone: current.phone || item.phone || "",
          street: current.street || (typeof saved.address === "string" ? saved.address : ""),
          city: current.city || (typeof saved.city === "string" ? saved.city : ""),
          postalCode: current.postalCode || (typeof saved.postal_code === "string" ? saved.postal_code : ""),
        }));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [token]);

  const lines = parseCart(cartSnapshot);
  const cartProducts = lines.map((line) => ({
    line,
    product: lineProduct(catalog.find((item) => String(item.id) === line.productId), Boolean(line.withAddon)),
  }));
  const totalCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = cartProducts.reduce((sum, entry) => sum + (entry.product?.price ?? 0) * entry.line.quantity, 0);
  const quoteItems = cartProducts.filter(({ product }) => product?.price == null);
  // Stock is shared by the with and without lines of one product.
  const quantityOf = (productId: string) => lines.filter((line) => line.productId === productId).reduce((sum, line) => sum + line.quantity, 0);
  const stockProblems = cartProducts.filter(({ line, product }) => product && (unavailableLabel(product) || (product.stock != null && quantityOf(line.productId) > product.stock)));
  const deliveryFee = storeConfig.deliveryFee > 0 && !(storeConfig.freeDeliveryAbove > 0 && subtotal >= storeConfig.freeDeliveryAbove) ? storeConfig.deliveryFee : 0;
  const belowMinimum = storeConfig.minOrder > 0 && quoteItems.length === 0 && subtotal < storeConfig.minOrder;
  const quoteEmail = `mailto:industrieslog@gmail.com?${new URLSearchParams({
    subject: "Product price request",
    body: `Please share the current price and availability for:\n${quoteItems.map(({ line, product }) => `- ${product?.name || "Product"} (quantity: ${line.quantity})`).join("\n")}`,
  })}`;

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (!token) {
      setMessage("Sign in to place this order.");
      return;
    }
    if (!cartProducts.length || cartProducts.some(({ product }) => !product)) {
      setMessage("One or more cart items are unavailable. Remove them before checkout.");
      return;
    }
    if (stockProblems.length) {
      setMessage("Some items are not available in the quantity you chose. Please adjust the quantities first.");
      return;
    }
    if (belowMinimum) {
      setMessage(`Minimum order value for home delivery is ₹${storeConfig.minOrder.toLocaleString("en-IN")}.`);
      return;
    }
    if (storeConfig.servicePinPrefixes.length && !storeConfig.servicePinPrefixes.some((prefix) => address.postalCode.trim().startsWith(prefix))) {
      setMessage("Sorry, home delivery is not available for this PIN code yet. Please call us to check.");
      return;
    }
    if (quoteItems.length) {
      setMessage("Request a price for items marked “Price on request” before placing this order.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/account/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          items: cartProducts.map(({ line, product }) => ({ product_id: product!.id, quantity: line.quantity, with_addon: Boolean(line.withAddon) })),
          shipping_address: { phone: address.phone.trim(), address: address.street.trim(), city: address.city.trim(), postal_code: address.postalCode.trim() },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create order.");
      clearCart();
      router.push(`/user/orders/${result.item.id}?placed=1`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to place order. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="mb-8 border-b border-slate-200 pb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-800">Your shopping cart</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950 sm:text-4xl">Cart <span className="text-slate-400">({totalCount})</span></h1>
      </div>

      {!lines.length ? (
        <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/70 px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-slate-900">Your cart is empty</h2>
          <p className="mt-2 text-sm text-slate-600">Add a product from the catalog to start an order.</p>
          <Link href="/products" className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-[#102b43] px-6 text-sm font-semibold text-white transition hover:bg-blue-900">Browse products</Link>
        </section>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_0.8fr]">
          <section aria-label="Cart items" className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-4 sm:px-6">
            {cartProducts.map(({ line, product }) => product ? (
              <article key={`${line.productId}-${Boolean(line.withAddon)}`} className="flex gap-4 py-5 sm:gap-6">
                <Link href={`/product/${product.slug}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-white to-blue-50 sm:h-28 sm:w-28">
                  <ProductPhoto src={product.images?.[0] || product.image} alt={product.name} width={112} height={112} className="h-full w-full object-contain p-2" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-blue-800">{product.category}</p>
                  <Link href={`/product/${product.slug}`} className="mt-1 block font-semibold text-slate-950 hover:text-blue-900">{product.name}</Link>
                  <p className="mt-2 text-sm font-bold text-slate-900">{product.price == null ? "Price on request" : `₹${product.price.toLocaleString("en-IN")}`}</p>
                  {unavailableLabel(product) ? <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">{unavailableLabel(product)}. Please remove it.</p>
                    : product.stock != null && quantityOf(line.productId) > product.stock && <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">Only {product.stock} available. Reduce the quantity.</p>}
                  <div className="mt-3 flex items-center gap-2">
                    <button type="button" aria-label={`Decrease ${product.name} quantity`} onClick={() => setCartQuantity(line.productId, line.quantity - 1, line.withAddon)} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 text-slate-700 transition hover:bg-slate-100"><Minus className="h-3.5 w-3.5" /></button>
                    <span aria-label="Quantity" className="min-w-6 text-center text-sm font-semibold">{line.quantity}</span>
                    <button type="button" aria-label={`Increase ${product.name} quantity`} disabled={product.stock != null && quantityOf(line.productId) >= product.stock} onClick={() => setCartQuantity(line.productId, line.quantity + 1, line.withAddon)} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"><Plus className="h-3.5 w-3.5" /></button>
                    <button type="button" onClick={() => removeCartItem(line.productId, line.withAddon)} className="ml-2 inline-flex min-h-10 items-center gap-1 px-1 text-xs font-medium text-slate-500 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" />Remove</button>
                  </div>
                </div>
                <p className="hidden text-right text-sm font-bold text-slate-900 sm:block">{product.price == null ? "On request" : `₹${(product.price * line.quantity).toLocaleString("en-IN")}`}</p>
              </article>
            ) : (
              <article key={`${line.productId}-${Boolean(line.withAddon)}`} className="flex items-center justify-between gap-4 py-5">
                <p className="text-sm text-slate-600">A product in this cart is no longer available.</p>
                <button type="button" onClick={() => removeCartItem(line.productId, line.withAddon)} className="text-sm font-semibold text-red-700">Remove</button>
              </article>
            ))}
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-lg font-bold text-slate-950">Order summary</h2>
            <div className="mt-5 flex justify-between border-b border-slate-200 pb-4 text-sm text-slate-600"><span>Items subtotal</span><span className="font-semibold text-slate-900">₹{subtotal.toLocaleString("en-IN")}</span></div>
            {quoteItems.length > 0 && (
              <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3">
                <p className="text-xs leading-5 text-slate-700">Price is needed for {quoteItems.length} item{quoteItems.length === 1 ? "" : "s"} before checkout.</p>
                <a href={quoteEmail} className="mt-2 inline-flex text-sm font-semibold text-blue-900 underline underline-offset-4 hover:text-blue-700">
                  Request price by email
                </a>
              </div>
            )}
            <div className="mt-4 flex justify-between text-sm text-slate-600"><span>Home delivery</span>{deliveryFee > 0 ? <span className="font-semibold text-slate-900">₹{deliveryFee.toLocaleString("en-IN")}</span> : <span className="font-semibold text-emerald-700">Free</span>}</div>
            {deliveryFee > 0 && storeConfig.freeDeliveryAbove > 0 && <p className="mt-1 text-xs text-emerald-700">Add ₹{(storeConfig.freeDeliveryAbove - subtotal).toLocaleString("en-IN")} more for free delivery.</p>}
            <p className="mt-2 text-xs leading-5 text-slate-500">Our team will call you to confirm delivery and payment. No online payment is taken.</p>
            <div className="mt-5 border-t border-slate-200 pt-4 text-sm font-bold text-slate-950">Order total <span className="float-right">₹{(subtotal + deliveryFee).toLocaleString("en-IN")}</span></div>

            <form onSubmit={submitOrder} className="mt-6 space-y-4 border-t border-slate-200 pt-5">
              <h3 className="text-sm font-bold text-slate-900">Home delivery details</h3>
              <label className="block text-xs font-medium text-slate-600">Mobile number<input required type="tel" inputMode="tel" pattern="(\+?91[\s\-]?)?[6-9][0-9]{9}" title="Enter a 10-digit mobile number" value={address.phone} onChange={(event) => setAddress((current) => ({ ...current, phone: event.target.value }))} autoComplete="tel" placeholder="So we can call before delivery" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" /></label>
              <label className="block text-xs font-medium text-slate-600">Street address<input required value={address.street} onChange={(event) => setAddress((current) => ({ ...current, street: event.target.value }))} autoComplete="street-address" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-600">City<input required value={address.city} onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))} autoComplete="address-level2" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" /></label>
                <label className="block text-xs font-medium text-slate-600">PIN code<input required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} title="6-digit PIN code" value={address.postalCode} onChange={(event) => setAddress((current) => ({ ...current, postalCode: event.target.value }))} autoComplete="postal-code" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-3 text-base text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-200 sm:text-sm" /></label>
              </div>
              {token ? (
                <button type="submit" disabled={submitting || !cartProducts.length || quoteItems.length > 0 || stockProblems.length > 0 || belowMinimum} className="min-h-12 w-full rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900 disabled:opacity-50">{submitting ? "Submitting order..." : quoteItems.length ? "Price confirmation required" : stockProblems.length ? "Adjust quantities to continue" : belowMinimum ? `Minimum order ₹${storeConfig.minOrder.toLocaleString("en-IN")}` : "Place order · home delivery"}</button>
              ) : (
                <Link href="/user?next=/cart" className="flex min-h-12 items-center justify-center rounded-lg bg-[#102b43] px-5 text-sm font-semibold text-white transition hover:bg-blue-900">Sign in to place order</Link>
              )}
              {message && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">{message}</p>}
            </form>
          </aside>
        </div>
      )}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <Link href="/products" className="text-sm font-semibold text-slate-700 underline underline-offset-4 hover:text-blue-900">Continue shopping</Link>
        {lines.length > 0 && <button type="button" onClick={clearCart} className="text-sm text-slate-500 underline underline-offset-4 hover:text-red-700">Clear cart</button>}
      </div>
    </main>
  );
}

// Applies the chosen add-on to the name and price. A removed add-on makes the line unavailable.
function lineProduct(product: Product | undefined, withAddon: boolean): Product | undefined {
  if (!product || !withAddon) return product;
  if (!product.addon) return undefined;
  const { name, price } = product.addon;
  return { ...product, name: `${product.name} + ${name}`, price: product.price == null ? null : product.price + price };
}

function getCartSubscription(onChange: () => void) {
  return subscribeToCart(onChange);
}