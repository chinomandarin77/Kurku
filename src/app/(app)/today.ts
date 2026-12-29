import { formAppliesTo, localYmd, type Answers, type Form } from "@/lib/forms";
import { daysAgo, localNow, wallIso } from "@/lib/date";
import { hasDebrief } from "@/lib/events";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Formularios del coach que le tocan hoy al deportista, con su respuesta si ya la mandó. */
export async function loadTodayForms(supabase: SupabaseClient, athleteId: string) {
  const [{ data: forms }, { data: asg }, { data: resp }] = await Promise.all([
    supabase.from("forms").select("*").eq("active", true),
    supabase.from("form_assignments").select("form_id, athlete_id").eq("athlete_id", athleteId),
    supabase.from("form_responses").select("form_id, answers").eq("athlete_id", athleteId).eq("response_date", localYmd()),
  ]);
  const set = new Set((asg ?? []).map((a) => `${a.form_id}:${a.athlete_id}`));
  const done = new Map((resp ?? []).map((r) => [r.form_id as string, r.answers as Answers]));
  const weekday = localNow().getDay();
  return ((forms ?? []) as Form[])
    .filter((f) => formAppliesTo(f, athleteId, weekday, set))
    .map((form) => ({ form, answers: done.get(form.id) ?? null }));
}

/** Sesiones de hoy y de los dos días anteriores que le tocaban y todavía no registró. */
export async function loadPendingDebriefs(supabase: SupabaseClient, athleteId: string) {
  const since = daysAgo(2);
  const [{ data: events }, { data: logs }, { data: groups }] = await Promise.all([
    supabase.from("events").select("*").gte("starts_at", `${since}T00:00:00Z`).lte("starts_at", wallIso()).order("starts_at", { ascending: false }),
    supabase.from("session_logs").select("event_id").eq("athlete_id", athleteId).gte("log_date", since),
    supabase.from("athlete_group_members").select("group_id").eq("athlete_id", athleteId),
  ]);
  const logged = new Set((logs ?? []).map((l) => l.event_id as string | null));
  const mine = new Set((groups ?? []).map((g) => g.group_id as string));
  type Ev = { id: string; title: string; kind: string; athlete_id: string | null; group_id?: string | null };
  return ((events ?? []) as Ev[])
    .filter((e) => (!e.athlete_id && !e.group_id) || e.athlete_id === athleteId || (!!e.group_id && mine.has(e.group_id)))
    .filter((e) => hasDebrief(e.kind) && !logged.has(e.id))
    .slice(0, 3);
}
