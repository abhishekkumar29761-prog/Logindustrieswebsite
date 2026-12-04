import { ChevronDown } from "lucide-react";

export function ProductFaqs({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <section className="mt-6 border-t border-slate-200 pt-6">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">FAQs</h2>
      <div className="mt-3 divide-y divide-slate-200">
        {faqs.map((faq, index) => (
          <details key={index} className="group py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
              {faq.question}
              <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180" />
            </summary>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
