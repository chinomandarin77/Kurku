"use client";

import { useState, useTransition } from "react";
import { Button, Card, Select } from "../../ui";
import { inviteStaff } from "../actions";

/** Invitar por correo a un coach, preparador físico o nutricionista. */
export default function StaffInvite() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("coach");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card className="space-y-3">
      <h2 className="text-sm font-semibold text-ink">Invitar al staff por correo</h2>
      <p className="text-xs text-ink-3">
        Le llega un correo; al abrirlo entra al equipo con el rol que elijas. Debe usar ese mismo correo.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="correo@ejemplo.com"
          aria-label="Correo"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm"
        />
        <Select value={role} onChange={(e) => setRole(e.target.value)} className="py-1.5 text-sm">
          <option value="coach">Coach</option>
          <option value="fisico">Preparador físico</option>
          <option value="nutricionista">Nutricionista</option>
          <option value="admin">Administrador</option>
        </Select>
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={pending || !email.includes("@")}
          onClick={() =>
            start(async () => {
              setMsg(null);
              const r = await inviteStaff(email, role);
              if (r.error) setMsg({ ok: false, text: r.error });
              else {
                setMsg({ ok: true, text: `✓ Invitación enviada a ${email}.` });
                setEmail("");
              }
            })
          }
        >
          {pending ? "Enviando…" : "Enviar invitación"}
        </Button>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-ok-text" : "text-bad-text"}`}>{msg.text}</p>}
    </Card>
  );
}
