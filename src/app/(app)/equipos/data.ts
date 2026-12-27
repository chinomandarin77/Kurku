import { localNow } from "@/lib/date";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";
import { fetchMyTeams, type MyTeam } from "@/lib/teams";

// Datos compartidos por los layouts y páginas de /equipos. `cache` hace que
// cada consulta corra una sola vez por request aunque la pidan varias capas.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TeamLite = MyTeam;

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
 * Equipos del coach (team_members). Solo el "activo" tiene datos visibles
 * (el RLS filtra por profiles.team_id); para ver otro hay que cambiarse
 * con switch_team (ver ./actions.ts).
 */
export const myTeams = cache(async (): Promise<TeamLite[]> => {
  const { supabase, realProfile, profile } = await staffContext();
  // con la vista previa de rol, el rol real es el que manda en la base
  return fetchMyTeams(supabase, { team_id: profile.team_id, role: realProfile?.role ?? profile.role });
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
  const now = localNow();
  let age = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) age--;
  return age;
}

export const athleteHref = (teamId: string, athleteId: string, section?: string | null) =>
  `/equipos/${teamId}/${athleteId}${section ? `/${section}` : ""}`;

export type GroupLite = { id: string; name: string; athlete_ids: string[] };

/** Grupos del equipo con sus deportistas (vacío si falta la migración 0023). */
export const teamGroups = cache(async (teamId: string): Promise<GroupLite[]> => {
  const { supabase } = await staffContext();
  const [{ data: groups, error }, { data: members }] = await Promise.all([
    supabase.from("athlete_groups").select("id, name").eq("team_id", teamId).order("name"),
    supabase.from("athlete_group_members").select("group_id, athlete_id"),
  ]);
  if (error) return [];
  return (groups ?? []).map((g) => ({
    id: g.id as string,
    name: g.name as string,
    athlete_ids: (members ?? []).filter((m) => m.group_id === g.id).map((m) => m.athlete_id as string),
  }));
});

type EventTarget = { athlete_id: string | null; group_id?: string | null };

/** ¿Este evento es para el deportista? (todo el equipo, suyo o de uno de sus grupos) */
export function eventIsFor(athleteId: string, groups: GroupLite[], opts: { includeTeam?: boolean } = {}) {
  const mine = new Set(groups.filter((g) => g.athlete_ids.includes(athleteId)).map((g) => g.id));
  const includeTeam = opts.includeTeam ?? true;
  return (e: EventTarget) =>
    e.athlete_id === athleteId ||
    (!!e.group_id && mine.has(e.group_id)) ||
    (includeTeam && e.athlete_id == null && !e.group_id);
}
