"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { display as rajdhani, mono } from "../fonts";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";

type Mode = "login" | "signup";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  // ?modo=registro abre directo en "crear cuenta" (link de acceso del deportista)
  const [mode, setMode] = useState<Mode>(searchParams.get("modo") === "registro" ? "signup" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [google, setGoogle] = useState(false);

  // el botón solo aparece cuando Google está activado en Supabase
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    })
      .then((r) => r.json())
      .then((s) => setGoogle(s?.external?.google === true))
      .catch(() => {});
  }, []);

  async function signInWithGoogle() {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      },
    });
    if (error) {
      setError(
        /not enabled|unsupported provider/i.test(error.message)
          ? "El acceso con Google aún no está activado. Usa tu correo y contraseña."
          : error.message,
      );
    }
  }

  async function forgotPassword() {
    if (!email) {
      setError("Escribe tu correo arriba primero.");
      return;
    }
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth/callback?next=/auth/reset`,
    });
    if (error) setError(error.message);
    else setForgotSent(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      setLoading(false);
      if (error) setError(error.message);
      else {
        router.push(next || "/dashboard");
        router.refresh();
      }
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${location.origin}/auth/callback${
          next ? `?next=${encodeURIComponent(next)}` : ""
        }`,
        data: { full_name: fullName },
      },
    });
    setLoading(false);
    if (error) {
      setError(error.message);
    } else if (data.session) {
      // confirmación de correo desactivada: ya queda logueado
      router.push(next || "/equipo/nuevo");
      router.refresh();
    } else {
      setCheckEmail(true);
    }
  }

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-canvas px-6 py-16 text-ink">

      <Link
        href="/"
        className={`${rajdhani.className} relative z-10 mb-10 flex items-center gap-2 text-xl font-bold tracking-wide`}
      >
        <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
        KURKU
      </Link>

      <div className="relative z-10 w-full max-w-sm rounded-card border border-line bg-surface shadow-card p-8">
        {!checkEmail && (
          <div className="mb-6 flex border border-line-strong">
            {(
              [
                ["login", "Iniciar sesión"],
                ["signup", "Crear cuenta"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`${mono.className} flex-1 px-3 py-2.5 text-xs font-bold uppercase tracking-wide transition ${
                  mode === m
                    ? "bg-brand-strong text-white"
                    : "text-ink-2 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <span
          className={`${mono.className} mb-2 block text-[11px] uppercase tracking-widest text-brand-text`}
        >
          {mode === "login" ? "Acceso del equipo" : "Preparadores y entrenadores"}
        </span>
        <h1
          className={`${rajdhani.className} mb-6 text-3xl font-bold uppercase leading-none`}
        >
          {mode === "login" ? "Entrar a Kurku" : "Crea tu cuenta"}
        </h1>

        {checkEmail ? (
          <p className="text-sm text-ink-2">
            Te enviamos un correo a{" "}
            <strong className="text-ink">{email}</strong> para confirmar tu
            cuenta. Ábrelo y vuelve a entrar con tu correo y contraseña.
          </p>
        ) : forgotSent ? (
          <p className="text-sm text-ink-2">
            Te enviamos un enlace a{" "}
            <strong className="text-ink">{email}</strong> para elegir una
            contraseña nueva.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <input
                type="text"
                required
                placeholder="Tu nombre completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-line-strong bg-sunken px-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none focus:border-brand-strong focus:ring-1 focus:ring-brand-strong"
              />
            )}
            <input
              type="email"
              required
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-line-strong bg-sunken px-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none focus:border-brand-strong focus:ring-1 focus:ring-brand-strong"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-line-strong bg-sunken px-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none focus:border-brand-strong focus:ring-1 focus:ring-brand-strong"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-brand-text disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-strong focus-visible:outline-offset-2"
            >
              {loading
                ? "Un momento…"
                : mode === "login"
                  ? "Entrar"
                  : "Crear cuenta"}
            </button>
            {mode === "signup" && (
              <p className="rounded-lg bg-info-soft px-3 py-2 text-xs text-info-text">
                ¿Eres deportista? No crees una cuenta aquí: tu preparador te manda una invitación personal por correo o WhatsApp.
              </p>
            )}
            {mode === "signup" && (
              <p className="text-xs text-ink-3">
                Después de crear tu cuenta armas el equipo: nombre, escudo,
                descripción y ubicación.
              </p>
            )}
            {mode === "login" && (
              <button
                type="button"
                onClick={forgotPassword}
                className={`${mono.className} text-xs uppercase tracking-wider text-ink-3 hover:text-brand-text`}
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
            {error && (
              <p className={`${mono.className} text-xs text-brand-text`}>
                {error}
              </p>
            )}
            {google && (
              <>
                <div className="flex items-center gap-3 text-xs text-ink-3">
                  <span className="h-px flex-1 bg-line" />o<span className="h-px flex-1 bg-line" />
                </div>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="w-full border border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-ink transition hover:border-brand-strong hover:bg-sunken focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-strong focus-visible:outline-offset-2"
                >
                  Continuar con Google
                </button>
              </>
            )}
          </form>
        )}
        <p className="mt-5 text-center text-xs text-ink-3">
          <Link href="/privacidad" className="hover:underline">Privacidad</Link> ·{" "}
          <Link href="/terminos" className="hover:underline">Términos</Link>
        </p>
      </div>
    </main>
  );
}
