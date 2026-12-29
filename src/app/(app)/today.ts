import { formAppliesTo, localYmd, type Answers, type Form } from "@/lib/forms";
import { localNow, todayYmd } from "@/lib/date";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/auth";

export async function getTodayCheckinStatus(
  supabase: SupabaseClient,
  profile: Profile
): Promise<{ athleteId: string | null; done: boolean }> {
  if (profile.role !== "athlete") return { athleteId: null, done: true };
  const { data: myAthlete } = await supabase
    .from("athletes")
    .select("id")
    .eq("profile_id", profile.id)
    .maybeSingle();
  if (!myAthlete) return { athleteId: null, done: true };

  const today = todayYmd();
  const { data: checkin } = await supabase
    .from("health_checkins")
    .select("id")
    .eq("athlete_id", myAthlete.id)
    .eq("checkin_date", today)
    .maybeSingle();

  return { athleteId: myAthlete.id, done: !!checkin };
}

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

/** Cuántos le faltan por responder hoy. */
export const countPendingForms = async (supabase: SupabaseClient, athleteId: string) =>
  (await loadTodayForms(supabase, athleteId)).filter((f) => !f.answers).length;
