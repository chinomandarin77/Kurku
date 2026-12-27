"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isMissingFunction } from "@/lib/teams";

export async function joinTeam(_prevState: string | null, formData: FormData) {
  const teamId = String(formData.get("team_id") || "");
  const code = String(formData.get("code") || "") || null;
  const supabase = await createClient();

  let { data: athleteId, error } = await supabase.rpc("join_team_for_me", {
    p_team_id: teamId,
    p_code: code,
  });
  // base todavía sin la 0027: la función antigua no pide código
  if (error && isMissingFunction(error)) {
    ({ data: athleteId, error } = await supabase.rpc("join_team_for_me", { p_team_id: teamId }));
  }
  if (error) return error.message;

  redirect(`/atletas/${athleteId}?welcome=1`);
}
