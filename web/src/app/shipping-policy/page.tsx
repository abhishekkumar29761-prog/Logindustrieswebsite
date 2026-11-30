import type { Metadata } from "next";

import { InfoPage } from "@/components/info-page";
import { canonicalMetadata, publicRoutes } from "@/lib/seo";

export const metadata: Metadata = {
  ...canonicalMetadata(publicRoutes.shipping),
  title: "Shipping Policy | LOG Industries",
  description: "Information about order confirmation and shipping arrangements at LOG Industries.",
};

export default function ShippingPolicyPage() {
  return (
    <InfoPage
      title="Shipping Policy"
      intro="Our team will confirm order details, shipping, and payment arrangements separately."
      sections={[
        {
          title: "Order and delivery confirmation",
          paragraphs: [
            "Submitting an order or enquiry through the store is not by itself confirmation of availability, dispatch, or delivery timing.",
            "Our team will confirm order details, shipping, and payment arrangements separately.",
          ],
        },
      ]}
    />
  );
}
