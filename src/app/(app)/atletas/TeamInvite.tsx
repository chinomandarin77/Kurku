import type { SupabaseClient } from "@supabase/supabase-js";
import InviteLink from "./InviteLink";

/** Link para entrar al equipo, con su código secreto (migración 0027). Solo staff. */
export default async function TeamInvite({ supabase, teamId }: { supabase: SupabaseClient; teamId: string }) {
  const { data } = await supabase.rpc("team_join_code");
  return <InviteLink teamId={teamId} code={(data as string | null) ?? null} />;
}
