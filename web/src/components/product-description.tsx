"use client";

import { useState } from "react";

import { parseDescription } from "@/lib/description";

export function ProductDescription({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false);
  const shouldCollapse = description.length > 400 || description.split("\n").length > 8;

  return (
    <section className="mt-6 border-t border-slate-200 pt-6">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">Product description</h2>
      <div className={`mt-3 space-y-3 text-sm leading-7 text-slate-600 ${shouldCollapse && !expanded ? "max-h-52 overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" : ""}`}>
        {parseDescription(description).map((block, index) => block.type === "heading"
          ? <h3 key={index} className="pt-1 text-base font-bold text-slate-900">{block.text}</h3>
          : block.type === "list"
            ? <ul key={index} className="list-disc space-y-1 pl-5">{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>
            : <p key={index} className="whitespace-pre-line">{block.text}</p>)}
      </div>
      {shouldCollapse && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
          className="mt-2 text-sm font-semibold text-cyan-900 underline-offset-4 hover:underline"
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </section>
  );
}
