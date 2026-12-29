// Lógica del plan físico semanal (sin base de datos ni React; probada en tests/).
import type { Days, DayPlan, Exercise, ExerciseFile } from "../app/(app)/rutina-lib/types";

// ─── Semanas (siempre el lunes, YYYY-MM-DD) ──────────────────────────────

export function shiftYmd(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(ymd: string) {
  return shiftYmd(ymd, -((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/** Lunes de la semana pedida, o null si no es una fecha válida. */
export function parseWeek(raw: unknown): string | null {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw ? null : mondayOf(raw);
}

export const weeksBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / (7 * 864e5));

/** Fecha de un día (0 = domingo) dentro de la semana que empieza el lunes `ws`. */
export const dateInWeek = (ws: string, weekday: number) => shiftYmd(ws, (weekday + 6) % 7);

export const fmtDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });

export const weekLabel = (ws: string) => `${fmtDay(ws)} – ${fmtDay(shiftYmd(ws, 6))}`;

// ─── Sesiones de un día ──────────────────────────────────────────────────

export const MAX_SESSIONS = 6;

/** Todas las sesiones de un día, en orden. */
export function daySessions(d?: DayPlan | null): DayPlan[] {
  if (!d) return [];
  const { more, ...first } = d;
  return [first, ...(Array.isArray(more) ? more : [])];
}

/** Lo contrario de daySessions. Un descanso solo cuenta si no hay otra sesión. */
export function toDay(sessions: DayPlan[]): DayPlan {
  const active = sessions.filter((s) => s.kind !== "rest");
  const [first, ...more] = active.length ? active : [sessions[0] ?? { kind: "rest", title: "Descanso" }];
  return more.length ? { ...first, more } : first;
}

const mapSessions = (days: Days, fn: (s: DayPlan) => DayPlan): Days =>
  Object.fromEntries(Object.entries(days).map(([k, d]) => [k, d && toDay(daySessions(d).map(fn))]));

export const sessionLabel = (s: DayPlan) =>
  s.title || (s.kind === "gym" ? "Gym" : s.kind === "rest" ? "Descanso" : s.activity || "Actividad");

/** "Gym + Bici" */
export const dayLabel = (d: DayPlan) => daySessions(d).map(sessionLabel).join(" + ");

/**
 * Número con el que se guarda cada ejercicio marcado (routine_checks, exercise_logs).
 * La primera sesión usa 0, 1, 2… como siempre; la segunda, 100, 101…
 */
export const checkIndex = (session: number, exercise: number) => session * 100 + exercise;

/** Índices de todos los ejercicios de un día. */
export const dayCheckIndexes = (d?: DayPlan | null): number[] =>
  daySessions(d).flatMap((s, n) => (s.kind === "gym" ? (s.exercises ?? []).map((_, i) => checkIndex(n, i)) : []));

// ─── Ejercicios ──────────────────────────────────────────────────────────

/** Para comparar ejercicios por nombre entre semanas. */
export const nameKey = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const SETS_X_REPS = /(\d{1,2})\s*[x×*]\s*(\d+(?:\s*[-–a]\s*\d+)?(?:\s*(?:seg|min|s|m)\b)?|m[aá]x\w*|fallo)/i;
const PER_SIDE = /\(?\b(?:por|x|c\/|cada)\s*(?:cada\s*)?(?:lado|pierna|brazo)s?\b\)?|\bc\/[lp]\b/i;

/** Rutinas viejas solo tienen "4 × 8" como texto: lo separa en series y repeticiones. */
export function normalizeExercise(e: Exercise): Exercise {
  if (e.sets != null || e.reps) return e;
  const raw = (e.sets_reps ?? "").trim();
  if (!raw) return e;
  const m = raw.match(SETS_X_REPS);
  if (!m) return { ...e, reps: raw };
  const side = PER_SIDE.test(raw);
  // si hay más texto ("4 × 8 @70%") se conserva dentro de reps para no perderlo
  const rest = raw.replace(m[0], "").replace(PER_SIDE, "").trim();
  return { ...e, sets: Number(m[1]), reps: rest ? `${m[2].trim()} ${rest}` : m[2].trim(), per_side: e.per_side ?? side };
}

export const normalizeDays = (days: Days): Days =>
  mapSessions(days, (s) => (s.exercises ? { ...s, exercises: s.exercises.map(normalizeExercise) } : s));

export function fmtSetsReps(e: Exercise) {
  if (e.sets == null && !e.reps) return e.sets_reps ?? "";
  const main = e.sets != null ? (e.reps ? `${e.sets} × ${e.reps}` : `${e.sets} series`) : e.reps!;
  return e.per_side ? `${main} por lado` : main;
}

export function fmtRest(sec: number) {
  if (sec < 60) return `${sec} s`;
  return sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} s` : `${sec / 60} min`;
}

/** Repeticiones como número: "8" → 8, "8-10" → 9. Tiempo o "máx" → null. */
export function repsNumber(reps?: string): number | null {
  const m = (reps ?? "").trim().match(/^(\d+)(?:\s*[-–a]\s*(\d+))?(?!\s*(?:s|seg|m|min)\b)(?=\s|$)/i);
  if (!m) return null;
  return m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]);
}

// ─── Carga planificada ───────────────────────────────────────────────────

export type WeekStats = {
  gymDays: number;
  exercises: number;
  sets: number;
  reps: number;
  /** kg totales movidos: series × repeticiones × peso */
  tonnage: number;
  /** peso medio por repetición con carga (intensidad) */
  avgKg: number | null;
  /** ejercicios con peso que no entran al cálculo porque les falta un dato */
  incomplete: number;
};

/** `lastKg`: último peso que registró el deportista, para ejercicios sin peso planificado. */
export function weekStats(days: Days, lastKg: Record<string, number> = {}): WeekStats {
  const s: WeekStats = { gymDays: 0, exercises: 0, sets: 0, reps: 0, tonnage: 0, avgKg: null, incomplete: 0 };
  let loadedReps = 0;
  for (const d of Object.values(days)) {
    const list = daySessions(d)
      .filter((x) => x.kind === "gym")
      .flatMap((x) => x.exercises ?? [])
      .filter((e) => e.name.trim())
      .map(normalizeExercise);
    if (list.length) s.gymDays += 1;
    for (const e of list) {
      s.exercises += 1;
      const sets = e.sets ?? (e.reps ? 1 : 0);
      const n = repsNumber(e.reps);
      const reps = n == null ? 0 : sets * n * (e.per_side ? 2 : 1);
      s.sets += sets;
      s.reps += reps;
      if (e.weighted === false) continue;
      const kg = e.kg ?? lastKg[nameKey(e.name)] ?? null;
      if (kg == null || !reps) {
        s.incomplete += 1;
        continue;
      }
      s.tonnage += reps * kg;
      loadedReps += reps;
    }
  }
  s.avgKg = loadedReps ? s.tonnage / loadedReps : null;
  return s;
}

/** Cambio en % contra el promedio de las semanas anteriores con datos (máx. 4). */
export function changeVsPrevious(value: number | null, previous: (number | null)[]): number | null {
  const prev = previous.filter((v): v is number => v != null && v > 0).slice(-4);
  if (!value || !prev.length) return null;
  const mean = prev.reduce((a, b) => a + b, 0) / prev.length;
  return Math.round((value / mean - 1) * 100);
}

/** Sube el peso planificado un % por semana (redondeado a 0.5 kg). */
export function bumpKg(days: Days, pct: number, weeks: number): Days {
  if (!pct || !weeks) return days;
  const f = (1 + pct / 100) ** weeks;
  return mapSessions(days, (s) =>
    s.exercises ? { ...s, exercises: s.exercises.map((e) => (e.kg ? { ...e, kg: Math.round(e.kg * f * 2) / 2 } : e)) } : s,
  );
}

// ─── Pegar una lista (Excel, WhatsApp, notas) ────────────────────────────

const num = (s: string) => {
  const n = Number(s.trim().replace(",", ".").replace(/\s*(kg|kilos?)$/i, ""));
  return s.trim() && Number.isFinite(n) ? n : null;
};

export function parseRest(s: string): number | null {
  const m = s.trim().match(/^(\d+(?:[.,]\d+)?)\s*(min(?:utos?)?|m|'|s(?:eg(?:undos?)?)?|"|)$/i);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Math.round(/^(m|')/i.test(m[2]) ? n * 60 : n);
}

const HEADER = /^(ejercicio|nombre|exercise)s?$/i;

/**
 * Una línea por ejercicio. Entiende columnas de Excel
 * (nombre, series, reps, kg, descanso, nota) y texto como
 * "Sentadilla 4x8 80 kg descanso 90 s por lado".
 */
export function parseExerciseList(text: string): Exercise[] {
  const out: Exercise[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    let e: Exercise;
    const cells = raw.split("\t").map((c) => c.trim());
    if (cells.length > 1) {
      if (HEADER.test(cells[0])) continue;
      const joined = cells[1].match(SETS_X_REPS);
      // "4x8" en una sola columna: se separa en dos para leer el resto igual
      const [name, sets, reps = "", kg = "", rest = "", ...notes] = joined
        ? [cells[0], joined[1], joined[2], ...cells.slice(2)]
        : cells;
      const side = PER_SIDE.test(joined ? cells[1] : reps);
      const video = notes.find((n) => safeUrl(n));
      e = {
        name,
        sets_reps: "",
        sets: num(sets),
        reps: reps.replace(PER_SIDE, "").trim(),
        per_side: side,
        kg: num(kg),
        rest_sec: parseRest(rest),
        note: notes.filter((n) => n && n !== video).join(" · "),
        video_url: video,
      };
    } else {
      let line = raw.replace(/^\s*(?:[-•*]|\d{1,2}[.)])\s+/, "");
      const take = (re: RegExp) => {
        const m = line.match(re);
        if (m) line = line.replace(m[0], " ");
        return m;
      };
      const url = take(/https?:\/\/\S+/i)?.[0];
      const rest = take(/\b(?:descanso|desc\.?|pausa|rest)\s*:?\s*(\d+(?:[.,]\d+)?\s*(?:min(?:utos?)?|seg(?:undos?)?|s|m|'|")?)(?![\w])/i);
      const side = take(PER_SIDE);
      const sr = take(SETS_X_REPS);
      const kg = take(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?)\b/i);
      const note = take(/\(([^)]+)\)/);
      e = {
        name: line.replace(/\s+/g, " ").replace(/^[\s,;:–-]+|[\s,;:@–-]+$/g, ""),
        sets_reps: "",
        sets: sr ? Number(sr[1]) : null,
        reps: sr?.[2] ?? "",
        per_side: !!side,
        kg: kg ? num(kg[1]) : null,
        rest_sec: rest ? parseRest(rest[1]) : null,
        note: note?.[1] ?? "",
        video_url: safeUrl(url),
      };
    }
    // plancha 3 × 30 s: por tiempo y sin kg, no lleva peso
    if (e.kg == null && /^\d+\s*(s|seg|min)\b/i.test(e.reps ?? "")) e.weighted = false;
    if (e.name) out.push(e);
  }
  return out.slice(0, 60);
}

// ─── Video ───────────────────────────────────────────────────────────────

export function safeUrl(raw?: string | null): string | undefined {
  if (!raw?.trim()) return undefined;
  const s = raw.trim();
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href.slice(0, 1000) : undefined;
  } catch {
    return undefined;
  }
}

/** URL para ver un video de YouTube dentro de Kurku; null si es de otro sitio. */
export function youtubeEmbed(url: string): string | null {
  const m = url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

// ─── Limpieza antes de guardar ───────────────────────────────────────────

const clamp = (v: unknown, max: number) => {
  const n = typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Deja solo campos conocidos y filas con contenido. `teamId` descarta archivos de otro equipo. */
export function cleanDays(days: Days, teamId: string): Days {
  const out: Days = {};
  for (const k of ["0", "1", "2", "3", "4", "5", "6"]) {
    const d = days?.[k];
    if (d) out[k] = toDay(daySessions(d).slice(0, MAX_SESSIONS).map((s) => cleanSession(s, teamId)));
  }
  return out;
}

function cleanSession(d: DayPlan, teamId: string): DayPlan {
  const kind: DayPlan["kind"] = d.kind === "gym" || d.kind === "other" ? d.kind : "rest";
  const activity = kind === "other" ? str(d.activity, 40) : "";
  const day: DayPlan = { kind, title: str(d.title, 120) || sessionLabel({ kind, title: "", activity }) };
  if (activity) day.activity = activity;
  if (kind !== "gym") {
    day.notes = str(d.notes, 2000);
  } else {
    day.focus = str(d.focus, 500);
    day.exercises = (Array.isArray(d.exercises) ? d.exercises : [])
      .slice(0, 60)
      .map((raw) => {
        const n = normalizeExercise(raw);
        const e: Exercise = {
          name: str(n.name, 200),
          sets_reps: "",
          sets: clamp(n.sets, 99),
          reps: str(n.reps, 60),
          per_side: !!n.per_side,
          kg: n.weighted === false ? null : clamp(n.kg, 2000),
          rest_sec: clamp(n.rest_sec, 3600),
          note: str(n.note, 1000),
          weighted: n.weighted !== false,
          video_url: safeUrl(n.video_url),
          files: (Array.isArray(n.files) ? n.files : [])
            .filter((f) => typeof f?.path === "string" && f.path.startsWith(`${teamId}/`))
            .slice(0, 6)
            .map((f): ExerciseFile => ({ path: f.path, name: str(f.name, 200), type: str(f.type, 100) })),
        };
        e.sets_reps = fmtSetsReps(e);
        return e;
      })
      .filter((e) => e.name || e.sets_reps || e.note || e.video_url || e.files!.length);
  }
  return day;
}

export const hasPlan = (days?: Days | null) =>
  Object.values(days ?? {}).some((d) => daySessions(d).some((s) => (s.kind === "gym" ? (s.exercises?.length ?? 0) > 0 : s.kind === "other")));
