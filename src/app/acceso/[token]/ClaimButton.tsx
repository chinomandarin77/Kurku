"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { claimInvite } from "./actions";

function Submit({ name }: { name: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-all hover:scale-[1.03] hover:bg-brand-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-strong disabled:pointer-events-none disabled:opacity-60"
    >
      {pending ? "Entrando…" : `Entrar como ${name}`}
    </button>
  );
}

export default function ClaimButton({ token, name }: { token: string; name: string }) {
  const [error, action] = useActionState(claimInvite, null);
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <input
        type="password"
        name="password"
        minLength={6}
        autoComplete="new-password"
        placeholder="Crea tu contraseña (opcional)"
        className="mb-3 w-full rounded-lg border border-line-strong bg-sunken px-4 py-3 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-brand-strong"
      />
      {error && <p className="mb-3 text-xs text-brand-text">{error}</p>}
      <Submit name={name} />
    </form>
  );
}
