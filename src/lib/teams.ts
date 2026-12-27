import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./auth";

/** Un equipo al que pertenece el usuario (migración 0022_team_members). */
export type MyTeam = {
  id: string;
  name: string;
  logo_url: string | null;
  sport: string;
  role: Profile["role"];
  /** el "equipo activo": el que usan Panel, Calendario, etc. */
  is_active: boolean;
};

/** La función RPC todavía no existe en la base (migración sin aplicar). */
export const isMissingFunction = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "PGRST202" || /could not find the function/i.test(e.message ?? ""));

/**
 * Equipos del usuario. Con la migración 0022 vienen de team_members; sin
 * ella, solo el equipo activo (como funcionaba antes), así el código puede
 * publicarse antes o después de correr la migración.
 */
export async function fetchMyTeams(
  supabase: SupabaseClient,
  profile: Pick<Profile, "team_id" | "role">,
): Promise<MyTeam[]> {
  const { data, error } = await supabase.rpc("my_teams");
  if (!error) return (data ?? []) as MyTeam[];
  if (!isMissingFunction(error)) console.error("[kurku] my_teams", error);

  if (!profile.team_id) return [];
  const { data: team } = await supabase
    .from("teams")
    .select("id, name, logo_url, sport")
    .eq("id", profile.team_id)
    .maybeSingle();
  return team ? [{ ...team, role: profile.role, is_active: true } as MyTeam] : [];
}
