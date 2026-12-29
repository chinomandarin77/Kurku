"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui";
import { PANEL_WIDGETS, type WidgetId } from "./widgets";
import { savePanel } from "./actions";

/** "Editar panel": elegir qué tarjetas se ven y en qué orden. */
export default function PanelEditor({ current, available }: { current: WidgetId[]; available: WidgetId[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // visibles en su orden, y después las ocultas
  const initial = [...current, ...available.filter((id) => !current.includes(id))];
  const [order, setOrder] = useState<WidgetId[]>(initial);
  const [on, setOn] = useState<Set<WidgetId>>(new Set(current));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const move = (i: number, d: -1 | 1) =>
    setOrder((o) => {
      const j = i + d;
      if (j < 0 || j >= o.length) return o;
      const c = [...o];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  function save() {
    setError(null);
    start(async () => {
      const r = await savePanel(order.filter((id) => on.has(id)));
      if (r.error) return setError(r.error);
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink-2 transition hover:border-brand hover:text-ink"
      >
        Editar panel
      </button>
    );
  }

  return (
    <div className="w-full rounded-[14px] border border-brand/40 bg-surface p-4 shadow-sm">
      <p className="mb-3 text-sm text-ink-2">Elige qué quieres ver en tu panel y ordénalo con las flechas.</p>
      <ul className="divide-y divide-line">
        {order.map((id, i) => {
          const w = PANEL_WIDGETS.find((x) => x.id === id)!;
          return (
            <li key={id} className="flex items-center gap-3 py-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={on.has(id)}
                  onChange={() =>
                    setOn((s) => {
                      const n = new Set(s);
                      if (n.has(id)) n.delete(id);
                      else n.add(id);
                      return n;
                    })
                  }
                />
                <span className="min-w-0">
                  <span className={`block font-medium ${on.has(id) ? "text-ink" : "text-ink-3"}`}>{w.label}</span>
                  <span className="block truncate text-xs text-ink-3">{w.hint}</span>
                </span>
              </label>
              <button type="button" aria-label={`Subir ${w.label}`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-2 py-1 text-ink-3 hover:bg-sunken hover:text-ink disabled:opacity-30">↑</button>
              <button type="button" aria-label={`Bajar ${w.label}`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="rounded px-2 py-1 text-ink-3 hover:bg-sunken hover:text-ink disabled:opacity-30">↓</button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-bad-text">{error}</p>}
      <div className="mt-3 flex items-center gap-3">
        <Button type="button" variant="primary" disabled={pending} onClick={save}>
          {pending ? "Guardando…" : "Guardar panel"}
        </Button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm text-ink-3 hover:text-ink">
          Cancelar
        </button>
      </div>
    </div>
  );
}
