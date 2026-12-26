"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Destino del correo de invitación: Supabase manda la sesión en el "#" de la
// URL; aquí la guardamos y seguimos a la ficha del deportista.
export default function ConfirmarPage() {
  const [error, setError] = useState(false);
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
      if (e) setError(true);
      else window.location.replace(dest);
    });
  }, []);
  return (
    <main className="flex min-h-screen items-center justify-center p-6 text-center text-sm text-ink-2">
      {error ? (
        <p>
          El enlace venció o ya se usó. Pídele a tu coach que te envíe uno nuevo, o entra desde <a className="underline" href="/login">el login</a>.
        </p>
      ) : (
        <p>Entrando a Kurku…</p>
      )}
    </main>
  );
}
