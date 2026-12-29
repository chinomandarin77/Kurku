"use client";

import { useActionState, useState } from "react";
import { Button, Field, Input, Select, Textarea } from "../ui";
import { EVENT_KINDS, PRIORITIES, isRangeKind, type EventKind } from "@/lib/events";
import { PLAN_TYPES } from "./planTypes";
import { EVENT_COLORS } from "./eventColors";
import { replicateEvent, updateEvent } from "./actions";

type Opt = { id: string; name: string };
export type EventFull = {
  id: string;
  kind: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  description: string | null;
  plan_type: string | null;
  color: string | null;
  athlete_id: string | null;
  group_id?: string | null;
  planned_minutes?: number | null;
  priority?: string | null;
  result?: string | null;
};

function TargetOptions({ athletes, groups }: { athletes: Opt[]; groups: Opt[] }) {
  return (
    <>
      <option value="">Todo el equipo</option>
      {groups.length > 0 && (
        <optgroup label="Grupos">
          {groups.map((g) => (
            <option key={g.id} value={`g:${g.id}`}>{g.name}</option>
          ))}
        </optgroup>
      )}
      <optgroup label="Deportistas">
        {athletes.map((a) => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </optgroup>
    </>
  );
}

/** Editar un evento (lo abre el staff desde la página del evento). */
export function EditEventForm({ event, athletes, groups, kinds }: { event: EventFull; athletes: Opt[]; groups: Opt[]; kinds: EventKind[] }) {
  const [msg, action, pending] = useActionState(updateEvent, null);
  const [kind, setKind] = useState<EventKind>((event.kind in EVENT_KINDS ? event.kind : "training") as EventKind);
  const target = event.group_id ? `g:${event.group_id}` : (event.athlete_id ?? "");

  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="id" value={event.id} />
      <input type="hidden" name="had_group" value={"group_id" in event ? "1" : "0"} />
      <input type="hidden" name="had_minutes" value={event.planned_minutes != null ? "1" : "0"} />
      <input type="hidden" name="had_priority" value={event.priority != null ? "1" : "0"} />
      <input type="hidden" name="had_result" value={event.result != null ? "1" : "0"} />
      <Field label="Título">
        <Input name="title" defaultValue={event.title} required />
      </Field>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={isRangeKind(kind) ? "Desde" : "Día"}>
          <Input name="date" type="date" defaultValue={event.starts_at.slice(0, 10)} required />
        </Field>
        {isRangeKind(kind) ? (
          <Field label="Hasta">
            <Input name="date_to" type="date" defaultValue={(event.ends_at ?? event.starts_at).slice(0, 10)} />
          </Field>
        ) : (
          <Field label="Hora (opcional)">
            <Input name="time" type="time" defaultValue={event.all_day ? "" : event.starts_at.slice(11, 16)} />
          </Field>
        )}
        <Field label="Tipo">
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
            {Object.entries(EVENT_KINDS).filter(([k]) => kinds.includes(k as EventKind)).map(([k, v]) => (
              <option key={k} value={k}>{v.emoji} {v.label}</option>
            ))}
          </Select>
        </Field>
        {kind === "training" && (
          <Field label="Actividad">
            <Select name="plan_type" defaultValue={event.plan_type ?? ""}>
              <option value="">Ninguna</option>
              {PLAN_TYPES.map((p) => (
                <option key={p.value} value={p.value}>{p.emoji} {p.label}</option>
              ))}
            </Select>
          </Field>
        )}
        {kind === "regatta" && (
          <Field label="Importancia">
            <Select name="priority" defaultValue={event.priority ?? ""}>
              <option value="">Sin definir</option>
              {Object.entries(PRIORITIES).map(([k, v]) => (
                <option key={k} value={k}>{k} · {v}</option>
              ))}
            </Select>
          </Field>
        )}
        {(kind === "training" || kind === "regatta") && (
          <Field label="Duración planificada (min)">
            <Input name="planned_minutes" type="number" min={1} max={1440} defaultValue={event.planned_minutes ?? ""} />
          </Field>
        )}
        <Field label="Para">
          <Select name="athlete_id" defaultValue={target}>
            <TargetOptions athletes={athletes} groups={groups} />
          </Select>
        </Field>
        <Field label="Lugar">
          <Input name="location" defaultValue={event.location ?? ""} />
        </Field>
        <Field label="Color">
          <Select name="color" defaultValue={event.color ?? ""}>
            <option value="">Automático</option>
            {Object.entries(EVENT_COLORS).map(([k, c]) => (
              <option key={k} value={k}>{c.label}</option>
            ))}
          </Select>
        </Field>
      </div>
      {kind === "regatta" && (
        <Field label="Resultado (cuando termine)">
          <Input name="result" defaultValue={event.result ?? ""} placeholder="Ej: 3.º de 42 · link a resultados" />
        </Field>
      )}
      <Field label="Notas">
        <Textarea name="description" rows={4} defaultValue={event.description ?? ""} className="resize-y" />
      </Field>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </Button>
        {msg === "ok" ? <span className="text-ok-text">Guardado ✓</span> : msg && <span role="alert" className="text-bad-text">{msg}</span>}
      </div>
    </form>
  );
}

/** Copiar el evento a otras personas y/o repetirlo por semanas. */
export function ReplicateForm({ eventId, athletes, groups }: { eventId: string; athletes: Opt[]; groups: Opt[] }) {
  const [msg, action, pending] = useActionState(replicateEvent, null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const toggle = (v: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(v)) n.delete(v);
      else n.add(v);
      return n;
    });
  const chip = (v: string, label: string) => (
    <button
      key={v}
      type="button"
      aria-pressed={picked.has(v)}
      onClick={() => toggle(v)}
      className={`rounded-full border px-2.5 py-1 text-xs transition ${
        picked.has(v) ? "border-brand-strong bg-brand-strong text-white" : "border-line bg-surface text-ink-2 hover:border-brand"
      }`}
    >
      {label}
    </button>
  );
  const count = msg?.startsWith("ok:") ? Number(msg.slice(3)) : null;

  return (
    <form action={action} className="space-y-3 text-sm">
      <input type="hidden" name="id" value={eventId} />
      {[...picked].map((v) => (
        <input key={v} type="hidden" name="targets" value={v} />
      ))}
      <div>
        <p className="mb-1.5 text-xs font-medium text-ink-2">Copiar para (si no eliges, queda para los mismos)</p>
        <div className="flex flex-wrap gap-1.5">
          {chip("", "Todo el equipo")}
          {groups.map((g) => chip(`g:${g.id}`, `👥 ${g.name}`))}
          {athletes.map((a) => chip(a.id, a.name))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="En otra fecha (opcional)">
          <Input name="date" type="date" />
        </Field>
        <Field label="Repetir cada semana durante">
          <Select name="weeks" defaultValue="0">
            <option value="0">No repetir</option>
            {[1, 2, 3, 4, 6, 8, 12].map((n) => (
              <option key={n} value={n}>{n} semana{n === 1 ? "" : "s"} más</option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Copiando…" : "Copiar"}
        </Button>
        {count != null ? (
          <span className="text-ok-text">{count} evento{count === 1 ? "" : "s"} creado{count === 1 ? "" : "s"} ✓</span>
        ) : (
          msg && <span role="alert" className="text-bad-text">{msg}</span>
        )}
      </div>
    </form>
  );
}
