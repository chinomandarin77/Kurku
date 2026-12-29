import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { can, cleanAccess, type Area, type StaffAccess } from "./staff-access";

export const PREVIEW_ROLES = ["coach", "fisico", "nutricionista", "athlete"] as const;
const PREVIEW_COOKIE = "kurku_preview_role";

export type Profile = {
  id: string;
  team_id: string | null;
  role: "admin" | "coach" | "fisico" | "nutricionista" | "athlete";
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  /** título en el staff ("Fisio", "Coach de agua"…) */
  title?: string | null;
  /** permisos por área; null = completo (ver staff-access.ts) */
  access?: StaffAccess | null;
};

/** Usuario + profile, o redirige a /login. */
export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, team_id, role, full_name, avatar_url, bio")
    .eq("id", user.id)
    .single<Profile>();

  if (profileError) {
    console.error("[kurku] requireUser profile fetch failed", profileError);
  }

  // permisos que eligió el administrador (migración 0032; sin ella, completo)
  if (profile?.team_id && profile.role !== "athlete") {
    const { data: m } = await supabase
      .from("team_members")
      .select("title, access")
      .eq("team_id", profile.team_id)
      .eq("profile_id", user.id)
      .maybeSingle();
    profile.title = (m?.title as string | null) ?? null;
    profile.access = profile.role === "admin" ? null : cleanAccess(m?.access);
  }

  // vista previa: solo el admin real puede "verse" como otro rol, y solo
  // para pintar la UI (el acceso real a los datos lo sigue decidiendo RLS
  // con el rol de verdad, esto nunca toca la base).
  let previewRole: Profile["role"] | null = null;
  if (profile?.role === "admin") {
    const cookieStore = await cookies();
    const raw = cookieStore.get(PREVIEW_COOKIE)?.value;
    if (raw && (PREVIEW_ROLES as readonly string[]).includes(raw)) {
      previewRole = raw as Profile["role"];
    }
  }

  return {
    supabase,
    user,
    profile: previewRole && profile ? { ...profile, role: previewRole } : profile,
    realProfile: profile,
    previewRole,
  };
}

export const isStaff = (p?: Profile | null) =>
  p?.role === "admin" ||
  p?.role === "coach" ||
  p?.role === "fisico" ||
  p?.role === "nutricionista";

export const isAdmin = (p?: Profile | null) => p?.role === "admin";

/** El deportista solo tiene plan físico, formularios, calendario, mensajes y su cuenta: el resto lo devuelve a su plan. */
export function staffOnly(profile: Profile | null | undefined) {
  if (!isStaff(profile)) redirect("/rutina");
}

/** Para páginas del staff: si no puede ver el área, vuelve al panel. */
export function requireArea(profile: Profile | null | undefined, area: Area, level: "view" | "edit" = "view") {
  if (isStaff(profile) && !can(profile, area, level)) redirect("/dashboard");
}

/** Mensaje si el staff no puede editar el área; null si puede. */
export function denied(profile: Profile | null | undefined, area: Area): string | null {
  if (!isStaff(profile) || !profile?.team_id) return "Solo el staff puede hacer esto.";
  return can(profile, area, "edit") ? null : "Tu perfil no tiene permiso para editar esto. Pídeselo al administrador del equipo.";
}
