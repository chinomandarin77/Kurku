"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { claimStaffInvite } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full bg-[#FF5A36] px-4 py-3 text-sm font-semibold uppercase tracking-wide text-[#05080D] transition hover:bg-[#ff7154] disabled:opacity-60"
    >
      {pending ? "Entrando…" : "Aceptar invitación"}
    </button>
  );
}

export default function AcceptForm({ token, askName }: { token: string; askName: boolean }) {
  const [error, action] = useActionState(claimStaffInvite, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      {askName && (
        <input
          name="full_name"
          required
          maxLength={80}
          autoComplete="name"
          aria-label="Tu nombre"
          placeholder="Tu nombre y apellido"
          className="w-full border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/30"
        />
      )}
      <input
        type="password"
        name="password"
        minLength={6}
        placeholder="Elige una contraseña (opcional)"
        className="w-full border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/30"
      />
      {error && <p className="text-xs text-[#FF5A36]">{error}</p>}
      <Submit />
    </form>
  );
}
