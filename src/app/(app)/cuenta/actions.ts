"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function updateAccount(_prevState: string | null, formData: FormData) {
  const { supabase, user } = await requireUser();

  const full_name = String(formData.get("full_name") || "").trim();
  const avatar_url = String(formData.get("avatar_url") || "") || null;
  const bio = String(formData.get("bio") || "").trim() || null;
  if (!full_name) return "Falta tu nombre.";

  const { error } = await supabase
    .from("profiles")
    .update({ full_name, avatar_url, bio })
    .eq("id", user.id);
  if (error) return error.message;

  revalidatePath("/", "layout");
  return null;
}

/** Token personal del feed iCal (lo crea si no existe; `renew` invalida el anterior). */
export async function calendarFeedToken(renew = false): Promise<{ token?: string; error?: string }> {
  const { supabase, user, profile } = await requireUser();
  if (!profile?.team_id) return { error: "No perteneces a un equipo." };
  const missing = (m: string) => (/calendar_feeds/.test(m) ? "Falta correr la migración 0025_sessions_load_panel.sql en Supabase." : m);
  if (renew) {
    const { error } = await supabase.from("calendar_feeds").delete().eq("profile_id", user.id).eq("team_id", profile.team_id);
    if (error) return { error: missing(error.message) };
  }
  const existing = await supabase.from("calendar_feeds").select("token").eq("profile_id", user.id).eq("team_id", profile.team_id).maybeSingle();
  if (existing.error) return { error: missing(existing.error.message) };
  if (existing.data?.token) return { token: existing.data.token as string };
  const { data, error } = await supabase
    .from("calendar_feeds")
    .insert({ profile_id: user.id, team_id: profile.team_id })
    .select("token")
    .single();
  if (error) return { error: missing(error.message) };
  return { token: data.token as string };
}

/** El deportista autoriza (o retira) el uso de IA con sus datos. */
export async function setAiConsent(granted: boolean): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  const { data: me } = await supabase.from("athletes").select("id").eq("profile_id", user.id).maybeSingle();
  if (!me?.id) return { error: "No encontramos tu ficha de deportista." };
  const { error } = await supabase
    .from("athlete_ai_consent")
    .upsert({ athlete_id: me.id, granted, updated_at: new Date().toISOString() }, { onConflict: "athlete_id" });
  if (error) return { error: error.message };
  revalidatePath("/cuenta");
  return {};
}
