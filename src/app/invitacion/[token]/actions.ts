"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function claimStaffInvite(_prev: string | null, fd: FormData): Promise<string | null> {
  const token = String(fd.get("token") || "");
  if (!UUID_RE.test(token)) return "Link inválido.";
  const supabase = await createClient();
  const password = String(fd.get("password") || "");
  if (password) {
    if (password.length < 6) return "La contraseña necesita al menos 6 caracteres.";
    const { error: pwError } = await supabase.auth.updateUser({ password });
    if (pwError) return pwError.message;
  }
  const { error } = await supabase.rpc("claim_team_invite", { p_token: token });
  if (error) return error.message;
  const name = String(fd.get("full_name") || "").trim().slice(0, 80);
  if (name) {
    const { data } = await supabase.auth.getUser();
    if (data.user) await supabase.from("profiles").update({ full_name: name }).eq("id", data.user.id);
  }
  revalidatePath("/", "layout");
  redirect("/dashboard?welcome=1");
}
