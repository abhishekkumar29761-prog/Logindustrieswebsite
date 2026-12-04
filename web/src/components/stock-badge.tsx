import { unavailableLabel } from "@/lib/availability";
import type { Product } from "@/lib/mock-data";

export function StockBadge({ product, className = "" }: { product: Pick<Product, "stock" | "availability">; className?: string }) {
  const unavailable = unavailableLabel(product);
  if (unavailable) return <span className={`inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 ${className}`}><span className="h-1.5 w-1.5 rounded-full bg-rose-500" />{unavailable}</span>;
  if (product.stock == null) return null;
  if (product.stock <= 5) return <span className={`inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 ${className}`}><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Only {product.stock} left</span>;
  return <span className={`inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 ${className}`}><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />In stock</span>;
}
