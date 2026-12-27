"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function claimInvite(_prev: string | null, fd: FormData): Promise<string | null> {
  const token = String(fd.get("token") || "");
  if (!UUID_RE.test(token)) return "Link inválido.";
  const supabase = await createClient();
  // llegó por el correo de invitación (ya con sesión, sin contraseña): puede elegir una ahora
  const password = String(fd.get("password") || "");
  if (password) {
    if (password.length < 6) return "La contraseña necesita al menos 6 caracteres.";
    const { error: pwError } = await supabase.auth.updateUser({ password });
    if (pwError) return pwError.message;
  }
  const { error } = await supabase.rpc("claim_athlete_invite", { p_token: token });
  if (error) return error.message;
  revalidatePath("/", "layout");
  redirect("/dashboard?welcome=1");
}
