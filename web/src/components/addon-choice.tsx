"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { Product } from "@/lib/mock-data";

const AddonContext = createContext<{ withAddon: boolean; setWithAddon: (value: boolean) => void }>({ withAddon: false, setWithAddon: () => {} });

export const useAddonChoice = () => useContext(AddonContext);

export function AddonProvider({ children }: { children: ReactNode }) {
  const [withAddon, setWithAddon] = useState(false);
  return <AddonContext.Provider value={{ withAddon, setWithAddon }}>{children}</AddonContext.Provider>;
}

const rupees = (value: number) => `₹${value.toLocaleString("en-IN")}`;

export function ProductPrice({ product }: { product: Product }) {
  const { withAddon } = useAddonChoice();
  const extra = withAddon ? product.addon?.price ?? 0 : 0;
  if (product.price == null) return <span className="text-2xl font-bold text-blue-900">Price on request</span>;
  return (
    <>
      <span className="text-4xl font-black text-[#102b43]">{rupees(product.price + extra)}</span>
      {product.originalPrice != null && <span className="text-lg text-slate-400 line-through">{rupees(product.originalPrice + extra)}</span>}
    </>
  );
}

export function AddonOptions({ product }: { product: Product }) {
  const { withAddon, setWithAddon } = useAddonChoice();
  const { addon, price } = product;
  if (!addon) return null;
  const options = [
    { value: false, label: `Without ${addon.name}`, note: price != null ? rupees(price) : "" },
    { value: true, label: `With ${addon.name}`, note: price != null ? `${rupees(price + addon.price)} (+${rupees(addon.price)})` : "" },
  ];
  return (
    <fieldset className="mt-6">
      <legend className="text-sm font-semibold text-slate-800">Choose an option</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <label key={String(option.value)} className={`cursor-pointer rounded-xl border p-3 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-700 ${withAddon === option.value ? "border-[#102b43] bg-blue-50" : "border-slate-200 bg-white hover:border-blue-300"}`}>
            <input type="radio" name="addon" checked={withAddon === option.value} onChange={() => setWithAddon(option.value)} className="sr-only" />
            <span className="block font-semibold text-slate-900">{option.label}</span>
            <span className="mt-0.5 block text-xs text-slate-500">{option.note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
