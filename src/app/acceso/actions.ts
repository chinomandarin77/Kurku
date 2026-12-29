"use server";

import { createClient } from "@/lib/supabase/server";
import { sendMagicLink } from "@/lib/invite-email";
import { isUuid } from "@/lib/events";

/** El enlace del correo venció o se abrió antes: manda otro, solo al correo que puso el preparador. */
export async function resendAccess(token: string): Promise<{ error?: string }> {
  if (!isUuid(token)) return { error: "Link inválido." };
  const supabase = await createClient();
  const { data } = await supabase.rpc("invite_email", { p_token: token });
  if (!data) return { error: "Pídele a tu preparador que te vuelva a invitar." };
  const r = await sendMagicLink(data as string, `/acceso/${token}`);
  return r.ok ? {} : { error: r.error };
}
