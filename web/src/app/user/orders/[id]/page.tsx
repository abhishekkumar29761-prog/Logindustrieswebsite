import { Suspense } from "react";

import { OrderDetail } from "@/components/order-detail";

export const metadata = { title: "Your order | LOG Industries", robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<p className="py-24 text-center text-sm text-slate-500">Loading your order…</p>}><OrderDetail orderId={id} /></Suspense>;
}
