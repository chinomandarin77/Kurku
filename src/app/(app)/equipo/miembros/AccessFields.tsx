"use client";

import { AREAS, LEVEL_LABEL, type Level, type StaffAccess } from "@/lib/staff-access";

/** Qué ve y qué edita una persona del staff, área por área. */
export default function AccessFields({ value, onChange }: { value: StaffAccess; onChange: (v: StaffAccess) => void }) {
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {AREAS.map((a) => {
        const levels: Level[] = a.min ? ["view", "edit"] : ["none", "view", "edit"];
        return (
          <li key={a.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5">
            <div>
              <p className="text-sm font-medium text-ink">{a.label}</p>
              <p className="text-xs text-ink-3">{a.hint}</p>
            </div>
            <div role="radiogroup" aria-label={a.label} className="flex rounded-lg border border-line p-0.5 text-xs font-medium">
              {levels.map((l) => {
                const on = value[a.key] === l;
                return (
                  <button
                    key={l}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => onChange({ ...value, [a.key]: l })}
                    className={`min-h-8 whitespace-nowrap rounded-md px-2.5 transition ${
                      !on ? "text-ink-3 hover:text-ink" : l === "none" ? "bg-ink-2 text-white" : "bg-brand-soft text-brand-text"
                    }`}
                  >
                    {LEVEL_LABEL[l]}
                  </button>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
