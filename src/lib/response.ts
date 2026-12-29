// ¿Cómo responde el deportista a la carga? Compara sus últimos 7 días con sus
// propias 3 semanas anteriores. Lógica pura, probada en tests/. Las reglas son
// orientativas: ayudan a mirar, no diagnostican.
import { loadStats, type LogLite } from "./load.ts";
import { shiftYmd } from "./plan.ts";

export type Checkin = {
  checkin_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  soreness_overall: number | null;
};
export type Recovery = {
  day: string;
  source: string;
  sleep_hours: number | null;
  sleep_score: number | null;
  hrv: number | null;
  resting_hr: number | null;
  recovery: number | null;
};
export type Day = {
  day: string;
  sleep: number | null;
  sleepQuality: number | null;
  mood: number | null;
  soreness: number | null;
  hrv: number | null;
  rhr: number | null;
  recovery: number | null;
};

const SOURCE_ORDER = ["whoop", "intervals", "manual"];
const n = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Une check-in y relojes, un registro por día. Las horas que escribió el deportista mandan. */
export function mergeDays(checkins: Checkin[], recovery: Recovery[]): Day[] {
  const days = new Map<string, Day>();
  const at = (day: string) => {
    let d = days.get(day);
    if (!d) days.set(day, (d = { day, sleep: null, sleepQuality: null, mood: null, soreness: null, hrv: null, rhr: null, recovery: null }));
    return d;
  };
  for (const c of checkins) {
    const d = at(c.checkin_date);
    d.sleep = n(c.sleep_hours);
    d.sleepQuality = n(c.sleep_quality);
    d.mood = n(c.mood);
    d.soreness = n(c.soreness_overall);
  }
  for (const r of [...recovery].sort((a, b) => SOURCE_ORDER.indexOf(a.source) - SOURCE_ORDER.indexOf(b.source))) {
    const d = at(r.day);
    d.sleep ??= n(r.sleep_hours);
    d.hrv ??= n(r.hrv);
    d.rhr ??= n(r.resting_hr);
    d.recovery ??= n(r.recovery);
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export function mean(values: (number | null | undefined)[], min = 1): number | null {
  const v = values.filter((x): x is number => x != null);
  return v.length >= min ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export type Tone = "ok" | "warn" | "bad";
export type Signal = { key: string; label: string; value: string; detail: string; tone: Tone };
export type Verdict = { key: "sin_datos" | "bajar" | "vigilar" | "margen" | "bien"; label: string; text: string; tone: Tone | "none" };

export type ResponseLog = LogLite & { feeling: number | null };

const f1 = (x: number) => x.toFixed(1).replace(".0", "");

export function assess({ logs, days, today }: { logs: ResponseLog[]; days: Day[]; today: string }): { verdict: Verdict; signals: Signal[] } {
  const d7 = shiftYmd(today, -6);
  const d28 = shiftYmd(today, -27);
  const now = days.filter((d) => d.day >= d7 && d.day <= today);
  const before = days.filter((d) => d.day >= d28 && d.day < d7);
  const cmp = (k: "sleep" | "mood" | "soreness" | "hrv" | "rhr" | "recovery") => ({
    cur: mean(now.map((d) => d[k]), 3),
    base: mean(before.map((d) => d[k]), 5),
  });
  const signals: Signal[] = [];
  const add = (key: string, label: string, value: string, detail: string, tone: Tone) => signals.push({ key, label, value, detail, tone });
  const versus = (base: number | null, unit = "") => (base != null ? `antes ${f1(base)}${unit}` : "todavía sin semanas anteriores para comparar");

  // ── respuesta del cuerpo ──
  const sleep = cmp("sleep");
  if (sleep.cur != null) {
    const drop = sleep.base != null ? sleep.base - sleep.cur : 0;
    add("sleep", "Sueño", `${f1(sleep.cur)} h`, versus(sleep.base, " h"), sleep.cur < 6 ? "bad" : sleep.cur < 7 || drop >= 1 ? "warn" : "ok");
  }
  const sore = cmp("soreness");
  if (sore.cur != null) {
    const rise = sore.base != null ? sore.cur - sore.base : 0;
    add("soreness", "Fatiga y dolor", `${f1(sore.cur)} de 7`, versus(sore.base), sore.cur >= 5.5 ? "bad" : sore.cur >= 4.5 || rise >= 1 ? "warn" : "ok");
  }
  const mood = cmp("mood");
  if (mood.cur != null) {
    const drop = mood.base != null ? mood.base - mood.cur : 0;
    add("mood", "Ánimo", `${f1(mood.cur)} de 7`, versus(mood.base), mood.cur <= 2.5 ? "bad" : mood.cur <= 3.5 || drop >= 1 ? "warn" : "ok");
  }
  const hrv = cmp("hrv");
  if (hrv.cur != null) {
    const pct = hrv.base ? (hrv.cur / hrv.base - 1) * 100 : 0;
    add("hrv", "Variabilidad cardíaca (VFC)", `${Math.round(hrv.cur)} ms`, versus(hrv.base, " ms"), pct <= -20 ? "bad" : pct <= -10 ? "warn" : "ok");
  }
  const rhr = cmp("rhr");
  if (rhr.cur != null) {
    const rise = rhr.base != null ? rhr.cur - rhr.base : 0;
    add("rhr", "Pulso en reposo", `${Math.round(rhr.cur)} lpm`, versus(rhr.base, " lpm"), rise >= 8 ? "bad" : rise >= 5 ? "warn" : "ok");
  }
  const rec = cmp("recovery");
  if (rec.cur != null) add("recovery", "Recuperación del reloj", `${Math.round(rec.cur)} %`, versus(rec.base, " %"), rec.cur < 34 ? "bad" : rec.cur < 50 ? "warn" : "ok");

  const inWeek = logs.filter((l) => l.log_date >= d7 && l.log_date <= today);
  const prior = logs.filter((l) => l.log_date >= d28 && l.log_date < d7);
  const rpe = { cur: mean(inWeek.map((l) => l.rpe), 2), base: mean(prior.map((l) => l.rpe), 3) };
  const feeling = mean(inWeek.map((l) => l.feeling), 2);
  if (feeling != null) add("feeling", "Sensación en las sesiones", `${f1(feeling)} de 5`, `${inWeek.length} sesiones`, feeling < 2 ? "bad" : feeling < 3 ? "warn" : "ok");

  const response = signals.length;

  // ── carga ──
  const stats = loadStats(logs, new Date(`${today}T12:00:00`));
  if (stats.acwr != null) {
    const a = stats.acwr;
    add(
      "acwr",
      "Carga de la semana",
      `${Math.round(stats.week)}`,
      `${a.toFixed(2)} veces su semana habitual`,
      a > 1.5 ? "bad" : a > 1.3 ? "warn" : "ok",
    );
  }
  if (rpe.cur != null && rpe.base != null && rpe.cur - rpe.base >= 1.5 && (stats.acwr == null || stats.acwr <= 1.1)) {
    add("rpe", "Esfuerzo percibido", `RPE ${f1(rpe.cur)}`, `antes ${f1(rpe.base)}, sin más carga: le está costando más`, "warn");
  }

  const bad = signals.filter((s) => s.tone === "bad").length;
  const warn = signals.filter((s) => s.tone === "warn").length;
  const verdict: Verdict = !response
    ? { key: "sin_datos", label: "Faltan datos", text: "Con 3 check-ins o noches de reloj en la semana ya se puede leer cómo responde.", tone: "none" }
    : bad >= 2 || (bad && warn) || warn >= 3
      ? { key: "bajar", label: "Conviene bajar la carga", text: "Varias señales apuntan a que no está recuperando bien.", tone: "bad" }
      : bad || warn
        ? { key: "vigilar", label: "Para vigilar", text: "Hay una señal fuera de lo habitual. Habla con el deportista antes de subir la carga.", tone: "warn" }
        : stats.acwr != null && stats.acwr < 0.8
          ? { key: "margen", label: "Tiene margen para subir", text: "Se recupera bien y su carga está por debajo de lo habitual.", tone: "ok" }
          : { key: "bien", label: "Responde como se espera", text: "Se recupera bien con la carga que lleva.", tone: "ok" };
  const order = { bad: 0, warn: 1, ok: 2 };
  return { verdict, signals: signals.sort((a, b) => order[a.tone] - order[b.tone]) };
}

/** Segundos por zona de frecuencia cardíaca, sumados por semana (lunes). */
export function zonesByWeek(rows: { week: string; zones: unknown }[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const r of rows) {
    if (!Array.isArray(r.zones)) continue;
    const acc = out.get(r.week) ?? [];
    r.zones.slice(0, 7).forEach((s, i) => (acc[i] = (acc[i] ?? 0) + (Number(s) || 0)));
    out.set(r.week, acc);
  }
  for (const [k, v] of out) if (!v.some((s) => s > 0)) out.delete(k);
  return out;
}
