"use server";

import { revalidatePath } from "next/cache";
import { requireUser, isStaff } from "@/lib/auth";
import { isWidget } from "./widgets";

/** Guarda qué tarjetas ve este coach en su Panel, y en qué orden. */
export async function savePanel(widgets: string[]): Promise<{ error?: string }> {
  const { supabase, user, profile } = await requireUser();
  if (!isStaff(profile) || !profile?.team_id) return { error: "Solo el staff." };
  const clean = [...new Set(widgets.filter(isWidget))];
  const { error } = await supabase
    .from("panel_prefs")
    .upsert({ profile_id: user.id, team_id: profile.team_id, widgets: clean, updated_at: new Date().toISOString() }, { onConflict: "profile_id,team_id" });
  if (error) {
    return { error: /panel_prefs/.test(error.message) ? "Falta correr la migración 0025_sessions_load_panel.sql en Supabase." : error.message };
  }
  revalidatePath("/dashboard");
  return {};
}
