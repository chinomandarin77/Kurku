"use server";

import { revalidatePath } from "next/cache";
import { requireUser, isStaff } from "@/lib/auth";
import { todayLima } from "@/lib/dates";

function int(v: FormDataEntryValue | null) {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) ? n : null;
}

export async function addSession(formData: FormData) {
  const { supabase, profile } = await requireUser();
  if (!isStaff(profile)) throw new Error("Solo staff.");

  const minutes = int(formData.get("minutes"));
  const row = {
    team_id: profile!.team_id,
    athlete_id: String(formData.get("athlete_id") || ""),
    session_date: String(formData.get("session_date") || ""),
    source: "manual",
    duration_s: minutes != null ? minutes * 60 : null,
    distance_m: int(formData.get("distance_m")),
    rpe: int(formData.get("rpe")),
    tacks: int(formData.get("tacks")),
    gybes: int(formData.get("gybes")),
  };
  if (!row.athlete_id || !row.session_date)
    throw new Error("Falta atleta o fecha.");

  const { error } = await supabase.from("training_sessions").insert(row);
  if (error) throw new Error(error.message);
  revalidatePath("/entrenamientos");
  revalidatePath("/dashboard");
}

/** El atleta registra su propio entreno: minutos + esfuerzo percibido (RPE 1-10). */
export async function logMySession(input: { minutes: number; rpe: number }) {
  const { supabase, user, profile } = await requireUser();
  if (!profile?.team_id) throw new Error("Sin equipo.");

  const minutes = Math.round(Number(input.minutes));
  const rpe = Math.round(Number(input.rpe));
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600)
    throw new Error("Los minutos deben estar entre 1 y 600.");
  if (!Number.isFinite(rpe) || rpe < 1 || rpe > 10)
    throw new Error("El esfuerzo va de 1 a 10.");

  const { data: me } = await supabase
    .from("athletes")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();
  if (!me) throw new Error("Tu cuenta no está vinculada a un atleta.");

  const { error } = await supabase.from("training_sessions").insert({
    team_id: profile.team_id,
    athlete_id: me.id,
    session_date: todayLima(),
    source: "atleta",
    duration_s: minutes * 60,
    rpe,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard");
  revalidatePath("/entrenamientos");
}
