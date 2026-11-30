import { InfoPage } from "@/components/info-page";
import { canonicalMetadata, publicRoutes } from "@/lib/seo";

export const metadata = {
  ...canonicalMetadata(publicRoutes.refund),
  title: "Refund, Returns, Cancellation and Warranty Policy | LOG Industries",
  description: "How LOG Industries handles order cancellations, returns, replacements, warranty claims and refunds.",
};

export default function RefundPolicyPage() {
  return (
    <InfoPage
      title="Refund, Returns, Cancellation and Warranty Policy"
      intro="We want product issues to be handled quickly and fairly. This policy explains how cancellations, returns, replacements, warranty claims and refunds work at LOG Industries."
      sections={[
        {
          title: "1. Cancellations",
          paragraphs: [
            <ul key="cancellations" className="list-disc space-y-2 pl-5">
              <li>Before dispatch, you can cancel an order by contacting us with your order number.</li>
              <li>After dispatch, cancellation is not always possible. You may be able to refuse delivery or raise a return request under this policy.</li>
              <li>We may cancel or reject an order if the item is out of stock, your PIN code is not serviceable, we suspect fraud, there is a clear pricing or listing error, or we cannot verify necessary information.</li>
              <li>If we cancel an order for these reasons, we will refund the amount already collected. Any amount we keep will be limited to what the law permits and will have been clearly shown at purchase.</li>
            </ul>,
            <>To cancel or ask about a refund, call <a href="tel:+919910252540" className="font-semibold text-cyan-900 hover:underline">+91 99102 52540</a> or email <a href="mailto:industrieslog@gmail.com" className="font-semibold text-cyan-900 hover:underline">industrieslog@gmail.com</a>.</>,
          ],
        },
        {
          title: "2. Returns and replacements",
          paragraphs: [
            "You can report any of these problems within the return period shown on the product page or your invoice, counted from the delivery date:",
            <ul key="return-reasons" className="list-disc space-y-2 pl-5">
              <li>the product arrived damaged or broken</li>
              <li>the wrong product, model, specification or variant was supplied</li>
              <li>a manufacturing defect, or the product fails on first use</li>
              <li>an accessory or part shown as included is missing</li>
            </ul>,
            "Please send your order number, a description of the problem, and clear photos or a video. An unboxing video is helpful evidence if you have one, but we will not reject a request only because you do not. We will acknowledge a complete request and explain whether we propose a replacement, repair or refund after checking it.",
            "This return period is our own policy. It does not replace any longer rights you have under warranty or consumer law.",
          ],
        },
        {
          title: "3. Eligibility and packaging",
          paragraphs: [
            "Where applicable, returned items should include all original parts, accessories, manuals, the invoice or proof of purchase, and the original packaging. We may test the product to confirm a defect. Please do not modify or repair it, or let anyone else do so, before we inspect it.",
            "We may decline a return or warranty claim if inspection shows:",
            <ul key="claim-exclusions" className="list-disc space-y-2 pl-5">
              <li>the wrong voltage, size, door weight, tank setup or installation method was used for the product</li>
              <li>installation or use went against the instruction manual</li>
              <li>damage from accident, liquid, fire, pests, power surge, corrosion or impact</li>
              <li>tampering, unauthorised repair, an altered serial number, or normal wear</li>
              <li>missing, used-up or expired consumables, where a defect is not proven</li>
              <li>use outside the product&apos;s stated purpose</li>
            </ul>,
            "We apply these reasons only where they are true. They do not take away your legal rights for defective goods or deficient services.",
            "Made-to-order or specially sized products cannot be returned just for a change of mind, unless they are wrong or defective. This is shown before you order.",
          ],
        },
        {
          title: "4. Installation",
          paragraphs: [
            "Some products, such as hydraulic door closers and water level controllers, need installation that matches their specification and may need a professional. If you are unsure whether a product suits your door, tank or setup, contact us before use. Our technical guidance does not replace the product instructions or professional installation where needed. We will assess the fault, installation, compatibility and warranty evidence fairly.",
          ],
        },
        {
          title: "5. Warranty",
          paragraphs: [
            "The warranty period and coverage for each product are stated on its product page and invoice. A warranty generally covers genuine manufacturing defects during that period. It may need proof of purchase, inspection, or return of the faulty part. Any transport or on-site service charge that applies is stated up front.",
            "Warranty remedies can be repair, replacement of a part, a replacement product, or a refund, depending on the product and applicable law.",
          ],
        },
        {
          title: "6. Refund method and timing",
          paragraphs: [
            <ul key="refund-method" className="list-disc space-y-2 pl-5">
              <li>Approved refunds go to your original payment method where legally and technically possible.</li>
              <li>For Cash on Delivery orders, we refund by bank transfer or UPI after verifying your account details.</li>
              <li>Where a product must be returned first, we process the refund or replacement after we receive and inspect it. We will tell you the expected timeline when we approve your request. Your bank or payment provider may take extra time to show the amount.</li>
              <li>We refund shipping charges only where this policy or the law requires it.</li>
              <li>If we decline a refund or replacement, we will tell you why.</li>
            </ul>,
            "If money was deducted but no order was confirmed, contact us with the transaction ID. Your bank or payment gateway reverses failed transactions within its own timelines, and we will help you trace the status.",
          ],
        },
        {
          title: "7. Your consumer rights",
          paragraphs: [
            "This policy does not remove or reduce any right you have under the Consumer Protection Act, 2019, the Consumer Protection (E-Commerce) Rules, or other mandatory law. If a complaint is not resolved, you may approach the appropriate consumer authority.",
          ],
        },
        {
          title: "8. Contact us",
          paragraphs: [
            <>LOG Industries<br />172 Chand Nagar, New Delhi - 110018, India<br />Phone / WhatsApp: <a href="tel:+919910252540" className="font-semibold text-cyan-900 hover:underline">+91 99102 52540</a><br />Email: <a href="mailto:industrieslog@gmail.com" className="font-semibold text-cyan-900 hover:underline">industrieslog@gmail.com</a></>,
          ],
        },
      ]}
    />
  );
}
