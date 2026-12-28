"use client";

import { useState, useTransition } from "react";
import { logMySession } from "../entrenamientos/actions";
import { Card, CardHeader, Button } from "../ui";

const RPE_LABEL: Record<number, string> = {
  1: "Muy suave",
  2: "Suave",
  3: "Ligero",
  4: "Moderado",
  5: "Algo duro",
  6: "Duro",
  7: "Muy duro",
  8: "Muy, muy duro",
  9: "Casi máximo",
  10: "Máximo",
};
const PRESETS = [30, 45, 60, 90, 120];

/** Registro en 10 segundos: duración + qué tan duro fue. Pensado para el celular. */
export default function QuickLog({ loggedToday }: { loggedToday: number }) {
  const [minutes, setMinutes] = useState(60);
  const [rpe, setRpe] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(loggedToday > 0);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    if (!rpe) return setError("Elige qué tan duro fue (1 a 10).");
    setError(null);
    startTransition(async () => {
      try {
        await logMySession({ minutes, rpe });
        setSaved(true);
        setRpe(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo guardar.");
      }
    });
  }

  return (
    <Card>
      <CardHeader
        title="¿Entrenaste hoy?"
        hint={
          saved
            ? "Registrado ✓ — puedes añadir otra sesión si hiciste más."
            : "Dos toques y listo: cuánto duró y qué tan duro fue."
        }
      />

      <p className="text-xs font-medium text-ink-3">Duración (minutos)</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {PRESETS.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMinutes(m)}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold tabular-nums ${
              minutes === m ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink-2"
            }`}
          >
            {m}
          </button>
        ))}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={600}
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          className="w-20 rounded-lg border border-line bg-surface px-2 py-2 text-sm tabular-nums"
          aria-label="Minutos"
        />
      </div>

      <p className="mt-4 text-xs font-medium text-ink-3">
        Qué tan duro fue {rpe ? `· ${rpe} = ${RPE_LABEL[rpe]}` : ""}
      </p>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRpe(n)}
            className={`rounded-lg border py-3 text-base font-bold tabular-nums ${
              rpe === n ? "border-brand bg-brand text-white" : "border-line text-ink-2"
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-sm text-bad-text">{error}</p>}
      <Button type="button" variant="primary" className="mt-4 w-full" onClick={submit} disabled={pending}>
        {pending ? "Guardando…" : "Guardar entreno"}
      </Button>
    </Card>
  );
}
