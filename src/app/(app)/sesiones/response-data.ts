import type { SupabaseClient } from "@supabase/supabase-js";
import { daysAgo, todayYmd } from "@/lib/date";
import { sessionLoad } from "@/lib/load";
import { fmtDay, hasPlan, mondayOf, shiftYmd, weekStats } from "@/lib/plan";
import { assess, mean, mergeDays, zonesByWeek, type Checkin, type Recovery, type ResponseLog } from "@/lib/response";
import { answerText, type Answers, type Question } from "@/lib/forms";
import { hasDebrief } from "@/lib/events";
import type { Days } from "../rutina-lib/types";

const WEEKS = 8;

/** Cruza lo planificado, lo que hizo y cómo respondió, semana a semana. `isFor` = ¿el evento es suyo? */
export async function loadResponse(
  supabase: SupabaseClient,
  athleteId: string,
  teamId: string,
  isFor: (e: { athlete_id: string | null; group_id?: string | null }) => boolean,
) {
  const today = todayYmd();
  const thisWeek = mondayOf(today);
  const weeks = Array.from({ length: WEEKS }, (_, i) => shiftYmd(thisWeek, (i - WEEKS + 1) * 7));
  const from = weeks[0];
  const [logsQ, checkinsQ, recoveryQ, eventsQ, plansQ, baseQ, checksQ, trainQ, formsQ, answersQ] = await Promise.all([
    supabase.from("session_logs").select("athlete_id, log_date, duration_min, rpe, feeling").eq("athlete_id", athleteId).gte("log_date", from),
    supabase
      .from("health_checkins")
      .select("checkin_date, sleep_hours, sleep_quality, mood, soreness_overall")
      .eq("athlete_id", athleteId)
      .gte("checkin_date", from),
    supabase.from("recovery_daily").select("day, source, sleep_hours, sleep_score, hrv, resting_hr, recovery").eq("athlete_id", athleteId).gte("day", from),
    supabase
      .from("events")
      .select("starts_at, kind, athlete_id, group_id, planned_minutes")
      .eq("team_id", teamId)
      .gte("starts_at", `${from}T00:00:00Z`)
      .lt("starts_at", `${shiftYmd(thisWeek, 7)}T00:00:00Z`),
    supabase.from("routine_weeks").select("week_start, days").eq("athlete_id", athleteId).in("week_start", weeks),
    supabase.from("routines").select("days").eq("athlete_id", athleteId).maybeSingle(),
    supabase.from("routine_checks").select("week_start, done_indexes").eq("athlete_id", athleteId).in("week_start", weeks),
    supabase
      .from("training_sessions")
      .select("session_date, metrics")
      .eq("athlete_id", athleteId)
      .eq("source", "intervals.icu")
      .gte("session_date", from),
    supabase.from("forms").select("id, title, questions").eq("team_id", teamId),
    supabase
      .from("form_responses")
      .select("form_id, response_date, answers")
      .eq("athlete_id", athleteId)
      .gte("response_date", daysAgo(27))
      .order("response_date"),
  ]);

  const logs = (logsQ.data ?? []) as ResponseLog[];
  const days = mergeDays((checkinsQ.data ?? []) as Checkin[], (recoveryQ.data ?? []) as Recovery[]);
  const own = new Map((plansQ.data ?? []).map((r) => [r.week_start as string, r.days as Days]));
  const events = (eventsQ.data ?? []).filter((e) => hasDebrief(e.kind) && isFor(e));
  const inWeek = (ws: string) => (d: string) => d >= ws && d < shiftYmd(ws, 7);

  const rows = weeks.map((ws) => {
    const w = inWeek(ws);
    const wLogs = logs.filter((l) => w(l.log_date));
    const wDays = days.filter((d) => w(d.day));
    // sin plan propio solo se sabe qué tocaba en la semana actual (semana tipo)
    const plan = own.get(ws) ?? (ws === thisWeek ? (baseQ.data?.days as Days | undefined) : undefined);
    const stats = plan && hasPlan(plan) ? weekStats(plan) : null;
    const done = (checksQ.data ?? []).filter((c) => c.week_start === ws).reduce((t, c) => t + (c.done_indexes?.length ?? 0), 0);
    const avg = (k: "sleep" | "soreness" | "mood" | "hrv" | "rhr" | "recovery") => mean(wDays.map((d) => d[k]));
    return {
      ws,
      label: fmtDay(ws),
      load: wLogs.reduce((t, l) => t + sessionLoad(l), 0) || null,
      minutes: wLogs.reduce((t, l) => t + (l.duration_min ?? 0), 0) || null,
      plannedMin: events.filter((e) => w(e.starts_at.slice(0, 10))).reduce((t, e) => t + (e.planned_minutes ?? 0), 0) || null,
      sets: stats?.sets || null,
      done: stats?.exercises ? Math.min(100, Math.round((done / stats.exercises) * 100)) : null,
      sleep: avg("sleep"),
      soreness: avg("soreness"),
      mood: avg("mood"),
      hrv: avg("hrv"),
      rhr: avg("rhr"),
      recovery: avg("recovery"),
    };
  });

  const questions = new Map((formsQ.data ?? []).map((f) => [f.id as string, f as { title: string; questions: Question[] }]));
  const forms = (answersQ.data ?? []).flatMap((r) => {
    const f = questions.get(r.form_id as string);
    if (!f) return [];
    return [
      {
        fecha: r.response_date as string,
        formulario: f.title,
        respuestas: Object.fromEntries(f.questions.map((q) => [q.label, answerText(q, (r.answers as Answers)[q.id])]).filter(([, v]) => v !== "—")),
      },
    ];
  });

  return {
    rows,
    ...assess({ logs, days, today }),
    zones: zonesByWeek((trainQ.data ?? []).map((t) => ({ week: mondayOf(t.session_date as string), zones: (t.metrics as { hr_zones?: unknown } | null)?.hr_zones }))),
    forms,
  };
}

export type ResponseData = Awaited<ReturnType<typeof loadResponse>>;
