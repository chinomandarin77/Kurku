import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Guarda el correo en la invitación del deportista y le manda el correo de
 * acceso (enlace mágico de Supabase Auth que lo lleva a /acceso/<token>).
 * Debe llamarse con la sesión del staff (usa la función `set_athlete_invite_email`).
 */
export async function sendAthleteInvite(
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  athleteId: string,
  rawEmail: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "El correo no parece válido." };

  const { data: token, error } = await supabase.rpc("set_athlete_invite_email", {
    p_athlete_id: athleteId,
    p_email: email,
  });
  if (error || !token) return { ok: false, error: error?.message ?? "No se pudo crear la invitación." };

  const sent = await sendMagicLink(email, `/acceso/${token}`);
  if (sent.ok) await supabase.rpc("mark_athlete_invite_sent", { p_athlete_id: athleteId });
  return sent;
}

/** Manda el correo con el enlace que lleva a `next` (ruta interna). `fullName` solo se usa si la cuenta es nueva. */
export async function sendMagicLink(
  email: string,
  next: string,
  fullName?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const origin = host ? `${proto}://${host}` : "https://kurku-two.vercel.app";

  // cliente sin sesión: no debe tocar las cookies del coach
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error: mailError } = await anon.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      ...(fullName ? { data: { full_name: fullName } } : {}),
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (mailError) {
    return {
      ok: false,
      error: /rate limit|security purposes/i.test(mailError.message)
        ? "Se llegó al límite de correos por hora. Espera un rato o mándale su link por WhatsApp."
        : /not authorized|sending (magic link|confirmation|invite) email/i.test(mailError.message)
          ? "El correo de Kurku todavía no puede enviar a esta dirección. Mándale su link por WhatsApp y avísale al equipo de Kurku."
          : mailError.message,
    };
  }
  return { ok: true };
}
