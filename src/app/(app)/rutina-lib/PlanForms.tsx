"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { weekdaysLabel } from "@/lib/forms";
import { assignForm } from "../formularios/actions";
import { rajdhani } from "../fonts";
import { Button } from "../ui";
import type { PlanForm } from "./data";

/** Formularios que responde el deportista junto con su plan. Se guardan al momento, sin «Guardar». */
export default function PlanForms({
  forms,
  canEdit,
  athleteId,
  athleteName,
  answersHref,
  onNew,
}: {
  forms: PlanForm[];
  canEdit: boolean;
  athleteId: string;
  athleteName: string;
  answersHref: string;
  /** abre el creador de formularios (avisa si hay cambios sin guardar) */
  onNew: () => void;
}) {
  const [assigned, setAssigned] = useState(() => new Set(forms.filter((f) => f.assigned).map((f) => f.id)));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const mine = forms.filter((f) => f.assign_all || assigned.has(f.id));
  const rest = forms.filter((f) => !f.assign_all && !assigned.has(f.id));

  function set(id: string, on: boolean) {
    setError(null);
    start(async () => {
      const r = await assignForm(id, athleteId, on);
      if (r.error) return setError(r.error);
      setAssigned((prev) => {
        const next = new Set(prev);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      });
      setOpen(false);
    });
  }

  if (!mine.length && !canEdit) return null;
  return (
    <section aria-label="Formularios del plan" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={`${rajdhani.className} text-lg font-bold text-ink`}>Formularios</h3>
        {mine.length > 0 && (
          <Link href={answersHref} className="text-sm text-brand-text hover:underline">
            Ver respuestas
          </Link>
        )}
      </div>
      <p className="text-sm text-ink-3">{athleteName} los ve al final de su plan, los días que tocan.</p>

      {mine.length > 0 && (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {mine.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{f.title}</p>
                <p className="text-xs text-ink-3">
                  {weekdaysLabel(f.weekdays)} · {f.questions} pregunta{f.questions === 1 ? "" : "s"}
                  {f.assign_all && " · para todo el equipo"}
                </p>
              </div>
              {canEdit && (
                <span className="flex items-center gap-1">
                  {!f.assign_all && (
                    <Button variant="ghost" size="sm" disabled={pending} onClick={() => set(f.id, false)}>
                      Quitar
                    </Button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <Button variant="secondary" size="sm" className="mt-3" aria-expanded={open} onClick={() => setOpen(!open)}>
          + Añadir formulario
        </Button>
      )}
      {open && (
        <div className="mt-2 rounded-xl bg-sunken p-3">
          {rest.length > 0 && (
            <>
              <p className="text-sm text-ink-2">Elige uno de tu equipo:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {rest.map((f) => (
                  <Button key={f.id} variant="secondary" size="sm" disabled={pending} onClick={() => set(f.id, true)}>
                    {f.title}
                  </Button>
                ))}
              </div>
            </>
          )}
          <button type="button" onClick={onNew} className={`text-sm font-medium text-brand-text hover:underline ${rest.length ? "mt-3" : ""}`}>
            Crear un formulario nuevo para {athleteName}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-bad-text">{error}</p>}
    </section>
  );
}
