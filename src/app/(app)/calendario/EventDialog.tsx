"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { rajdhani } from "../fonts";
import { Field, Input, Select, Textarea, Button } from "../ui";
import { PLAN_TYPES } from "./planTypes";
import { EVENT_COLORS } from "./eventColors";
import { addEvents } from "./actions";
import { EVENT_KINDS, PRIORITIES, isRangeKind, type EventKind } from "@/lib/events";

export type EventLite = {
  id: string;
  title: string;
  kind: string;
  starts_at: string;
  plan_type: string | null;
  all_day?: boolean;
  color?: string | null;
  /** notas, lesiones y ciclos: último día del rango */
  ends_at?: string | null;
  /** el deportista ya registró esta sesión */
  done?: boolean;
  /** para quién es, si no es para todo el equipo */
  who?: string | null;
  /** link del chip (por defecto /calendario/<id>) */
  href?: string;
};

export type EventTemplate = {
  id: string;
  title: string;
  kind: string;
  plan_type: string | null;
  description: string | null;
  location: string | null;
  planned_minutes: number | null;
  color: string | null;
};

const dayCount = (from: string, to: string) =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000) + 1);

const longDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });

export default function EventDialog({
  range,
  athletes,
  groups = [],
  templates = [],
  defaultAthleteId,
  kinds,
  onClose,
  onSaved,
}: {
  range: { from: string; to: string } | null;
  athletes: { id: string; full_name: string }[];
  /** grupos del equipo: el evento puede ser para un grupo ("g:<id>") */
  groups?: { id: string; name: string }[];
  /** plantillas guardadas del equipo */
  templates?: EventTemplate[];
  /** atleta elegido de entrada en "Para" (vista de un deportista) */
  defaultAthleteId?: string;
  /** tipos que puede crear (según sus permisos); por defecto, todos */
  kinds?: EventKind[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<EventKind>(kinds?.[0] ?? "training");
  const formRef = useRef<HTMLFormElement>(null);
  const range1 = isRangeKind(kind);

  // rellena el formulario con una plantilla
  function applyTemplate(id: string) {
    const t = templates.find((x) => x.id === id);
    const f = formRef.current;
    if (!t || !f) return;
    const set = (name: string, v: string) => {
      const el = f.elements.namedItem(name);
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
    };
    setKind((t.kind in EVENT_KINDS ? t.kind : "training") as EventKind);
    set("title", t.title);
    set("location", t.location ?? "");
    set("description", t.description ?? "");
    // estos campos dependen del tipo: se llenan después de que React los pinte
    setTimeout(() => {
      set("plan_type", t.plan_type ?? "");
      set("planned_minutes", t.planned_minutes ? String(t.planned_minutes) : "");
      const radio = f.querySelector<HTMLInputElement>(`input[name="color"][value="${t.color ?? ""}"]`);
      if (radio) radio.checked = true;
    }, 0);
  }

  const [prevRange, setPrevRange] = useState<typeof range>(null);
  if (range !== prevRange) {
    setPrevRange(range);
    if (range) {
      setFrom(range.from);
      setTo(range.to);
      setError(null);
    }
  }

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (range) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [range]);

  const n = from && to ? dayCount(from, to) : 0;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    startTransition(async () => {
      const res = await addEvents(data);
      if (res.error) return setError(res.error);
      form.reset();
      setKind(kinds?.[0] ?? "training");
      onSaved();
    });
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="cal-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-[14px] border border-line bg-surface p-0 text-ink shadow-xl"
    >
      {range && (
        <form ref={formRef} onSubmit={submit} className="max-h-[90vh] space-y-3 overflow-y-auto p-5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className={`${rajdhani.className} text-xl font-bold`}>Nuevo evento</h2>
              <p className="text-sm capitalize text-ink-3">
                {from && to && from !== to ? `${longDate(from)} → ${longDate(to)}` : from && longDate(from)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="-m-2 rounded-lg p-2 text-ink-3 hover:bg-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-brand-strong"
            >
              ✕
            </button>
          </div>

          {templates.length > 0 && (!kinds || kinds.includes("training")) && (
            <Select aria-label="Usar una plantilla" defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">Usar una plantilla…</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                  {t.planned_minutes ? ` · ${t.planned_minutes} min` : ""}
                </option>
              ))}
            </Select>
          )}

          <Input name="title" placeholder="Título (ej. Salida al agua)" required autoFocus />

          <fieldset>
            <legend className="sr-only">Tipo</legend>
            <input type="hidden" name="kind" value={kind} />
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(EVENT_KINDS).filter(([k]) => !kinds || kinds.includes(k as EventKind)).map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k as EventKind)}
                  className={`min-h-9 rounded-full border px-3 text-sm transition ${
                    kind === k ? "border-brand-strong bg-brand-strong text-white" : "border-line text-ink-2 hover:border-brand"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Desde">
              <Input name="date_from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
            </Field>
            <Field label="Hasta">
              <Input name="date_to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} required />
            </Field>
            <Field label="Hora (opcional)">
              <Input name="time" type="time" />
            </Field>
          </div>
          {n > 1 && (
            <p className="rounded-lg bg-info-soft px-3 py-2 text-info-text">
              {range1
                ? `Un solo evento que dura ${n} días.`
                : `Se creará el mismo evento en ${n} días seguidos.`}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            {kind === "training" && (
              <Field label="Actividad">
                <Select name="plan_type">
                  <option value="">Ninguna</option>
                  {PLAN_TYPES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.emoji} {p.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {kind === "regatta" && (
              <Field label="Importancia">
                <Select name="priority" defaultValue="">
                  <option value="">Sin definir</option>
                  {Object.entries(PRIORITIES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {k} · {v}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {(kind === "training" || kind === "regatta") && (
              <Field label="Duración planificada (min)">
                <Input name="planned_minutes" type="number" min={1} max={1440} inputMode="numeric" placeholder="Ej: 90" />
              </Field>
            )}
            <Field label="Para">
              <Select name="athlete_id" defaultValue={defaultAthleteId ?? ""}>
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
              </Select>
            </Field>
          </div>

          <Field label="Notas">
            <Textarea name="description" rows={3} placeholder="Detalles, ejercicios, lo que el equipo necesite saber" className="resize-y" />
          </Field>

          <details>
            <summary className="cursor-pointer text-ink-2 hover:text-ink">Más opciones: lugar, color, plantilla</summary>
            <div className="mt-3 space-y-3">
            <Field label="Lugar">
              <Input name="location" placeholder="Opcional" />
            </Field>
          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-ink-2">Color</legend>
            <div className="flex flex-wrap gap-2">
              <label className="cursor-pointer">
                <input type="radio" name="color" value="" defaultChecked className="peer sr-only" />
                <span
                  title="Automático (según el tipo)"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-line-strong text-[10px] text-ink-3 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-strong peer-focus-visible:ring-offset-2"
                >
                  Auto
                </span>
              </label>
              {Object.entries(EVENT_COLORS).map(([key, c]) => (
                <label key={key} className="cursor-pointer">
                  <input type="radio" name="color" value={key} className="peer sr-only" />
                  <span
                    title={c.label}
                    className={`block h-7 w-7 rounded-full ${c.dot} peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-strong peer-focus-visible:ring-offset-2`}
                  >
                    <span className="sr-only">{c.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {(!kinds || kinds.includes("training")) && (
            <label className="flex items-center gap-2 text-ink-2">
              <input type="checkbox" name="save_template" />
              Guardar también como plantilla para reutilizarla
            </label>
          )}

            </div>
          </details>

          {error && <p role="alert" className="text-bad-text">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Guardando…" : n > 1 && !range1 ? `Guardar en ${n} días` : "Guardar"}
            </Button>
          </div>
        </form>
      )}
    </dialog>
  );
}
