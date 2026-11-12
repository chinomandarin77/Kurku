"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "../ui";
import { calendarFeedToken } from "./actions";

/** Suscribirse al calendario de Kurku desde Google / Apple Calendar. */
export default function CalendarFeed({ initialToken }: { initialToken: string | null }) {
  const [token, setToken] = useState(initialToken);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => setOrigin(window.location.origin), []);

  const url = token && origin ? `${origin}/api/ical/${token}.ics` : "";
  const get = (renew: boolean) =>
    start(async () => {
      setError(null);
      const r = await calendarFeedToken(renew);
      if (r.error) setError(r.error);
      else setToken(r.token ?? null);
    });

  return (
    <div className="space-y-3 text-sm">
      {!token ? (
        <Button type="button" size="sm" disabled={pending} onClick={() => get(false)}>
          {pending ? "Generando…" : "Generar mi link de calendario"}
        </Button>
      ) : (
        <>
          <code className="block truncate rounded-lg border border-line bg-sunken px-3 py-2 text-xs text-brand-text">{url || "…"}</code>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={async () => {
                await navigator.clipboard.writeText(url);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? "¡Copiado!" : "Copiar link"}
            </Button>
            <a
              href={url.replace(/^https?:/, "webcal:")}
              className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink-2 hover:border-brand hover:text-ink"
            >
              Abrir en mi calendario
            </a>
            <button type="button" disabled={pending} onClick={() => get(true)} className="text-xs text-ink-3 hover:text-ink hover:underline">
              Crear un link nuevo
            </button>
          </div>
          <p className="text-xs text-ink-3">
            En Google Calendar: “Otros calendarios” → “Desde URL” y pega el link. Se actualiza solo. No lo compartas: quien lo tenga puede ver tu calendario.
          </p>
        </>
      )}
      {error && <p role="alert" className="text-bad-text">{error}</p>}
    </div>
  );
}
