"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { joinTeam } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-all hover:scale-[1.03] hover:bg-brand-text hover:shadow-lg hover:shadow-[#FF5A36]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-strong focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-60"
    >
      {pending ? "Uniendo…" : "Unirme al equipo"}
    </button>
  );
}

export default function JoinButton({ teamId, code }: { teamId: string; code: string }) {
  const [error, formAction] = useActionState(joinTeam, null);

  return (
    <form action={formAction}>
      <input type="hidden" name="team_id" value={teamId} />
      <input type="hidden" name="code" value={code} />
      <p className="mb-4 text-sm text-ink-2">
        Vas a entrar como atleta. Después completas tus datos.
      </p>
      {error && (
        <p className="mb-3 text-xs text-brand-text">{error}</p>
      )}
      <Submit />
    </form>
  );
}
