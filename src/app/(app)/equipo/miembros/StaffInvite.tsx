"use client";

import { useState, useTransition } from "react";
import { Button, Card, Field, Input } from "../../ui";
import { PRESETS, all, type StaffAccess } from "@/lib/staff-access";
import { inviteStaff } from "../actions";
import AccessFields from "./AccessFields";

const ADMIN = "Administrador";
const OTHER = "Otro";

/** Añadir a alguien del staff: qué hace, qué puede ver o editar, y su correo. */
export default function StaffInvite() {
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState(PRESETS[0].title);
  const [title, setTitle] = useState("");
  const [access, setAccess] = useState<StaffAccess>(PRESETS[0].access);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [manages, setManages] = useState(false);
  const full = kind === ADMIN || manages;
  const preset = PRESETS.find((p) => p.title === kind);

  function pick(k: string) {
    setKind(k);
    setAccess(PRESETS.find((p) => p.title === k)?.access ?? all("view"));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      setMsg(null);
      const r = await inviteStaff({
        email,
        role: full ? "admin" : (preset?.role ?? "coach"),
        title: kind === OTHER ? title : kind === ADMIN ? "" : kind,
        access: full ? null : access,
      });
      if (r.error) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: `✓ Invitación enviada a ${email}.` });
      setEmail("");
      setManages(false);
    });
  }

  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h2 className="font-semibold text-ink">Añadir al staff</h2>
          <p className="mt-0.5 text-sm text-ink-3">Le llega un correo y, al abrirlo, entra al equipo solo con lo que elijas aquí.</p>
        </div>

        <div role="radiogroup" aria-label="Perfil" className="flex flex-wrap gap-1.5">
          {[...PRESETS.map((p) => p.title), OTHER, ADMIN].map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => pick(k)}
              className={`min-h-9 rounded-full border px-3 text-sm transition ${
                kind === k ? "border-brand-strong bg-brand-strong text-white" : "border-line text-ink-2 hover:border-brand"
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        {kind === OTHER && (
          <Field label="¿Qué hace en el equipo?">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={40} required placeholder="Ej. Psicóloga deportiva" />
          </Field>
        )}

        {kind !== ADMIN && (
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" checked={manages} onChange={(e) => setManages(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-strong" />
            También puede añadir a otros entrenadores y decidir sus accesos
          </label>
        )}

        {full ? (
          <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-text">
            Con esto ve y edita todo, y también puede invitar, sacar a personas y cambiar permisos, igual que tú.
          </p>
        ) : (
          <AccessFields value={access} onChange={setAccess} />
        )}

        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            <Field label="Su correo">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="correo@ejemplo.com" />
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Enviando…" : "Enviar invitación"}
          </Button>
        </div>
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-ok-text" : "text-bad-text"}`}>
            {msg.text}
          </p>
        )}
      </form>
    </Card>
  );
}
