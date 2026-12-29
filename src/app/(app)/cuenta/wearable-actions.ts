"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { syncIntervals, syncWhoop } from "@/lib/wearables";

type Result = { error?: string; message?: string };

const refresh = () => {
  for (const p of ["/cuenta", "/salud", "/formularios", "/dashboard"]) revalidatePath(p);
};

export async function saveIntervalsCredentials(_prev: string | null, formData: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(formData.get("intervals_athlete_id") || "").trim();
  const key = String(formData.get("intervals_api_key") || "").trim();
  if (id && !/^i?\d{1,12}$/i.test(id)) return "El Athlete ID es un número, normalmente con una i delante (ej. i123456).";
  const { error } = await supabase
    .from("integrations")
    .upsert({ profile_id: user.id, intervals_athlete_id: id || null, ...(key || !id ? { intervals_api_key: key || null } : {}), last_error: null }, { onConflict: "profile_id" });
  if (error) return error.message;
  revalidatePath("/cuenta");
  return null;
}

/**
 * Trae los datos de todo lo conectado. `auto` = al abrir la app: solo si pasaron
 * 3 horas desde la última vez, y sin molestar si algo falla.
 */
export async function syncWearables(auto = false): Promise<Result> {
  const { supabase, user, profile } = await requireUser();
  const { data: c } = await supabase.from("integrations").select("*").eq("profile_id", user.id).maybeSingle();
  const intervals = c?.intervals_athlete_id && c?.intervals_api_key;
  if (!c || (!intervals && !c.whoop_access_token)) return auto ? {} : { error: "Todavía no conectaste ningún reloj." };
  const { data: me } = await supabase
    .from("athletes")
    .select("id, team_id")
    .eq("profile_id", user.id)
    .eq("team_id", profile?.team_id ?? "")
    .maybeSingle<{ id: string; team_id: string }>();
  if (!me) return auto ? {} : { error: "Tu cuenta no está vinculada a una ficha de deportista en este equipo." };

  // se "reserva" el turno en la base: dos pestañas a la vez romperían el token de WHOOP
  const cutoff = new Date(Date.now() - (auto ? 3 * 36e5 : 15e3)).toISOString();
  const { data: turn } = await supabase
    .from("integrations")
    .update({ last_synced_at: new Date().toISOString() })
    .eq("profile_id", user.id)
    .or(`last_synced_at.is.null,last_synced_at.lt.${cutoff}`)
    .select("id");
  if (!turn?.length) return auto ? {} : { message: "Ya está al día." };

  const errors: string[] = [];
  let nights = 0;
  let activities = 0;
  if (c.whoop_access_token) {
    try {
      const r = await syncWhoop(supabase, me, user.id, { access: c.whoop_access_token, refresh: c.whoop_refresh_token, expires: c.whoop_expires_at });
      nights += r.nights;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "No se pudo conectar con WHOOP.");
    }
  }
  if (intervals) {
    try {
      const r = await syncIntervals(supabase, me, { id: c.intervals_athlete_id, key: c.intervals_api_key });
      nights += r.nights;
      activities += r.activities;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "No se pudo conectar con Intervals.icu.");
    }
  }
  await supabase.from("integrations").update({ last_error: errors.join(" ") || null }).eq("profile_id", user.id);
  refresh();
  if (errors.length) return { error: errors.join(" ") };
  return { message: `Listo: ${nights} días de sueño y recuperación, ${activities} entrenamientos nuevos.` };
}

export async function disconnectWhoop() {
  const { supabase, user } = await requireUser();
  await supabase
    .from("integrations")
    .update({ whoop_access_token: null, whoop_refresh_token: null, whoop_expires_at: null, last_error: null })
    .eq("profile_id", user.id);
  revalidatePath("/cuenta");
}
