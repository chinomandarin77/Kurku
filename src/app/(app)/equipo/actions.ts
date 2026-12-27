"use server";

import { revalidatePath } from "next/cache";
import { requireUser, isAdmin } from "@/lib/auth";
import { isMissingFunction } from "@/lib/teams";
import { sendMagicLink } from "@/lib/invite-email";

export async function removeMember(formData: FormData) {
  const { supabase, profile, user } = await requireUser();
  if (!isAdmin(profile)) throw new Error("Solo el administrador.");

  const id = String(formData.get("id") || "");
  if (id === user.id) throw new Error("No puedes sacarte a ti mismo.");

  // 0022: lo saca solo de este equipo (si está en otros, sigue ahí) y deja
  // su ficha de atleta con el historial, desvinculada de la cuenta
  const rpc = await supabase.rpc("remove_member", { p_profile_id: id });
  if (!rpc.error) return revalidatePath("/equipo/miembros");
  if (!isMissingFunction(rpc.error)) throw new Error(rpc.error.message);

  // antes de la migración 0022
  await supabase.from("athletes").delete().eq("profile_id", id);

  const { error } = await supabase
    .from("profiles")
    .update({ team_id: null, role: "athlete" })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidatePath("/equipo/miembros");
}

const VALID_ROLES = ["admin", "coach", "fisico", "nutricionista", "athlete"] as const;

export async function setMemberRole(formData: FormData) {
  const { supabase, profile, user } = await requireUser();
  if (!isAdmin(profile)) throw new Error("Solo el administrador.");

  const id = String(formData.get("id") || "");
  const role = String(formData.get("role") || "");
  if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
    throw new Error("Rol inválido.");
  }
  if (id === user.id && role !== "admin") {
    throw new Error("No puedes quitarte el rol de administrador a ti mismo.");
  }

  // 0022: el rol es por equipo (team_members)
  const rpc = await supabase.rpc("set_member_role", { p_profile_id: id, p_role: role });
  if (!rpc.error) return revalidatePath("/equipo/miembros");
  if (!isMissingFunction(rpc.error)) throw new Error(rpc.error.message);

  if (role !== "admin") {
    const { count } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("team_id", profile!.team_id)
      .eq("role", "admin");
    const { data: target } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", id)
      .single();
    if (target?.role === "admin" && (count ?? 0) <= 1) {
      throw new Error("El equipo necesita al menos un administrador.");
    }
  }

  const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/equipo/miembros");
}

const STAFF_ROLES = ["coach", "fisico", "nutricionista", "admin"];

/** Invita por correo a un coach / preparador físico / nutricionista (migración 0029). */
export async function inviteStaff(email: string, role: string): Promise<{ ok?: true; error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile)) return { error: "Solo el administrador puede invitar." };
  const mail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return { error: "El correo no parece válido." };
  if (!STAFF_ROLES.includes(role)) return { error: "Rol inválido." };
  const { data: token, error } = await supabase.rpc("create_team_invite", { p_email: mail, p_role: role });
  if (error || !token) return { error: error?.message ?? "No se pudo crear la invitación." };
  const r = await sendMagicLink(mail, `/invitacion/${token}`);
  return r.ok ? { ok: true } : { error: r.error };
}
