"use server";

import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { eventIsFor, staffContext, teamGroups, getAthlete } from "../../data";
import { loadStats } from "@/lib/load";
import { weekStart } from "@/lib/week";

const MODEL = "claude-opus-5-5";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ago = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

export async function generateWeeklySummary(
  teamId: string,
  athleteId: string,
): Promise<{ summary?: string; error?: string }> {
  if (!UUID_RE.test(teamId) || !UUID_RE.test(athleteId)) return { error: "Datos inválidos." };
  if (!process.env.ANTHROPIC_API_KEY) {
    return { error: "Falta configurar la clave de IA (ANTHROPIC_API_KEY) en Vercel." };
  }
  const { supabase } = await staffContext();
  const athlete = await getAthlete(teamId, athleteId);

  const { data: consent } = await supabase
    .from("athlete_ai_consent")
    .select("granted")
    .eq("athlete_id", athleteId)
    .maybeSingle();
  if (!consent?.granted) {
    return { error: `${athlete.full_name.split(" ")[0]} aún no autorizó el uso de IA con sus datos (se activa en su cuenta).` };
  }

  const from28 = ago(27);
  const [{ data: logs }, { data: checkins }, { data: events }, groups] = await Promise.all([
    supabase
      .from("session_logs")
      .select("athlete_id, log_date, title, duration_min, rpe, feeling, notes")
      .eq("athlete_id", athleteId)
      .gte("log_date", from28)
      .order("log_date"),
    supabase
      .from("health_checkins")
      .select("checkin_date, sleep_hours, sleep_quality, mood, soreness_overall, notes")
      .eq("athlete_id", athleteId)
      .gte("checkin_date", ago(6))
      .order("checkin_date"),
    supabase
      .from("events")
      .select("title, kind, starts_at, athlete_id, group_id, planned_minutes")
      .eq("team_id", teamId)
      .gte("starts_at", `${ago(6)}T00:00:00Z`)
      .lte("starts_at", `${new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)}T23:59:59Z`)
      .order("starts_at"),
    teamGroups(teamId),
  ]);

  const allLogs = (logs ?? []) as {
    athlete_id: string; log_date: string; title: string | null; duration_min: number | null;
    rpe: number | null; feeling: number | null; notes: string | null;
  }[];
  const stats = loadStats(allLogs);
  const mine = (events ?? []).filter(eventIsFor(athleteId, groups));
  const today = new Date().toISOString().slice(0, 10);

  const data = {
    deportista: { nombre: athlete.full_name, clase: athlete.boat_class },
    hoy: today,
    carga_foster: {
      carga_7_dias: Math.round(stats.week),
      minutos_7_dias: stats.minutes,
      sesiones_7_dias: stats.sessions,
      promedio_semanal_28_dias: Math.round(stats.chronic),
      agudo_cronico: stats.acwr != null ? Number(stats.acwr.toFixed(2)) : null,
      monotonia: stats.monotony != null ? Number(stats.monotony.toFixed(2)) : null,
    },
    sesiones_ultimos_7_dias: allLogs
      .filter((l) => l.log_date >= ago(6))
      .map((l) => ({ fecha: l.log_date, titulo: l.title, min: l.duration_min, rpe: l.rpe, sensacion_1a5: l.feeling, notas: l.notes })),
    check_ins_salud_7_dias: checkins ?? [],
    eventos_planificados: mine.map((e) => ({ fecha: e.starts_at.slice(0, 16), tipo: e.kind, titulo: e.title })),
  };

  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system:
        "Eres el asistente de un entrenador deportivo (vela y otros deportes). Escribes en español neutro, claro y sin tecnicismos innecesarios. " +
        "Resume la semana de UN deportista para su coach con base solo en los datos dados; no inventes nada. Si faltan datos, dilo. " +
        "No des diagnósticos médicos: ante dolor o lesión, sugiere que lo revise un profesional. " +
        "Formato: 3 secciones cortas con títulos en negrita: **Cómo va la semana** (carga, sesiones, sensaciones), **Señales a vigilar** (agudo:crónico alto >1.5, monotonía alta >2, mal sueño, dolor, ánimo bajo) y **Sugerencia para el coach** (1 o 2 acciones concretas). Máximo 180 palabras.",
      messages: [{ role: "user", content: `Datos del deportista (JSON):\n${JSON.stringify(data)}` }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return { error: "La IA está saturada. Intenta en un minuto." };
    if (e instanceof Anthropic.AuthenticationError) return { error: "La clave de IA no es válida." };
    return { error: "No se pudo generar el resumen. Intenta de nuevo." };
  }
  if (response.stop_reason === "refusal") return { error: "La IA no pudo generar este resumen." };
  const text = response.content
    .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!text) return { error: "La IA no devolvió texto. Intenta de nuevo." };

  const { error } = await supabase
    .from("weekly_summaries")
    .upsert(
      { team_id: teamId, athlete_id: athleteId, week_start: weekStart(), summary: text, model: MODEL, created_at: new Date().toISOString() },
      { onConflict: "athlete_id,week_start" },
    );
  if (error) return { error: error.message };
  revalidatePath(`/equipos/${teamId}/${athleteId}`);
  return { summary: text };
}
