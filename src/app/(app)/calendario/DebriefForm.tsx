"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui";
import { FEELING, RPE_WORDS } from "@/lib/load";
import { saveDebrief } from "./actions";

export type LogRow = {
  id: string;
  duration_min: number | null;
  rpe: number | null;
  feeling: number | null;
  notes: string | null;
  coach_seen_at: string | null;
};

const rpeColor = (n: number) => (n <= 3 ? "bg-ok" : n <= 6 ? "bg-warn" : n <= 8 ? "bg-brand" : "bg-bad");

/** El deportista cuenta cómo le fue: minutos, RPE (1-10) y sensaciones. */
export default function DebriefForm({
  eventId,
  existing,
  defaultMinutes,
  free = false,
}: {
  eventId: string | null;
  existing?: LogRow | null;
  defaultMinutes?: number | null;
  /** sesión libre: pide además título y fecha */
  free?: boolean;
}) {
  const router = useRouter();
  const [minutes, setMinutes] = useState<string>(String(existing?.duration_min ?? defaultMinutes ?? ""));
  const [rpe, setRpe] = useState<number | null>(existing?.rpe ?? null);
  const [feeling, setFeeling] = useState<number | null>(existing?.feeling ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await saveDebrief({
        eventId,
        title,
        date,
        duration_min: minutes ? Number(minutes) : null,
        rpe,
        feeling,
        notes,
      });
      if (r.error) return setError(r.error);
      setSaved(true);
      if (free) {
        setTitle("");
        setMinutes("");
        setRpe(null);
        setFeeling(null);
        setNotes("");
      }
      router.refresh();
    });
  }

  const input =
    "rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand";

  return (
    <form onSubmit={send} className="space-y-4">
      {free && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="text-sm">
            <span className="mb-1 block font-medium">¿Qué hiciste?</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Bici suave, navegada libre…" className={`${input} w-full`} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Día</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
          </label>
        </div>
      )}

      <label className="block text-sm">
        <span className="mb-1 block font-medium">Duración (minutos)</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={1440}
          required
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          className={`${input} w-32`}
        />
      </label>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">
          ¿Qué tan duro fue? <span className="font-normal text-ink-3">(RPE){rpe ? ` · ${rpe} ${RPE_WORDS[rpe]}` : ""}</span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <label
              key={n}
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold transition focus-within:outline-2 focus-within:outline-brand-strong ${
                rpe === n ? `${rpeColor(n)} border-transparent text-white` : "border-line bg-surface text-ink-2 hover:border-brand"
              }`}
            >
              <input type="radio" name="rpe" className="sr-only" checked={rpe === n} onChange={() => setRpe(n)} />
              {n}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">¿Cómo te sentiste?</legend>
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm transition focus-within:outline-2 focus-within:outline-brand-strong ${
                feeling === n ? "border-brand-strong bg-brand-soft font-medium" : "border-line bg-surface text-ink-2 hover:border-brand"
              }`}
            >
              <input type="radio" name="feeling" className="sr-only" checked={feeling === n} onChange={() => setFeeling(n)} />
              {FEELING[n]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm">
        <span className="mb-1 block font-medium">Comentario (opcional)</span>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condiciones, molestias, qué salió bien…" className={`${input} w-full`} />
      </label>

      {error && <p role="alert" className="text-sm text-bad-text">{error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Guardando…" : existing ? "Actualizar" : "Registrar sesión"}
        </Button>
        {saved && !error && <span className="text-sm text-ok-text">Guardado ✓</span>}
      </div>
    </form>
  );
}
