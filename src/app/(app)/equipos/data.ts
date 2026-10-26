import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";

// Datos compartidos por los layouts y páginas de /equipos. `cache` hace que
// cada consulta corra una sola vez por request aunque la pidan varias capas.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TeamLite = { id: string; name: string; logo_url: string | null; sport: string };

export type AthleteLite = {
  id: string;
  team_id: string;
  full_name: string;
  boat_class: string | null;
  photo_url: string | null;
  active: boolean;
};

export type AthleteFull = AthleteLite & {
  profile_id: string | null;
  birthdate: string | null;
  weight_kg: number | null;
  notes: string | null;
};

/** Usuario staff, o lo manda a su inicio. */
export const staffContext = cache(async () => {
  const ctx = await requireUser();
  const profile = ctx.profile;
  if (!profile || !isStaff(profile) || !profile.team_id) redirect("/dashboard");
  return { ...ctx, profile };
});

/**
 * Equipos que el coach puede abrir. Hoy un perfil pertenece a un solo
 * equipo (profiles.team_id); cuando exista el coach multi-equipo, esta es
 * la única consulta que hay que cambiar.
 */
export const myTeams = cache(async (): Promise<TeamLite[]> => {
  const { supabase, profile } = await staffContext();
  const { data } = await supabase
    .from("teams")
    .select("id, name, logo_url, sport")
    .eq("id", profile.team_id!)
    .order("name");
  return (data ?? []) as TeamLite[];
});

export const getTeam = cache(async (teamId: string): Promise<TeamLite> => {
  if (!UUID_RE.test(teamId)) notFound();
  const team = (await myTeams()).find((t) => t.id === teamId);
  if (!team) notFound();
  return team;
});

export const teamAthletes = cache(async (teamId: string): Promise<AthleteLite[]> => {
  const { supabase } = await staffContext();
  const { data } = await supabase
    .from("athletes")
    .select("id, team_id, full_name, boat_class, photo_url, active")
    .eq("team_id", teamId)
    .order("full_name");
  return (data ?? []) as AthleteLite[];
});

export const getAthlete = cache(async (teamId: string, athleteId: string): Promise<AthleteFull> => {
  if (!UUID_RE.test(athleteId)) notFound();
  await getTeam(teamId);
  const { supabase } = await staffContext();
  const { data } = await supabase
    .from("athletes")
    .select("id, team_id, profile_id, full_name, boat_class, photo_url, active, birthdate, weight_kg, notes")
    .eq("id", athleteId)
    .eq("team_id", teamId)
    .maybeSingle();
  if (!data) notFound();
  return data as AthleteFull;
});

export function ageFrom(birthdate: string | null) {
  if (!birthdate) return null;
  const b = new Date(`${birthdate}T12:00:00`);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
  return age;
}

export const athleteHref = (teamId: string, athleteId: string, section?: string | null) =>
  `/equipos/${teamId}/${athleteId}${section ? `/${section}` : ""}`;
