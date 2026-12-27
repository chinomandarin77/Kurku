"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas p-6 text-center text-ink">
      <h1 className="text-2xl font-bold">Algo salió mal</h1>
      <p className="max-w-sm text-sm text-ink-2">
        No pudimos cargar esta pantalla. Vuelve a intentarlo; si sigue fallando, avisa a tu coach.
      </p>
      <button onClick={() => retry()} className="rounded-lg bg-brand-strong px-4 py-2 text-sm font-semibold text-white">
        Reintentar
      </button>
      <Link href="/dashboard" className="text-sm text-brand-text hover:underline">Ir al inicio</Link>
    </main>
  );
}
