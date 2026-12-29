"use server";

import { bumpKg, checkIndex, cleanDays, parseWeek, weeksBetween } from "@/lib/plan";
import { revalidatePath } from "next/cache";
import { denied, requireUser } from "@/lib/auth";
import { loadWeeks } from "./data";
import { cleanInfo } from "./template";
import type { Days, InfoSection } from "./types";

type Result = { error?: string };

/** Contexto de staff con el deportista comprobado: solo se planifica a gente del propio equipo. */
async function planContext(athleteIds: string[]) {
  const { supabase, profile } = await requireUser();
  const no = denied(profile, "plan");
  if (no || !profile?.team_id) return { error: no ?? "Sin equipo." } as const;
  const ids = [...new Set(athleteIds)];
  const { data } = await supabase.from("athletes").select("id").eq("team_id", profile.team_id).in("id", ids);
  if ((data?.length ?? 0) !== ids.length) return { error: "Ese deportista no es de tu equipo activo." } as const;
  return { supabase, teamId: profile.team_id } as const;
}

function refreshPlan() {
  revalidatePath("/rutina", "layout");
  revalidatePath("/equipos", "layout");
}

/** Guarda la semana `week` (lunes) o, con null, la semana tipo. */
export async function saveRoutine(
  athleteId: string,
  week: string | null,
  data: { title: string; subtitle: string; days: Days; info: InfoSection[] },
): Promise<Result> {
  const ctx = await planContext([athleteId]);
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, teamId } = ctx;
  const ws = week === null ? null : parseWeek(week);
  if (week !== null && !ws) return { error: "Semana inválida." };

  const days = cleanDays(data.days, teamId);
  const now = new Date().toISOString();
  if (ws) {
    const { error } = await supabase
      .from("routine_weeks")
      .upsert({ team_id: teamId, athlete_id: athleteId, week_start: ws, days, updated_at: now }, { onConflict: "athlete_id,week_start" });
    if (error) return { error: error.message };
  }
  // título y secciones son del plan entero; `days` de la semana tipo solo se toca al editarla
  const { error } = await supabase.from("routines").upsert(
    {
      team_id: teamId,
      athlete_id: athleteId,
      title: data.title.trim() || "Plan físico",
      subtitle: data.subtitle.trim() || null,
      info: cleanInfo(data.info),
      updated_at: now,
      ...(ws ? {} : { days }),
    },
    { onConflict: "athlete_id" },
  );
  if (error) return { error: error.message };
  refreshPlan();
  return {};
}

/** Copia un plan a otras semanas y/o deportistas, subiendo el peso `pct` % por semana. */
export async function copyWeek(input: {
  days: Days;
  fromWeek: string;
  athleteIds: string[];
  weeks: string[];
  pct: number;
}): Promise<Result & { count?: number }> {
  const from = parseWeek(input.fromWeek);
  const weeks = [...new Set(input.weeks.map(parseWeek))].filter((w): w is string => !!w).slice(0, 16);
  if (!from || !weeks.length || !input.athleteIds.length) return { error: "Elige al menos una semana." };
  if (input.athleteIds.length > 100) return { error: "Son demasiados deportistas a la vez." };
  const pct = Math.max(-50, Math.min(50, Number(input.pct) || 0));
  const ctx = await planContext(input.athleteIds);
  if ("error" in ctx) return { error: ctx.error };

  const days = cleanDays(input.days, ctx.teamId);
  const now = new Date().toISOString();
  const rows = [...new Set(input.athleteIds)].flatMap((athlete_id) =>
    weeks.map((ws) => ({
      team_id: ctx.teamId,
      athlete_id,
      week_start: ws,
      days: bumpKg(days, pct, weeksBetween(from, ws)),
      updated_at: now,
    })),
  );
  const { error } = await ctx.supabase.from("routine_weeks").upsert(rows, { onConflict: "athlete_id,week_start" });
  if (error) return { error: error.message };
  // quien todavía no tenía plan necesita su fila en routines (título y "Con plan" en la lista del equipo)
  await ctx.supabase
    .from("routines")
    .upsert([...new Set(input.athleteIds)].map((athlete_id) => ({ team_id: ctx.teamId, athlete_id, title: "Plan físico" })), {
      onConflict: "athlete_id",
      ignoreDuplicates: true,
    });
  refreshPlan();
  return { count: rows.length };
}

/** Intercambia el plan físico de dos fechas (arrastrar en el calendario del deportista). */
export async function movePlanDay(athleteId: string, from: string, to: string): Promise<Result> {
  const [wa, wb] = [parseWeek(from), parseWeek(to)];
  if (!wa || !wb || from === to) return { error: "Fecha inválida." };
  const ctx = await planContext([athleteId]);
  if ("error" in ctx) return { error: ctx.error };
  const { supabase, teamId } = ctx;
  const dayOf = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
  const [plan, { data: checks }] = await Promise.all([
    loadWeeks(supabase, athleteId, [wa, wb]),
    supabase.from("routine_checks").select("week_start, weekday, done_indexes").eq("athlete_id", athleteId).in("week_start", [wa, wb]),
  ]);
  const marked = (ws: string, wd: number) => checks?.some((c) => c.week_start === ws && c.weekday === wd && c.done_indexes?.length);
  if (marked(wa, dayOf(from)) || marked(wb, dayOf(to))) return { error: "Ese día ya tiene ejercicios marcados por el deportista: no se puede mover." };

  const a: Days = { ...plan.daysFor(wa) };
  const b: Days = wa === wb ? a : { ...plan.daysFor(wb) };
  const moving = a[String(dayOf(from))];
  a[String(dayOf(from))] = b[String(dayOf(to))];
  b[String(dayOf(to))] = moving;
  const row = (ws: string, days: Days) => ({
    team_id: teamId, athlete_id: athleteId, week_start: ws, days: cleanDays(days, teamId), updated_at: new Date().toISOString(),
  });
  const { error } = await supabase
    .from("routine_weeks")
    .upsert(wa === wb ? [row(wa, a)] : [row(wa, a), row(wb, b)], { onConflict: "athlete_id,week_start" });
  if (error) return { error: error.message };
  refreshPlan();
  return {};
}

/** Borra el plan propio de una semana: vuelve a mostrarse la semana tipo. */
export async function deleteWeek(athleteId: string, week: string): Promise<Result> {
  const ws = parseWeek(week);
  if (!ws) return { error: "Semana inválida." };
  const ctx = await planContext([athleteId]);
  if ("error" in ctx) return { error: ctx.error };
  const { error } = await ctx.supabase.from("routine_weeks").delete().eq("athlete_id", athleteId).eq("week_start", ws);
  if (error) return { error: error.message };
  refreshPlan();
  return {};
}

async function myAthleteId(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], userId: string) {
  const { data } = await supabase.from("athletes").select("id").eq("profile_id", userId).maybeSingle();
  return data?.id as string | undefined;
}

export async function toggleCheck(week: string, weekday: number, index: number) {
  const { supabase, user } = await requireUser();
  const athleteId = await myAthleteId(supabase, user.id);
  if (!athleteId) throw new Error("Tu cuenta no está vinculada a un atleta.");

  const ws = parseWeek(week);
  if (!ws) throw new Error("Semana inválida.");
  const { data: existing } = await supabase
    .from("routine_checks")
    .select("done_indexes")
    .eq("athlete_id", athleteId)
    .eq("week_start", ws)
    .eq("weekday", weekday)
    .maybeSingle();

  const current: number[] = existing?.done_indexes ?? [];
  const next = current.includes(index)
    ? current.filter((i) => i !== index)
    : [...current, index];

  const { error } = await supabase
    .from("routine_checks")
    .upsert(
      { athlete_id: athleteId, week_start: ws, weekday, done_indexes: next },
      { onConflict: "athlete_id,week_start,weekday" },
    );
  if (error) throw new Error(error.message);
  revalidatePath("/rutina");
}

/** Desmarca los ejercicios de una sesión del día. */
export async function clearChecks(week: string, weekday: number, session: number) {
  const { supabase, user } = await requireUser();
  const athleteId = await myAthleteId(supabase, user.id);
  if (!athleteId) throw new Error("Tu cuenta no está vinculada a un atleta.");

  const ws = parseWeek(week);
  if (!ws) throw new Error("Semana inválida.");
  const { data: existing } = await supabase
    .from("routine_checks")
    .select("done_indexes")
    .eq("athlete_id", athleteId)
    .eq("week_start", ws)
    .eq("weekday", weekday)
    .maybeSingle();
  const from = checkIndex(session, 0);
  const keep = ((existing?.done_indexes ?? []) as number[]).filter((i) => i < from || i >= from + 100);
  const { error } = await supabase
    .from("routine_checks")
    .upsert(
      { athlete_id: athleteId, week_start: ws, weekday, done_indexes: keep },
      { onConflict: "athlete_id,week_start,weekday" },
    );
  if (error) throw new Error(error.message);
  revalidatePath("/rutina");
}

export async function logWeight(weekday: number, index: number, name: string, kg: number, reps: number) {
  const { supabase, user } = await requireUser();
  const athleteId = await myAthleteId(supabase, user.id);
  if (!athleteId) throw new Error("Tu cuenta no está vinculada a un atleta.");

  const { error } = await supabase.from("exercise_logs").insert({
    athlete_id: athleteId,
    weekday,
    exercise_index: index,
    exercise_name: name.slice(0, 200),
    kg,
    reps,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/rutina");
}

export async function deleteLog(logId: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("exercise_logs").delete().eq("id", logId);
  if (error) throw new Error(error.message);
  revalidatePath("/rutina");
}

export async function completeSession(title: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("complete_training_session", { p_title: title });
  if (error) throw new Error(error.message);
  revalidatePath("/pagina-equipo");
}
