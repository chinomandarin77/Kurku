"use client";

import { useState, useTransition } from "react";
import { Button } from "../../../ui";
import { generateWeeklySummary } from "./ai-actions";

/** Renderiza **negritas** simples sin HTML. */
function Rich({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm text-ink-2">
      {text.split(/\n+/).map((line, i) => (
        <p key={i}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith("**") ? (
              <strong key={j} className="text-ink">
                {part.slice(2, -2)}
              </strong>
            ) : (
              part
            ),
          )}
        </p>
      ))}
    </div>
  );
}

export default function WeeklySummaryCard({
  teamId,
  athleteId,
  initial,
  consent,
}: {
  teamId: string;
  athleteId: string;
  initial: string | null;
  consent: boolean;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setError(null);
      const r = await generateWeeklySummary(teamId, athleteId);
      if (r.error) setError(r.error);
      else if (r.summary) setText(r.summary);
    });
  return (
    <div className="space-y-3">
      {text ? <Rich text={text} /> : <p className="text-sm text-ink-3">Aún no hay resumen de esta semana.</p>}
      {!consent && (
        <p className="text-xs text-ink-3">El deportista aún no autorizó el uso de IA con sus datos (lo activa en “Mi cuenta”).</p>
      )}
      <Button type="button" size="sm" variant="primary" disabled={pending || !consent} onClick={run}>
        {pending ? "Generando…" : text ? "Regenerar resumen" : "Generar resumen"}
      </Button>
      {error && <p className="text-sm text-bad-text">{error}</p>}
    </div>
  );
}
