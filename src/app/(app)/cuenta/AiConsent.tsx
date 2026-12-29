"use client";

import { useState, useTransition } from "react";
import { setAiConsent } from "./actions";

export default function AiConsent({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink-2">
        Si lo activas, tu coach podrá generar un resumen semanal con inteligencia artificial usando tus sesiones, tu carga,
        tu plan físico, tus check-ins de salud, tus formularios, los datos de tu reloj (sueño, pulso, recuperación) y tu calendario. Los datos se envían a Anthropic (API de Claude) solo al generar el
        resumen y no se usan para entrenar modelos. Puedes desactivarlo cuando quieras.
      </p>
      <label className="flex items-center gap-2 text-sm font-medium text-ink">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const v = e.target.checked;
            setError(null);
            start(async () => {
              const r = await setAiConsent(v);
              if (r.error) setError(r.error);
              else setOn(v);
            });
          }}
        />
        Autorizo el uso de IA con mis datos
      </label>
      {error && <p className="text-sm text-bad-text">{error}</p>}
    </div>
  );
}
