"use client";

import { scaleRange, type Answers, type Question } from "@/lib/forms";

type V = Answers[string] | undefined;

/** Una pregunta como la ve el deportista. */
export default function QuestionField({ q, value, onChange }: { q: Question; value: V; onChange: (v: V) => void }) {
  const legend = (
    <legend className="mb-2 text-sm font-medium text-ink">
      {q.label}
      {q.required && <span className="text-brand-text"> *</span>}
    </legend>
  );
  const pill = (active: boolean) =>
    `rounded-lg border px-3 py-2 text-sm font-medium transition focus-within:outline-2 focus-within:outline-brand-strong ${
      active ? "border-brand-strong bg-brand-strong text-white" : "border-line bg-surface text-ink-2 hover:border-brand"
    }`;

  if (q.type === "scale") {
    const { min, max } = scaleRange(q);
    const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return (
      <fieldset>
        {legend}
        <div className="flex flex-wrap gap-1.5">
          {nums.map((n) => (
            <label key={n} className={`${pill(value === n)} min-w-11 cursor-pointer text-center`}>
              <input type="radio" name={q.id} className="sr-only" checked={value === n} onChange={() => onChange(n)} />
              {n}
            </label>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-ink-3" style={{ maxWidth: nums.length * 50 }}>
          <span>Bajo</span>
          <span>Alto</span>
        </div>
      </fieldset>
    );
  }
  if (q.type === "yesno") {
    return (
      <fieldset>
        {legend}
        <div className="flex gap-2">
          {[
            { v: true, t: "Sí" },
            { v: false, t: "No" },
          ].map((o) => (
            <label key={o.t} className={`${pill(value === o.v)} w-20 cursor-pointer text-center`}>
              <input type="radio" name={q.id} className="sr-only" checked={value === o.v} onChange={() => onChange(o.v)} />
              {o.t}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (q.type === "choice") {
    return (
      <fieldset>
        {legend}
        <div className="flex flex-wrap gap-2">
          {(q.options ?? []).filter(Boolean).map((o) => (
            <label key={o} className={`${pill(value === o)} cursor-pointer`}>
              <input type="radio" name={q.id} className="sr-only" checked={value === o} onChange={() => onChange(o)} />
              {o}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-ink">
        {q.label}
        {q.required && <span className="text-brand-text"> *</span>}
      </span>
      {q.type === "number" ? (
        <input
          type="number"
          inputMode="decimal"
          step="any"
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(e.target.value)}
          className="w-40 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
        />
      ) : (
        <textarea
          rows={2}
          value={value == null ? "" : String(value)}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
        />
      )}
    </label>
  );
}
