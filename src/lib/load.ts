// Carga de entrenamiento sin sensores (método de Foster):
//   carga de sesión = RPE (1-10) × minutos
//   monotonía = media diaria / desviación estándar diaria (7 días)
//   strain    = carga semanal × monotonía
//   ACWR      = carga de los últimos 7 días / promedio semanal de los últimos 28

import { localNow } from "./date.ts";

export type LogLite = {
  athlete_id: string;
  log_date: string; // YYYY-MM-DD
  duration_min: number | null;
  rpe: number | null;
};

export const sessionLoad = (l: Pick<LogLite, "duration_min" | "rpe">) => (l.duration_min ?? 0) * (l.rpe ?? 0);

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export type LoadStats = {
  week: number; // carga últimos 7 días
  minutes: number; // minutos últimos 7 días
  sessions: number; // sesiones últimos 7 días
  chronic: number; // promedio semanal de los últimos 28 días
  acwr: number | null;
  monotony: number | null;
  strain: number | null;
};

/** Indicadores de un deportista a partir de sus sesiones (pasar al menos 28 días). */
export function loadStats(logs: LogLite[], today = localNow()): LoadStats {
  const d7 = ymd(addDays(today, -6));
  const d28 = ymd(addDays(today, -27));
  const end = ymd(today);
  const daily = new Map<string, number>();
  let week = 0, minutes = 0, sessions = 0, sum28 = 0;
  for (const l of logs) {
    if (l.log_date > end || l.log_date < d28) continue;
    const load = sessionLoad(l);
    sum28 += load;
    if (l.log_date >= d7) {
      week += load;
      minutes += l.duration_min ?? 0;
      sessions += 1;
      daily.set(l.log_date, (daily.get(l.log_date) ?? 0) + load);
    }
  }
  const chronic = sum28 / 4;
  // con menos de 3 semanas de historial el agudo:crónico sale 4.00 (falsa sobrecarga)
  const d21 = ymd(addDays(today, -21));
  const hasHistory = logs.some((l) => l.log_date <= d21);
  const days = Array.from({ length: 7 }, (_, i) => daily.get(ymd(addDays(today, -i))) ?? 0);
  const mean = week / 7;
  const sd = Math.sqrt(days.reduce((s, v) => s + (v - mean) ** 2, 0) / 7);
  const monotony = week > 0 && sd > 0 ? mean / sd : null;
  return {
    week,
    minutes,
    sessions,
    chronic,
    acwr: hasHistory && chronic > 0 ? week / chronic : null,
    monotony,
    strain: monotony != null ? week * monotony : null,
  };
}

export type WeekPoint = { start: string; label: string; load: number; minutes: number; sessions: number };

/** Carga por semana (lunes a domingo), de la más antigua a la actual. */
export function weeklySeries(logs: LogLite[], weeks = 8, today = localNow()): WeekPoint[] {
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const out: WeekPoint[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const s = addDays(monday, -7 * w);
    const a = ymd(s), b = ymd(addDays(s, 6));
    const inWeek = logs.filter((l) => l.log_date >= a && l.log_date <= b);
    out.push({
      start: a,
      label: s.toLocaleDateString("es-PE", { day: "numeric", month: "short" }),
      load: inWeek.reduce((t, l) => t + sessionLoad(l), 0),
      minutes: inWeek.reduce((t, l) => t + (l.duration_min ?? 0), 0),
      sessions: inWeek.length,
    });
  }
  return out;
}

/** Semáforo del ACWR: 0.8–1.3 óptimo, >1.5 riesgo. */
export function acwrTone(acwr: number | null): { label: string; cls: string } {
  if (acwr == null) return { label: "Sin datos", cls: "text-ink-3" };
  if (acwr > 1.5) return { label: "Sobrecarga", cls: "text-bad-text" };
  if (acwr > 1.3) return { label: "Alta", cls: "text-warn-text" };
  if (acwr < 0.8) return { label: "Baja", cls: "text-warn-text" };
  return { label: "Óptima", cls: "text-ok-text" };
}

export const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}` : `${m} min`);

export const RPE_WORDS = ["", "Muy suave", "Suave", "Moderado", "Algo duro", "Duro", "Duro", "Muy duro", "Muy duro", "Casi máximo", "Máximo"];
export const FEELING = ["", "😫 Muy mal", "😕 Mal", "😐 Normal", "🙂 Bien", "😄 Excelente"];
