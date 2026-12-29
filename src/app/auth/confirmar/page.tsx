"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Destino del correo de invitación: Supabase manda la sesión en el "#" de la
// URL; aquí la guardamos y seguimos a la ficha del deportista.
export default function ConfirmarPage() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    const dest = (next.startsWith("/acceso/") || next.startsWith("/invitacion/")) && !next.includes("//") ? next : "/dashboard";
    const session =
      access_token && refresh_token
        ? createClient().auth.setSession({ access_token, refresh_token })
        : Promise.resolve({ error: true });
    session.then(({ error: e }) => {
      if (e) setError(dest);
      else window.location.replace(dest);
    });
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center p-6 text-center text-sm text-ink-2">
      {error ? (
        <p>
          Este enlace del correo venció o ya se abrió antes.{" "}
          <a className="font-semibold text-brand-text underline" href={error === "/dashboard" ? "/login" : error}>
            Continúa aquí para entrar
          </a>
          .
        </p>
      ) : (
        <p>Entrando a Kurku…</p>
      )}
    </main>
  );
}
