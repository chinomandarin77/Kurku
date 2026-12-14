"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function claimInvite(_prev: string | null, fd: FormData): Promise<string | null> {
  const token = String(fd.get("token") || "");
  if (!UUID_RE.test(token)) return "Link inválido.";
  const supabase = await createClient();
  const { error } = await supabase.rpc("claim_athlete_invite", { p_token: token });
  if (error) return error.message;
  revalidatePath("/", "layout");
  redirect("/dashboard?welcome=1");
}
