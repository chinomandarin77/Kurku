import type { Profile, requireUser } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import { hasPlan, nameKey, shiftYmd, weekStats, type WeekStats } from "@/lib/plan";
import { weekStart } from "@/lib/week";
import { todayYmd } from "@/lib/date";
import type { Days, InfoSection } from "./types";
import { ROUTINE_TEMPLATE } from "./template";

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

export type Base = { title: string; subtitle: string | null; days: Days; info: InfoSection[] };

/** Plan de cada semana pedida: el propio, o la semana tipo si no tiene. */
export async function loadWeeks(supabase: Supabase, athleteId: string, weeks: string[]) {
  const [{ data: base }, { data: rows }] = await Promise.all([
    supabase.from("routines").select("title, subtitle, days, info").eq("athlete_id", athleteId).maybeSingle<Base>(),
    supabase.from("routine_weeks").select("week_start, days").eq("athlete_id", athleteId).in("week_start", weeks),
  ]);
  const own = new Map((rows ?? []).map((r) => [r.week_start as string, r.days as Days]));
  return { base, daysFor: (ws: string): Days => own.get(ws) ?? base?.days ?? {}, isOwn: (ws: string) => own.has(ws) };
}

export type HistoryWeek = { ws: string; stats: WeekStats | null; done: number | null };

export type PlanEditorData = {
  athleteId: string;
  teamId: string;
  /** lunes de la semana que se edita; null = semana tipo */
  week: string | null;
  thisWeek: string;
  today: string;
  /** la semana ya tiene plan propio guardado */
  isOwn: boolean;
  initial: { title: string; subtitle: string; days: Days; info: InfoSection[] };
  isNew: boolean;
  history: HistoryWeek[];
  plannedWeeks: string[];
  lastKg: Record<string, number>;
  teammates: { id: string; full_name: string }[];
  /** formularios activos del equipo; null = su perfil no los ve */
  forms: PlanForm[] | null;
  canEditForms: boolean;
};

export type PlanForm = { id: string; title: string; weekdays: number[]; questions: number; assign_all: boolean; assigned: boolean };

/** Todo lo que necesita el editor del preparador físico. */
export async function loadPlanEditor(
  supabase: Supabase,
  { athleteId, teamId, week, profile }: { athleteId: string; teamId: string; week: string | null; profile: Profile | null },
): Promise<PlanEditorData> {
  const thisWeek = weekStart();
  const anchor = week ?? thisWeek;
  // el gráfico muestra 7 semanas antes y 2 después de la que se edita
  const window = Array.from({ length: 10 }, (_, i) => shiftYmd(anchor, (i - 7) * 7));

  const [{ data: base }, { data: rows }, { data: checks }, { data: logs }, { data: athletes }, formsQ, { data: asg }] = await Promise.all([
    supabase.from("routines").select("title, subtitle, days, info").eq("athlete_id", athleteId).maybeSingle<Base>(),
    supabase
      .from("routine_weeks")
      .select("week_start, days")
      .eq("athlete_id", athleteId)
      .gte("week_start", window[0])
      .lte("week_start", shiftYmd(anchor, 12 * 7)),
    supabase
      .from("routine_checks")
      .select("week_start, done_indexes")
      .eq("athlete_id", athleteId)
      .gte("week_start", window[0])
      .lte("week_start", window[9]),
    supabase
      .from("exercise_logs")
      .select("exercise_name, kg, logged_at")
      .eq("athlete_id", athleteId)
      .not("exercise_name", "is", null)
      .gt("kg", 0)
      .order("logged_at", { ascending: false })
      .limit(1000),
    supabase.from("athletes").select("id, full_name").eq("team_id", teamId).eq("active", true).neq("id", athleteId).order("full_name"),
    supabase.from("forms").select("id, title, weekdays, questions, assign_all").eq("team_id", teamId).eq("active", true).order("created_at"),
    supabase.from("form_assignments").select("form_id").eq("athlete_id", athleteId),
  ]);

  const own = new Map((rows ?? []).map((r) => [r.week_start as string, r.days as Days]));
  // último peso registrado de cada ejercicio hasta el final de esa semana
  const kgUntil = (ws: string) => {
    const end = shiftYmd(ws, 7);
    const out: Record<string, number> = {};
    for (const l of logs ?? []) {
      if ((l.logged_at as string) < end) out[nameKey(l.exercise_name as string)] ??= Number(l.kg);
    }
    return out;
  };

  const history = window.map((ws): HistoryWeek => {
    // sin plan propio solo se sabe qué tocaba en la semana actual (semana tipo)
    const days = own.get(ws) ?? (ws === thisWeek ? base?.days : undefined);
    if (!days || !hasPlan(days)) return { ws, stats: null, done: null };
    const stats = weekStats(days, kgUntil(ws));
    const done = (checks ?? []).filter((c) => c.week_start === ws).reduce((n, c) => n + (c.done_indexes?.length ?? 0), 0);
    return { ws, stats, done: stats.exercises && ws <= thisWeek ? Math.min(100, Math.round((done / stats.exercises) * 100)) : null };
  });

  const isOwn = !!week && own.has(week);
  const baseEmpty = !hasPlan(base?.days) && !base?.info?.length;
  const days = week ? (own.get(week) ?? base?.days ?? {}) : baseEmpty ? ROUTINE_TEMPLATE.days : base!.days;

  return {
    athleteId,
    teamId,
    week,
    thisWeek,
    today: todayYmd(),
    isOwn,
    initial: { title: base?.title ?? "Plan físico", subtitle: base?.subtitle ?? "", days, info: base?.info ?? [] },
    isNew: week ? !isOwn && !hasPlan(base?.days) : baseEmpty,
    history,
    plannedWeeks: [...own.keys()],
    lastKg: kgUntil(anchor),
    teammates: athletes ?? [],
    forms:
      !can(profile, "formularios") || formsQ.error
        ? null
        : (formsQ.data ?? []).map((f) => ({
            id: f.id,
            title: f.title,
            weekdays: f.weekdays,
            questions: Array.isArray(f.questions) ? f.questions.length : 0,
            assign_all: f.assign_all,
            assigned: (asg ?? []).some((a) => a.form_id === f.id),
          })),
    canEditForms: can(profile, "formularios", "edit"),
  };
}
