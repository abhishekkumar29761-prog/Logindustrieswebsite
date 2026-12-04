import type { Product } from "@/lib/mock-data";

/** Why a product cannot be ordered right now, or null when it can. */
export function unavailableLabel(product: Pick<Product, "stock" | "availability">) {
  if (product.availability === "coming_soon") return "Coming soon";
  if (product.availability === "sold_out") return "Sold out";
  return product.stock != null && product.stock <= 0 ? "Out of stock" : null;
}
