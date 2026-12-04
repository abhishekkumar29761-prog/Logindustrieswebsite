import Link from "next/link";
import { BadgePercent } from "lucide-react";

import { AddToCartButton } from "@/components/add-to-cart-button";
import { ProductPhoto } from "@/components/product-photo";
import { StockBadge } from "@/components/stock-badge";
import { unavailableLabel } from "@/lib/availability";
import type { Product } from "@/lib/mock-data";

export function ProductCard({ product }: { product: Product }) {
  const href = `/product/${product.slug}`;
  const discount =
    product.originalPrice != null && product.price != null && product.originalPrice > product.price
      ? Math.round((1 - product.price / product.originalPrice) * 100)
      : null;

  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-20px_rgba(16,43,67,0.5)] transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_18px_38px_-22px_rgba(16,43,67,0.4)]">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-white via-blue-50/60 to-sky-100/70">
        <ProductPhoto
          src={product.images?.[0] || product.image}
          alt=""
          width={640}
          height={640}
          className="h-full w-full object-contain p-5 transition duration-500 group-hover:scale-[1.06] sm:p-7"
        />
        {product.originalPrice != null && product.price != null && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-blue-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            <BadgePercent className="h-3.5 w-3.5" /> {discount ? `${discount}% off` : "Special price"}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-blue-800">{product.category}</span>
        <h3 className="mt-1.5 line-clamp-2 min-h-12 text-base font-bold leading-6 text-slate-900">
          <Link href={href} className="rounded-sm transition-colors after:absolute after:inset-0 hover:text-blue-900">
            {product.name}
          </Link>
        </h3>

        {(unavailableLabel(product) || (product.stock != null && product.stock <= 5)) && <StockBadge product={product} className="mb-2" />}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="min-w-0">
            {product.price != null ? (
              <>
                <span className="block text-lg font-extrabold tracking-tight text-[#102b43]">₹{product.price.toLocaleString("en-IN")}</span>
                {product.originalPrice != null && (
                  <span className="block text-xs text-slate-500 line-through">₹{product.originalPrice.toLocaleString("en-IN")}</span>
                )}
              </>
            ) : (
              <span className="text-sm font-semibold text-blue-800">Price on request</span>
            )}
          </div>
          <div className="relative z-10">
            {product.addon && !unavailableLabel(product)
              ? <Link href={href} className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-[#102b43] bg-[#102b43] px-4 text-sm font-semibold text-white transition hover:bg-blue-900">Options</Link>
              : <AddToCartButton product={product} compact />}
          </div>
        </div>
      </div>
    </article>
  );
}
