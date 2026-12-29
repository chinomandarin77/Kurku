import { localNow } from "@/lib/date";
import { can, eventArea } from "@/lib/staff-access";
// Tipos de evento del calendario (migración 0025).

export const EVENT_KINDS = {
  training: { label: "Entrenamiento", emoji: "🏋️", multiDay: false, debrief: true },
  regatta: { label: "Competencia", emoji: "🏁", multiDay: false, debrief: true },
  note: { label: "Nota", emoji: "📝", multiDay: true, debrief: false },
  injury: { label: "Lesión", emoji: "🩹", multiDay: true, debrief: false },
  cycle: { label: "Ciclo", emoji: "🔁", multiDay: true, debrief: false },
  other: { label: "Otro", emoji: "📌", multiDay: false, debrief: false },
} as const;
export type EventKind = keyof typeof EVENT_KINDS;

export const isEventKind = (k: unknown): k is EventKind => typeof k === "string" && k in EVENT_KINDS;
export const kindLabel = (k: string) => (isEventKind(k) ? EVENT_KINDS[k].label : "Evento");
/** una sola fila con rango de fechas (en vez de un evento por día) */
export const isRangeKind = (k: string) => isEventKind(k) && EVENT_KINDS[k].multiDay;
/** el deportista registra cómo le fue (RPE, minutos) */
export const hasDebrief = (k: string) => isEventKind(k) && EVENT_KINDS[k].debrief;

export const PRIORITIES = { A: "Principal", B: "Secundaria", C: "Preparatoria" } as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

/** "Para": "" = todo el equipo · "g:<id>" = grupo · "<id>" = deportista */
export function parseTarget(target: string): { athlete_id: string | null; group_id: string | null } {
  if (target.startsWith("g:") && isUuid(target.slice(2))) return { athlete_id: null, group_id: target.slice(2) };
  if (isUuid(target)) return { athlete_id: target, group_id: null };
  return { athlete_id: null, group_id: null };
}

export type EventTarget = { athlete_id: string | null; group_id?: string | null };

/** ¿El evento es para este deportista? `groupIds` = grupos a los que pertenece. */
export function appliesToAthlete(e: EventTarget, athleteId: string, groupIds: Set<string>) {
  return e.athlete_id === athleteId || (!!e.group_id && groupIds.has(e.group_id)) || (e.athlete_id == null && !e.group_id);
}

/** Días que faltan hasta una fecha ISO (0 = hoy). */
export function daysUntil(iso: string, today = localNow()) {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const d = new Date(iso);
  const b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((b - a) / 86400000);
}

/** Tipos de evento que este miembro del staff puede crear y editar. */
export const kindsFor = (p: Parameters<typeof can>[0]) => (Object.keys(EVENT_KINDS) as EventKind[]).filter((k) => can(p, eventArea(k), "edit"));
