"use server";

import { revalidatePath } from "next/cache";
import { requireUser, isAdmin } from "@/lib/auth";
import { fetchMyTeams, isMissingFunction } from "@/lib/teams";
import { cleanAccess, type StaffAccess } from "@/lib/staff-access";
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

/** Pasa a trabajar en otro de sus equipos sin salir de Miembros (para invitar ahí). */
export async function chooseTeam(teamId: string): Promise<{ error?: string }> {
  const { supabase, realProfile } = await requireUser();
  if (!realProfile) return { error: "No se pudo leer tu cuenta." };
  const team = (await fetchMyTeams(supabase, realProfile)).find((t) => t.id === teamId);
  if (team?.role !== "admin") return { error: "Solo puedes añadir staff en equipos donde eres administrador." };
  if (teamId === realProfile.team_id) return {};
  const { error } = await supabase.rpc("switch_team", { p_team_id: teamId });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

const STAFF_ROLES = ["coach", "fisico", "nutricionista", "admin"];

/** Invita al staff por correo con su título y sus permisos (migraciones 0029 y 0032). */
export async function inviteStaff(input: {
  teamId: string;
  /** opcional: si va vacío, la persona lo escribe al aceptar */
  fullName: string;
  email: string;
  role: string;
  title: string;
  access: StaffAccess | null;
}): Promise<{ ok?: true; error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile)) return { error: "Solo el administrador puede invitar." };
  // la invitación sale para el equipo activo: si cambió en otra pestaña, no invitar al equipo equivocado
  if (input.teamId !== profile?.team_id) return { error: "Cambiaste de equipo en otra pestaña. Vuelve a marcar el equipo." };
  const mail = String(input.email).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return { error: "El correo no parece válido." };
  if (!STAFF_ROLES.includes(input.role)) return { error: "Rol inválido." };
  const { data: token, error } = await supabase.rpc("create_team_invite", {
    p_email: mail,
    p_role: input.role,
    p_title: String(input.title ?? "").trim().slice(0, 40),
    p_access: cleanAccess(input.access),
  });
  if (error || !token) return { error: error ? friendly(error) : "No se pudo crear la invitación." };
  revalidatePath("/equipo/miembros");
  const r = await sendMagicLink(mail, `/invitacion/${token}`, String(input.fullName ?? "").trim().slice(0, 80));
  return r.ok ? { ok: true } : { error: r.error };
}

const friendly = (e: { code?: string; message: string }) =>
  isMissingFunction(e) ? "Falta aplicar la migración 0032_staff_access.sql en la base." : e.message;

/** Cambia el título y los permisos de alguien del staff. */
export async function setMemberAccess(id: string, title: string, access: StaffAccess | null): Promise<{ ok?: true; error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile)) return { error: "Solo el administrador puede cambiar permisos." };
  const { error } = await supabase.rpc("set_member_access", {
    p_profile_id: id,
    p_title: String(title ?? "").trim().slice(0, 40),
    p_access: cleanAccess(access),
  });
  if (error) return { error: friendly(error) };
  revalidatePath("/equipo/miembros");
  return { ok: true };
}

/** Anula una invitación que todavía no se aceptó: su enlace deja de servir. */
export async function cancelInvite(fd: FormData) {
  const { supabase, profile } = await requireUser();
  if (!isAdmin(profile)) throw new Error("Solo el administrador.");
  const { error } = await supabase.rpc("cancel_team_invite", { p_id: String(fd.get("id") || "") });
  if (error) throw new Error(friendly(error));
  revalidatePath("/equipo/miembros");
}
