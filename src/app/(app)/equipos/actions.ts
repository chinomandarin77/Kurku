"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { denied, requireUser } from "@/lib/auth";
import { sendAthleteInvite } from "@/lib/invite-email";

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

/**
 * Link personal de acceso de un deportista (migración 0023). `renew` crea uno
 * nuevo y el anterior deja de funcionar.
 */
export async function athleteInviteLink(athleteId: string, renew = false): Promise<{ token?: string; error?: string }> {
  if (!UUID_RE.test(athleteId)) return { error: "Deportista inválido." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("athlete_invite_token", { p_athlete_id: athleteId, p_renew: renew });
  if (error) {
    return {
      error: /could not find the function|PGRST202/i.test(error.message + (error.code ?? ""))
        ? "Falta correr la migración 0023_forms_groups_invites.sql en Supabase."
        : error.message,
    };
  }
  return { token: data as string };
}

/** Guarda el correo del deportista y le manda el correo para que entre a su cuenta (migración 0026). */
export async function emailAthleteInvite(athleteId: string, email: string): Promise<{ ok?: true; error?: string }> {
  if (!UUID_RE.test(athleteId)) return { error: "Deportista inválido." };
  const { supabase } = await requireUser();
  const r = await sendAthleteInvite(supabase, athleteId, email);
  return r.ok ? { ok: true } : { error: r.error };
}

// ─── Grupos (migración 0023) ────────────────────────────────────────────────

async function staffTeam() {
  const ctx = await requireUser();
  const no = denied(ctx.profile, "deportistas");
  if (no || !ctx.profile?.team_id) throw new Error(no ?? "Sin equipo.");
  return { ...ctx, teamId: ctx.profile.team_id };
}

const groupsError = (m: string) =>
  /athlete_group|schema cache|does not exist/i.test(m) ? "Falta correr la migración 0023_forms_groups_invites.sql en Supabase." : m;

export async function createGroup(_prev: string | null, fd: FormData): Promise<string | null> {
  const { supabase, teamId } = await staffTeam();
  const name = String(fd.get("name") || "").trim().slice(0, 60);
  if (!name) return "Ponle un nombre al grupo.";
  const { error } = await supabase.from("athlete_groups").insert({ team_id: teamId, name });
  if (error) return groupsError(error.message);
  revalidatePath("/equipos", "layout");
  return null;
}

export async function saveGroup(fd: FormData) {
  const { supabase, teamId } = await staffTeam();
  const id = String(fd.get("id") || "");
  if (!UUID_RE.test(id)) return;
  const name = String(fd.get("name") || "").trim().slice(0, 60);
  if (name) {
    const { error } = await supabase.from("athlete_groups").update({ name }).eq("id", id).eq("team_id", teamId);
    if (error) throw new Error(groupsError(error.message));
  }
  const ids = fd.getAll("athlete_ids").map(String).filter((x) => UUID_RE.test(x));
  await supabase.from("athlete_group_members").delete().eq("group_id", id);
  if (ids.length) {
    const { error } = await supabase.from("athlete_group_members").insert(ids.map((athlete_id) => ({ group_id: id, athlete_id })));
    if (error) throw new Error(groupsError(error.message));
  }
  revalidatePath("/equipos", "layout");
  revalidatePath("/calendario");
}

export async function deleteGroup(fd: FormData) {
  const { supabase, teamId } = await staffTeam();
  const id = String(fd.get("id") || "");
  if (!UUID_RE.test(id)) return;
  const { error } = await supabase.from("athlete_groups").delete().eq("id", id).eq("team_id", teamId);
  if (error) throw new Error(groupsError(error.message));
  revalidatePath("/equipos", "layout");
  revalidatePath("/calendario");
}
