"use server";

import { todayYmd } from "@/lib/date";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { denied, requireUser, isStaff } from "@/lib/auth";
import { eventArea } from "@/lib/staff-access";
import { isEventKind, isRangeKind, isUuid, parseTarget } from "@/lib/events";
import { isEventColor } from "./eventColors";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const MAX_DAYS = 62;

/** Mensaje claro cuando falta correr una migración. */
function friendly(message: string) {
  if (/planned_minutes|priority|result|events_kind_check|session_logs|event_comments|event_templates/.test(message)) {
    return "Falta correr la migración 0025_sessions_load_panel.sql en Supabase.";
  }
  if (/group_id/.test(message)) return "Falta correr la migración 0023_forms_groups_invites.sql en Supabase.";
  if (/all_day|color/.test(message)) return "Falta correr la migración 0021_event_color_allday.sql en Supabase.";
  return message;
}

function refresh() {
  revalidatePath("/calendario");
  revalidatePath("/equipos", "layout");
  revalidatePath("/dashboard");
}

const str = (fd: FormData, k: string, max = 4000) => String(fd.get(k) || "").trim().slice(0, max);
const minutes = (fd: FormData) => {
  const n = Number(str(fd, "planned_minutes"));
  return Number.isInteger(n) && n > 0 && n <= 1440 ? n : null;
};
const utc = (date: string, time: string) => new Date(`${date}T${time || "00:00"}:00Z`).toISOString();

/** Campos comunes de un evento. Las columnas nuevas solo se mandan si tienen valor. */
function eventFields(fd: FormData) {
  const kind = isEventKind(fd.get("kind")) ? String(fd.get("kind")) : "training";
  const planType = str(fd, "plan_type", 40);
  const color = fd.get("color");
  const row: Record<string, unknown> = {
    kind,
    title: str(fd, "title", 200),
    location: str(fd, "location", 200) || null,
    description: str(fd, "description") || null,
    plan_type: kind === "training" && planType ? planType : null,
    color: isEventColor(color) ? color : null,
  };
  const mins = minutes(fd);
  if (mins && (kind === "training" || kind === "regatta")) row.planned_minutes = mins;
  const priority = str(fd, "priority", 1);
  if (kind === "regatta" && ["A", "B", "C"].includes(priority)) row.priority = priority;
  return row;
}

/**
 * Crea eventos. Entrenamientos y competencias: uno por día del rango.
 * Notas, lesiones y ciclos: una sola fila que dura todo el rango.
 */
export async function addEvents(formData: FormData): Promise<{ error?: string }> {
  const { supabase, profile } = await requireUser();

  const from = str(formData, "date_from");
  const to = str(formData, "date_to") || from;
  const time = str(formData, "time");
  const fields = eventFields(formData);
  const no = denied(profile, eventArea(String(fields.kind)));
  if (no) return { error: no };
  if (!fields.title) return { error: "Falta el título." };
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || to < from) return { error: "Revisa las fechas." };
  if (time && !TIME_RE.test(time)) return { error: "Hora inválida." };

  const target = parseTarget(str(formData, "athlete_id"));
  const base: Record<string, unknown> = { ...fields, team_id: profile!.team_id, athlete_id: target.athlete_id, all_day: !time };
  if (target.group_id) base.group_id = target.group_id;

  let rows: Record<string, unknown>[];
  if (isRangeKind(String(fields.kind))) {
    rows = [{ ...base, all_day: true, starts_at: utc(from, ""), ends_at: utc(to, "") }];
  } else {
    const dates: string[] = [];
    for (const d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
      dates.push(d.toISOString().slice(0, 10));
      if (dates.length > MAX_DAYS) return { error: `Máximo ${MAX_DAYS} días por vez.` };
    }
    // hora guardada como UTC literal: se muestra tal cual se escribió
    rows = dates.map((date) => ({ ...base, starts_at: utc(date, time) }));
  }

  const { error } = await supabase.from("events").insert(rows);
  if (error) return { error: friendly(error.message) };

  if (formData.get("save_template") === "on" && !denied(profile, "calendario")) {
    const { error: tErr } = await supabase.from("event_templates").insert({
      team_id: profile!.team_id,
      title: fields.title,
      kind: fields.kind,
      plan_type: fields.plan_type,
      description: fields.description,
      location: fields.location,
      planned_minutes: fields.planned_minutes ?? null,
      color: fields.color,
    });
    if (tErr) return { error: `El evento se creó, pero la plantilla no: ${friendly(tErr.message)}` };
  }

  refresh();
  return {};
}

/** Tipo de un evento del equipo y si el usuario puede editarlo (lesiones = salud). */
async function editable(ctx: Awaited<ReturnType<typeof requireUser>>, id: string): Promise<string | null> {
  const { data } = await ctx.supabase.from("events").select("kind").eq("id", id).eq("team_id", ctx.profile?.team_id ?? "").maybeSingle();
  return data ? denied(ctx.profile, eventArea(data.kind)) : "El evento ya no existe.";
}

export async function updateEvent(_prev: string | null, fd: FormData): Promise<string | null> {
  const ctx = await requireUser();
  const { supabase, profile } = ctx;
  const id = str(fd, "id");
  if (!isUuid(id)) return "Evento inválido.";
  const fields = eventFields(fd);
  const no = (await editable(ctx, id)) ?? denied(profile, eventArea(String(fields.kind)));
  if (no) return no;
  if (!fields.title) return "Falta el título.";
  const date = str(fd, "date");
  const dateTo = str(fd, "date_to");
  const time = str(fd, "time");
  if (!DATE_RE.test(date) || (time && !TIME_RE.test(time))) return "Revisa la fecha y la hora.";

  const target = parseTarget(str(fd, "athlete_id"));
  const row: Record<string, unknown> = {
    ...fields,
    athlete_id: target.athlete_id,
    starts_at: utc(date, time),
    all_day: !time,
  };
  if (target.group_id || fd.get("had_group") === "1") row.group_id = target.group_id;
  if (isRangeKind(String(fields.kind))) {
    row.ends_at = utc(DATE_RE.test(dateTo) && dateTo >= date ? dateTo : date, "");
    row.all_day = true;
  } else {
    // si antes era nota/lesión/ciclo, no debe quedar con el rango viejo
    row.ends_at = null;
  }
  const result = str(fd, "result", 200);
  if (fields.kind === "regatta" && (result || fd.get("had_result") === "1")) row.result = result || null;
  // si se quitan minutos o prioridad, hay que limpiar la columna (solo si existía)
  if (fd.get("had_minutes") === "1" && !("planned_minutes" in row)) row.planned_minutes = null;
  if (fd.get("had_priority") === "1" && !("priority" in row)) row.priority = null;

  const { error } = await supabase.from("events").update(row).eq("id", id).eq("team_id", profile!.team_id);
  if (error) return friendly(error.message);
  refresh();
  revalidatePath(`/calendario/${id}`);
  return "ok";
}

/** Mueve un evento `days` días (arrastrar en el calendario). Conserva hora y duración. */
export async function moveEvent(id: string, days: number): Promise<{ error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!isUuid(id) || !Number.isInteger(days) || !days || Math.abs(days) > 400) return { error: "Movimiento inválido." };
  const { data: ev } = await supabase.from("events").select("kind, starts_at, ends_at").eq("id", id).eq("team_id", profile!.team_id).maybeSingle();
  if (!ev) return { error: "El evento ya no existe." };
  const no = denied(profile, eventArea(ev.kind));
  if (no) return { error: no };
  const shift = (iso: string) => new Date(Date.parse(iso) + days * 864e5).toISOString();
  const { error } = await supabase
    .from("events")
    .update({ starts_at: shift(ev.starts_at), ...(ev.ends_at ? { ends_at: shift(ev.ends_at) } : {}) })
    .eq("id", id)
    .eq("team_id", profile!.team_id);
  if (error) return { error: friendly(error.message) };
  refresh();
  return {};
}

export async function deleteEvent(fd: FormData) {
  const ctx = await requireUser();
  const { supabase, profile } = ctx;
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  const no = await editable(ctx, id);
  if (no) throw new Error(no);
  const { error } = await supabase.from("events").delete().eq("id", id).eq("team_id", profile!.team_id);
  if (error) throw new Error(error.message);
  refresh();
  const back = str(fd, "volver");
  redirect(back.startsWith("/equipos/") || back.startsWith("/calendario") ? back : "/calendario");
}

/**
 * Copia un evento: a otros destinatarios (equipo, grupos, deportistas) y/o
 * repitiéndolo cada semana. Es el "replicar" de Nolio.
 */
export async function replicateEvent(_prev: string | null, fd: FormData): Promise<string | null> {
  const { supabase, profile } = await requireUser();
  const id = str(fd, "id");
  if (!isUuid(id)) return "Evento inválido.";
  const { data: ev, error: readErr } = await supabase.from("events").select("*").eq("id", id).eq("team_id", profile!.team_id).maybeSingle();
  if (readErr || !ev) return "No se encontró el evento.";
  const no = denied(profile, eventArea(ev.kind));
  if (no) return no;

  const weeks = Math.min(26, Math.max(0, Number(str(fd, "weeks")) || 0));
  const date = str(fd, "date");
  const targets = fd.getAll("targets").map(String);
  if (!weeks && !targets.length && !DATE_RE.test(date)) return "Elige a quién copiarlo, una fecha o cuántas semanas repetirlo.";

  // todo lo del evento menos su identidad
  const { id: _id, created_at: _c, athletes: _a, ...base } = ev as Record<string, unknown>;
  void _id; void _c; void _a;
  const start = new Date(String(ev.starts_at));
  const span = ev.ends_at ? Date.parse(String(ev.ends_at)) - start.getTime() : null;
  const shift = (days: number, from = start) => {
    const s = new Date(from.getTime() + days * 86400000);
    return { starts_at: s.toISOString(), ...(span != null ? { ends_at: new Date(s.getTime() + span).toISOString() } : {}) };
  };

  // fecha base de las copias: la elegida o la del evento
  const baseStart = DATE_RE.test(date) ? new Date(`${date}T${String(ev.starts_at).slice(11, 16)}:00Z`) : start;
  const moved = baseStart.getTime() !== start.getTime();
  const who = targets.length ? targets.map(parseTarget) : [{ athlete_id: ev.athlete_id as string | null, group_id: (ev.group_id ?? null) as string | null }];

  const rows: Record<string, unknown>[] = [];
  for (const t of who) {
    const sameTarget = t.athlete_id === ev.athlete_id && (t.group_id ?? null) === (ev.group_id ?? null);
    for (let w = 0; w <= weeks; w++) {
      if (w === 0 && sameTarget && !moved) continue; // sería un duplicado exacto del original
      const row: Record<string, unknown> = { ...base, ...shift(w * 7, baseStart), athlete_id: t.athlete_id };
      if (t.group_id || "group_id" in base) row.group_id = t.group_id;
      rows.push(row);
    }
  }
  if (!rows.length) return "No hay nada que copiar con esas opciones.";
  if (rows.length > 300) return "Son demasiadas copias de una vez (máximo 300).";

  const { error } = await supabase.from("events").insert(rows);
  if (error) return friendly(error.message);
  refresh();
  return `ok:${rows.length}`;
}

export async function saveAsTemplate(fd: FormData) {
  const { supabase, profile } = await requireUser();
  const no = denied(profile, "calendario");
  if (no) throw new Error(no);
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  const { data: ev } = await supabase.from("events").select("*").eq("id", id).eq("team_id", profile!.team_id).maybeSingle();
  if (!ev) return;
  const { error } = await supabase.from("event_templates").insert({
    team_id: profile!.team_id,
    title: ev.title,
    kind: ev.kind,
    plan_type: ev.plan_type,
    description: ev.description,
    location: ev.location,
    planned_minutes: ev.planned_minutes ?? null,
    color: ev.color ?? null,
  });
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/calendario");
  redirect(`/calendario/${id}?plantilla=1`);
}

export async function deleteTemplate(fd: FormData) {
  const { supabase, profile } = await requireUser();
  const no = denied(profile, "calendario");
  if (no) throw new Error(no);
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  await supabase.from("event_templates").delete().eq("id", id).eq("team_id", profile!.team_id);
  revalidatePath("/calendario");
}

// ─── Debrief, "visto" y comentarios ─────────────────────────────────────────

export type DebriefInput = {
  eventId: string | null;
  title?: string;
  date?: string;
  duration_min: number | null;
  rpe: number | null;
  feeling: number | null;
  notes: string;
};

/** El deportista registra cómo le fue (o una sesión libre si no hay evento). */
export async function saveDebrief(input: DebriefInput): Promise<{ error?: string }> {
  const { supabase, user, profile } = await requireUser();
  if (!profile?.team_id) return { error: "No perteneces a un equipo." };
  const { data: me } = await supabase.from("athletes").select("id").eq("profile_id", user.id).eq("team_id", profile.team_id).maybeSingle();
  if (!me) return { error: "Tu cuenta no está vinculada a un deportista del equipo." };

  const int = (v: number | null, min: number, max: number) =>
    v != null && Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max ? Number(v) : null;
  const rpe = int(input.rpe, 1, 10);
  const duration = int(input.duration_min, 1, 1440);
  if (!rpe || !duration) return { error: "Pon la duración y qué tan duro fue (RPE)." };

  const row: Record<string, unknown> = {
    team_id: profile.team_id,
    athlete_id: me.id,
    duration_min: duration,
    rpe,
    feeling: int(input.feeling, 1, 5),
    notes: String(input.notes || "").trim().slice(0, 2000) || null,
    updated_at: new Date().toISOString(),
  };

  let error;
  if (input.eventId) {
    if (!isUuid(input.eventId)) return { error: "Evento inválido." };
    const { data: ev } = await supabase.from("events").select("id, title, starts_at").eq("id", input.eventId).maybeSingle();
    if (!ev) return { error: "El evento ya no existe." };
    ({ error } = await supabase
      .from("session_logs")
      .upsert({ ...row, event_id: ev.id, title: ev.title, log_date: String(ev.starts_at).slice(0, 10) }, { onConflict: "event_id,athlete_id" }));
  } else {
    const date = input.date && DATE_RE.test(input.date) ? input.date : todayYmd();
    const title = String(input.title || "").trim().slice(0, 200) || "Sesión libre";
    ({ error } = await supabase.from("session_logs").insert({ ...row, title, log_date: date }));
  }
  if (error) return { error: friendly(error.message) };
  refresh();
  revalidatePath("/formularios");
  return {};
}

export async function deleteLog(fd: FormData) {
  const { supabase } = await requireUser();
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  await supabase.from("session_logs").delete().eq("id", id); // RLS: solo las propias (o staff)
  refresh();
  revalidatePath("/formularios");
}

/** El coach marca una sesión como vista. */
export async function markSeen(fd: FormData) {
  const { supabase, profile } = await requireUser();
  if (denied(profile, "calendario")) return;
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  await supabase.from("session_logs").update({ coach_seen_at: new Date().toISOString() }).eq("id", id).eq("team_id", profile!.team_id);
  refresh();
}

export async function addComment(eventId: string, athleteId: string, body: string): Promise<{ error?: string }> {
  const { supabase, user, profile } = await requireUser();
  const text = body.trim().slice(0, 4000);
  if (!text || !isUuid(eventId) || !isUuid(athleteId) || !profile?.team_id) return { error: "Mensaje vacío." };
  const no = isStaff(profile) ? denied(profile, "calendario") : null;
  if (no) return { error: no };
  const { error } = await supabase
    .from("event_comments")
    .insert({ team_id: profile.team_id, event_id: eventId, athlete_id: athleteId, author_id: user.id, body: text });
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/calendario/${eventId}`);
  revalidatePath("/mensajes");
  return {};
}
