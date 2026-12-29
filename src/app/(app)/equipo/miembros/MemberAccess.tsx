"use client";

import { useState, useTransition } from "react";
import { Button, Field, Input } from "../../ui";
import { all, type StaffAccess } from "@/lib/staff-access";
import { setMemberAccess } from "../actions";
import AccessFields from "./AccessFields";

/** Título y permisos de alguien que ya está en el staff. */
export default function MemberAccess({ id, title: t0, access: a0 }: { id: string; title: string; access: StaffAccess | null }) {
  const [title, setTitle] = useState(t0);
  const [access, setAccess] = useState<StaffAccess>(a0 ?? all("edit"));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await setMemberAccess(id, title, access);
          setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Permisos guardados ✓" });
        });
      }}
    >
      <Field label="Qué hace en el equipo">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} placeholder="Ej. Fisioterapeuta" />
      </Field>
      <AccessFields value={access} onChange={setAccess} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          {pending ? "Guardando…" : "Guardar permisos"}
        </Button>
        {msg && <span role="status" className={`text-sm ${msg.ok ? "text-ok-text" : "text-bad-text"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
