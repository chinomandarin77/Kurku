"use client";

import { useState, useTransition } from "react";
import { shiftYmd, weekLabel } from "@/lib/plan";
import { Button, Card, CardHeader } from "../ui";
import { copyWeek } from "./actions";
import type { Days } from "./types";

/** Copiar la semana que se está viendo a otras semanas y/o a otros deportistas. */
export default function CopyWeekPanel({
  days,
  week,
  isBase,
  athleteId,
  athleteName,
  plannedWeeks,
  teammates,
  onClose,
}: {
  days: Days;
  week: string;
  /** se copia la semana tipo: la semana `week` también es un destino válido */
  isBase: boolean;
  athleteId: string;
  athleteName: string;
  plannedWeeks: string[];
  teammates: { id: string; full_name: string }[];
  onClose: () => void;
}) {
  const options = Array.from({ length: 12 }, (_, i) => shiftYmd(week, (i + (isBase ? 0 : 1)) * 7));
  const [weeks, setWeeks] = useState<string[]>([options[0]]);
  const [others, setOthers] = useState<string[]>([]);
  const [self, setSelf] = useState(true);
  const [pct, setPct] = useState("0");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const targets = [...(self ? [athleteId] : []), ...others];
  const replaced = self ? weeks.filter((w) => options.includes(w)).filter((w) => plannedWeeks.includes(w)) : [];
  const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  // a otros deportistas también se les puede poner esta misma semana
  const list = !isBase && others.length && !self ? [week, ...options] : options;
  const chosen = weeks.filter((w) => list.includes(w));

  function submit() {
    setMsg(null);
    start(async () => {
      const r = await copyWeek({ days, fromWeek: week, athleteIds: targets, weeks: chosen, pct: Number(pct.replace(",", ".")) || 0 });
      setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: `Listo: ${r.count} semana${r.count === 1 ? "" : "s"} copiada${r.count === 1 ? "" : "s"}. Ahora puedes abrir cada una y ajustarla.` });
    });
  }

  const box = (on: boolean) =>
    `flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${on ? "border-brand bg-brand-soft text-ink" : "border-line text-ink-2 hover:border-brand/50"}`;

  return (
    <Card className="mt-4 border-brand/40">
      <CardHeader
        title={isBase ? "Copiar la semana tipo" : `Copiar la semana del ${weekLabel(week)}`}
        action={<Button variant="ghost" size="sm" onClick={onClose}>Cerrar</Button>}
      />
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-ink-2">A qué semanas</legend>
        <div className="grid gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((w) => (
            <label key={w} className={box(chosen.includes(w))}>
              <input type="checkbox" checked={chosen.includes(w)} onChange={() => setWeeks(flip(weeks, w))} />
              <span>
                {weekLabel(w)}
                {self && plannedWeeks.includes(w) && <span className="block text-xs text-warn-text">Ya tiene plan</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium text-ink-2 hover:text-ink">
          Para quién: {self ? athleteName : ""}{self && others.length ? " y " : ""}{others.length ? `${others.length} más` : ""}{!targets.length ? "nadie" : ""}
        </summary>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          <label className={box(self)}>
            <input type="checkbox" checked={self} onChange={() => setSelf(!self)} />
            {athleteName}
          </label>
          {teammates.map((a) => (
            <label key={a.id} className={box(others.includes(a.id))}>
              <input type="checkbox" checked={others.includes(a.id)} onChange={() => setOthers(flip(others, a.id))} />
              {a.full_name}
            </label>
          ))}
        </div>
        {others.length > 0 && <p className="mt-2 text-xs text-warn-text">Si alguno ya tenía plan en esas semanas, se reemplaza.</p>}
      </details>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-2">
        Subir el peso
        <input
          type="number"
          step="0.5"
          min={-50}
          max={50}
          value={pct}
          onChange={(e) => setPct(e.target.value)}
          className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-ink outline-none focus:border-brand"
        />
        % cada semana (0 = igual)
      </label>
      {replaced.length > 0 && (
        <p className="mt-3 text-sm text-warn-text">
          Se va a reemplazar el plan que ya existe en: {replaced.map(weekLabel).join(", ")}.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={submit} disabled={pending || !chosen.length || !targets.length}>
          {pending ? "Copiando…" : "Copiar"}
        </Button>
        <span aria-live="polite" className={`text-sm ${msg?.ok ? "text-ok-text" : "text-bad-text"}`}>{msg?.text}</span>
      </div>
    </Card>
  );
}
