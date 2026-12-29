"use server";

import { todayYmd } from "@/lib/date";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function saveCheckin(data: {
  athlete_id: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  soreness_overall: number | null;
  notes: string | null;
  muscle_pain: Record<string, number>;
  /** de su reloj, si lo quiere anotar a mano */
  hrv: number | null;
  resting_hr: number | null;
}): Promise<{ error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!profile?.team_id) return { error: "No perteneces a un equipo." };

  const today = todayYmd();
  const { error } = await supabase.from("health_checkins").upsert(
    {
      team_id: profile.team_id,
      athlete_id: data.athlete_id,
      checkin_date: today,
      sleep_hours: data.sleep_hours,
      sleep_quality: data.sleep_quality,
      mood: data.mood,
      soreness_overall: data.soreness_overall,
      notes: data.notes,
      muscle_pain: data.muscle_pain,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "athlete_id,checkin_date" },
  );
  if (error) return { error: error.message };

  const hrv = data.hrv && data.hrv > 0 && data.hrv <= 400 ? data.hrv : null;
  const resting_hr = data.resting_hr && data.resting_hr >= 20 && data.resting_hr <= 200 ? Math.round(data.resting_hr) : null;
  const key = { athlete_id: data.athlete_id, day: today, source: "manual" };
  const { error: recError } =
    hrv || resting_hr
      ? await supabase
          .from("recovery_daily")
          .upsert({ ...key, team_id: profile.team_id, hrv, resting_hr, updated_at: new Date().toISOString() }, { onConflict: "athlete_id,day,source" })
      : await supabase.from("recovery_daily").delete().match(key);
  if (recError) return { error: `El check-in se guardó, pero la VFC y el pulso no: ${recError.message}` };
  revalidatePath("/salud");
  revalidatePath("/formularios");
  revalidatePath("/dashboard");
  return {};
}
