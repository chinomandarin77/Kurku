"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { display as rajdhani, mono } from "../../fonts";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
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
        <span
          className={`${mono.className} mb-2 block text-[11px] uppercase tracking-widest text-brand-text`}
        >
          Nueva contraseña
        </span>
        <h1
          className={`${rajdhani.className} mb-6 text-3xl font-bold uppercase leading-none`}
        >
          Elige tu contraseña
        </h1>

        <form onSubmit={submit} className="space-y-4">
          <input
            type="password"
            required
            minLength={6}
            placeholder="Contraseña nueva"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-line-strong bg-sunken px-4 py-3 text-sm text-ink placeholder:text-ink-3 outline-none focus:border-brand-strong focus:ring-1 focus:ring-brand-strong"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-brand-text disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-strong focus-visible:outline-offset-2"
          >
            {loading ? "Guardando…" : "Guardar contraseña"}
          </button>
          {error && (
            <p className={`${mono.className} text-xs text-brand-text`}>
              {error}
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
