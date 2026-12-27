"use client";

import { useRouter } from "next/navigation";

/** Selector "Ver: todo el equipo / un deportista" del calendario del equipo. */
export default function AthleteFilter({
  athletes,
  groups = [],
  value,
  hrefFor,
}: {
  athletes: { id: string; full_name: string }[];
  groups?: { id: string; name: string }[];
  value: string;
  /** URL para cada opción ("" = todo el equipo); se arma en el servidor */
  hrefFor: Record<string, string>;
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-ink-2">
      <span className="shrink-0">Ver</span>
      <select
        value={value}
        onChange={(e) => router.push(hrefFor[e.target.value] ?? hrefFor[""])}
        className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand"
      >
        <option value="">Todo el equipo</option>
        {groups.length > 0 && (
          <optgroup label="Grupos">
            {groups.map((g) => (
              <option key={g.id} value={`g:${g.id}`}>
                {g.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Deportistas">
          {athletes.map((a) => (
            <option key={a.id} value={a.id}>
              {a.full_name}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
