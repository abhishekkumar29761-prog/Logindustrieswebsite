"use client";

import { useEffect, useState } from "react";
import { Check, ShoppingCart } from "lucide-react";

import { addCartItem, getCartSnapshot, parseCart } from "@/lib/cart-store";
import type { Product } from "@/lib/mock-data";
import { useAddonChoice } from "@/components/addon-choice";
import { unavailableLabel } from "@/lib/availability";

export function AddToCartButton({ product, compact = false }: { product: Product; compact?: boolean }) {
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 2000);
    return () => window.clearTimeout(timer);
  }, [added]);

  const unavailable = unavailableLabel(product);
  const soldOut = unavailable !== null;
  const choice = useAddonChoice();
  const withAddon = Boolean(product.addon) && choice.withAddon;
  const [limitHit, setLimitHit] = useState(false);

  function add() {
    const inCart = parseCart(getCartSnapshot()).filter((line) => line.productId === String(product.id)).reduce((sum, line) => sum + line.quantity, 0);
    if (product.stock != null && inCart >= product.stock) {
      setLimitHit(true);
      return;
    }
    setLimitHit(false);
    addCartItem(product.id, withAddon);
    setAdded(true);
  }

  return (
    <button
      type="button"
      onClick={add}
      disabled={soldOut}
      aria-label={soldOut ? `${product.name}: ${unavailable}` : `Add ${product.name} to cart`}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition duration-200 active:scale-[0.98] ${compact ? "min-h-10 shrink-0" : "min-h-12 w-full text-base"} ${soldOut ? "border-slate-200 bg-slate-100 text-slate-500" : limitHit ? "border-amber-600 bg-amber-600 text-white" : added ? "border-emerald-700 bg-emerald-700 text-white" : "border-[#102b43] bg-[#102b43] text-white hover:border-blue-900 hover:bg-blue-900"}`}
    >
      {added && !soldOut ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
      <span aria-live="polite">{unavailable ? unavailable : limitHit ? "Max in stock" : added ? "Added" : compact ? "Add" : "Add to cart"}</span>
    </button>
  );
}
