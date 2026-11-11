"use client";

import { useActionState, useRef } from "react";
import { Button, Card } from "../../../ui";
import { createGroup } from "../../actions";

export default function NewGroupForm() {
  const ref = useRef<HTMLFormElement>(null);
  const [error, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const r = await createGroup(prev, fd);
    if (!r) ref.current?.reset();
    return r;
  }, null);
  return (
    <Card>
      <form ref={ref} action={action} className="flex flex-wrap items-center gap-2">
        <input
          name="name"
          placeholder="Nombre del nuevo grupo"
          aria-label="Nombre del nuevo grupo"
          className="min-w-[200px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
        />
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          Crear grupo
        </Button>
        {error && <p className="w-full text-sm text-bad-text">{error}</p>}
      </form>
    </Card>
  );
}
