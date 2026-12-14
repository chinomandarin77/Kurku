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
      className="cut-corner w-full bg-[#FF5A36] px-4 py-3 text-sm font-semibold uppercase tracking-wide text-[#05080D] transition-all hover:scale-[1.03] hover:bg-[#ff7154] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:pointer-events-none disabled:opacity-60"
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
      {error && <p className="mb-3 text-xs text-[#FF5A36]">{error}</p>}
      <Submit name={name} />
    </form>
  );
}
