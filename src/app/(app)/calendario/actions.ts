"use server";

import { revalidatePath } from "next/cache";
import { requireUser, isStaff } from "@/lib/auth";
import { isEventColor } from "./eventColors";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 62;

/** Crea el mismo evento en cada día del rango [date_from, date_to]. La hora es opcional. */
export async function addEvents(formData: FormData): Promise<{ error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!isStaff(profile)) return { error: "Solo staff puede crear eventos." };

  const title = String(formData.get("title") || "").trim();
  const from = String(formData.get("date_from") || "");
  const to = String(formData.get("date_to") || from);
  const time = String(formData.get("time") || "");
  if (!title) return { error: "Falta el título." };
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || to < from) return { error: "Revisa las fechas." };
  if (time && !/^\d{2}:\d{2}$/.test(time)) return { error: "Hora inválida." };

  const dates: string[] = [];
  for (const d = new Date(`${from}T00:00:00Z`); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    dates.push(d.toISOString().slice(0, 10));
    if (dates.length > MAX_DAYS) return { error: `Máximo ${MAX_DAYS} días por vez.` };
  }

  const kind = String(formData.get("kind") || "training");
  const planType = String(formData.get("plan_type") || "");
  const color = formData.get("color");

  const base = {
    team_id: profile!.team_id,
    kind,
    title,
    location: String(formData.get("location") || "") || null,
    description: String(formData.get("description") || "") || null,
    athlete_id: null as string | null,
    group_id: null as string | null,
    plan_type: kind === "training" && planType ? planType : null,
    color: isEventColor(color) ? color : null,
    all_day: !time,
  };

  // "Para": vacío = todo el equipo · "g:<id>" = un grupo · id = un deportista
  const target = String(formData.get("athlete_id") || "");
  const UUID = /^[0-9a-f-]{36}$/i;
  if (target.startsWith("g:") && UUID.test(target.slice(2))) base.group_id = target.slice(2);
  else if (UUID.test(target)) base.athlete_id = target;
  // sin grupo no se manda la columna (funciona aunque falte la migración 0023)
  const { group_id, ...noGroup } = base;
  const baseRow = group_id ? base : noGroup;

  // hora guardada como UTC literal: se muestra tal cual se escribió
  const rows = dates.map((date) => ({ ...baseRow, starts_at: new Date(`${date}T${time || "00:00"}:00Z`).toISOString() }));
  const { error } = await supabase.from("events").insert(rows);
  if (error) {
    return {
      error: /group_id/.test(error.message)
        ? "Falta correr la migración 0023_forms_groups_invites.sql en Supabase."
        : /all_day|color/.test(error.message)
          ? "Falta correr la migración 0021_event_color_allday.sql en Supabase."
          : error.message,
    };
  }

  revalidatePath("/calendario");
  revalidatePath("/equipos", "layout");
  return {};
}
