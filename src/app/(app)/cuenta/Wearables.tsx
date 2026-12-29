"use client";

import { useActionState, useState, useTransition } from "react";
import { Field, Input, Button } from "../ui";
import { disconnectWhoop, saveIntervalsCredentials, syncWearables } from "./wearable-actions";

export default function Wearables({
  intervalsId,
  hasIntervalsKey,
  whoopConnected,
  whoopReady,
  whoopResult,
  lastSyncedAt,
  lastError,
}: {
  intervalsId: string;
  hasIntervalsKey: boolean;
  whoopConnected: boolean;
  /** Kurku ya tiene su aplicación registrada en WHOOP */
  whoopReady: boolean;
  whoopResult: "ok" | "error" | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}) {
  const [error, save, saving] = useActionState(saveIntervalsCredentials, null);
  const [syncing, startSync] = useTransition();
  const [result, setResult] = useState<{ error?: string; message?: string } | null>(null);
  const connected = whoopConnected || (!!intervalsId && hasIntervalsKey);

  return (
    <div className="space-y-5 text-sm">
      {whoopResult === "ok" && <p className="rounded-lg bg-ok-soft px-3 py-2 text-ok-text">WHOOP quedó conectado.</p>}
      {whoopResult === "error" && <p className="rounded-lg bg-bad-soft px-3 py-2 text-bad-text">No se pudo conectar WHOOP. Vuelve a intentarlo.</p>}

      <div>
        <p className="font-semibold text-ink">Sin reloj</p>
        <p className="mt-0.5 text-ink-2">
          Llena tu check-in en Salud: horas de sueño, cómo dormiste, ánimo y dolor. Siempre cuenta, tengas reloj o no.
        </p>
      </div>

      <div className="border-t border-line pt-4">
        <p className="font-semibold text-ink">Garmin, Polar, COROS, Suunto, Oura y otros</p>
        <p className="mt-0.5 text-ink-2">
          Se conectan por Intervals.icu, que es gratis: crea tu cuenta ahí, conecta tu reloj y copia aquí los dos datos que aparecen en{" "}
          <a href="https://intervals.icu/settings" target="_blank" rel="noreferrer" className="text-brand-text underline">
            Settings → Developer
          </a>
          .
        </p>
        <form action={save} className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Athlete ID">
            <Input name="intervals_athlete_id" defaultValue={intervalsId} placeholder="i123456" autoComplete="off" />
          </Field>
          <Field label="API Key">
            <Input name="intervals_api_key" type="password" placeholder={hasIntervalsKey ? "Guardada: pega otra para cambiarla" : ""} autoComplete="off" required={!hasIntervalsKey} />
          </Field>
          {error && <p className="text-bad-text sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <Button size="sm" disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </div>

      <div className="border-t border-line pt-4">
        <p className="font-semibold text-ink">WHOOP</p>
        {whoopConnected ? (
          <form action={disconnectWhoop} className="mt-1 flex items-center gap-3">
            <span className="text-ok-text">✓ Conectado</span>
            <button className="text-ink-3 hover:text-bad-text hover:underline">Desconectar</button>
          </form>
        ) : whoopReady ? (
          // enlace normal: con <Link>, Next precargaría la ruta y abriría la conexión sola
          <a href="/api/whoop" className="mt-2 inline-block rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sunken">
            Conectar WHOOP
          </a>

        ) : (
          <p className="mt-0.5 text-ink-2">Por ahora también entra por Intervals.icu. Pronto podrás conectarlo directo.</p>
        )}
      </div>

      {connected && (
        <div className="space-y-2 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="primary" size="sm" disabled={syncing} onClick={() => startSync(async () => setResult(await syncWearables()))}>
              {syncing ? "Trayendo datos…" : "Traer datos ahora"}
            </Button>
            <span className="text-xs text-ink-3">
              {lastSyncedAt
                ? `Última vez: ${new Date(lastSyncedAt).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short" })}`
                : "También se traen solos cuando abres Kurku."}
            </span>
          </div>
          {result?.message && <p className="text-ok-text">{result.message}</p>}
          {(result?.error || (!result && lastError)) && <p className="text-bad-text">{result?.error ?? lastError}</p>}
        </div>
      )}
    </div>
  );
}
