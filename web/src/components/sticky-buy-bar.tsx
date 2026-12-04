"use client";

import { AddToCartButton } from "@/components/add-to-cart-button";
import { useAddonChoice } from "@/components/addon-choice";
import type { Product } from "@/lib/mock-data";

export function StickyBuyBar({ product }: { product: Product }) {
  const { withAddon } = useAddonChoice();
  const price = product.price != null ? product.price + (withAddon ? product.addon?.price ?? 0 : 0) : null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-blue-100 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-16px_rgba(16,43,67,0.4)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-4">
        <div className="min-w-0 shrink-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Price</p>
          <p className="text-lg font-extrabold leading-tight text-[#102b43]">
            {price != null ? `₹${price.toLocaleString("en-IN")}` : "On request"}
          </p>
        </div>
        <div className="min-w-0 flex-1"><AddToCartButton product={product} /></div>
      </div>
    </div>
  );
}
