"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { resendAccess } from "../actions";

const input =
  "w-full rounded-lg border border-line-strong bg-sunken px-4 py-3 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-brand-strong focus:ring-1 focus:ring-brand-strong";

/** El coach ya cargó el nombre (y a veces el correo): el deportista solo crea su contraseña. */
export default function ClaimSignup({ token, name, knownEmail }: { token: string; name: string; knownEmail: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState(knownEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exists, setExists] = useState(false);
  const next = `/acceso/${token}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      setLoading(false);
      const taken = /registered|already/i.test(error.message);
      setExists(taken);
      setError(taken ? "Ese correo ya tiene cuenta. Entra con tu contraseña o pide un enlace nuevo." : error.message);
      return;
    }
    if (data.session) {
      const claim = await supabase.rpc("claim_athlete_invite", { p_token: token });
      setLoading(false);
      if (claim.error) return setError(claim.error.message);
      router.push("/dashboard?welcome=1");
      router.refresh();
      return;
    }
    setLoading(false);
    setSent(true); // el correo de confirmación te devuelve a este mismo link
  }

  async function newLink() {
    setLoading(true);
    const r = await resendAccess(token);
    setLoading(false);
    if (r.error) setError(r.error);
    else setSent(true);
  }

  if (sent) {
    return (
      <p className="text-sm text-ink-2">
        Te enviamos un correo a <strong className="text-ink">{email}</strong>. Ábrelo y toca el botón: vuelves aquí y entras directo.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 text-left">
      <input
        type="email"
        required
        readOnly={!!knownEmail}
        placeholder="Tu correo"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className={`${input} ${knownEmail ? "opacity-70" : ""}`}
      />
      <input
        type="password"
        required
        minLength={6}
        autoFocus={!!knownEmail}
        autoComplete="new-password"
        placeholder="Crea tu contraseña (mínimo 6)"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className={input}
      />
      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-brand-text disabled:opacity-60"
      >
        {loading ? "Un momento…" : "Crear mi contraseña y entrar"}
      </button>
      {error && <p className="text-xs text-brand-text">{error}</p>}
      {exists && knownEmail && (
        <button type="button" onClick={newLink} disabled={loading} className="block w-full text-center text-sm font-semibold text-brand-text hover:underline">
          Enviarme un enlace nuevo a {knownEmail}
        </button>
      )}
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="block text-center text-sm text-ink-2 hover:text-ink">
        Ya tengo cuenta en Kurku
      </Link>
    </form>
  );
}
