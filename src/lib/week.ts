import { todayYmd } from "./date.ts";

/** Lunes de la semana de `now` (zona del equipo), como YYYY-MM-DD. */
export function weekStart(now = new Date()) {
  const d = new Date(`${todayYmd(now)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
