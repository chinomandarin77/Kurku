"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Deja `team_id` como equipo activo (si eres miembro) y lo abre en Equipos. */
export async function switchTeam(formData: FormData) {
  const teamId = String(formData.get("team_id") || "");
  if (!UUID_RE.test(teamId)) throw new Error("Equipo inválido.");
  const { supabase, user } = await requireUser();
  const { error } = await supabase.rpc("switch_team", { p_team_id: teamId });
  if (error) throw new Error(error.message);
  // todo el resto de la app (panel, calendario…) pasa a mostrar este equipo
  revalidatePath("/", "layout");
  // el rol es por equipo: si en este eres atleta, vas a tu inicio
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  redirect(me?.role === "athlete" ? "/dashboard" : `/equipos/${teamId}`);
}
