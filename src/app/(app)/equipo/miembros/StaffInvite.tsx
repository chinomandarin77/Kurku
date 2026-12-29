"use client";

import { useState, useTransition } from "react";
import { Button, Card, Field, Input } from "../../ui";
import { PRESETS, all, type StaffAccess } from "@/lib/staff-access";
import { chooseTeam, inviteStaff } from "../actions";
import AccessFields from "./AccessFields";

const ADMIN = "Administrador";
const OTHER = "Otro";

const chip = (on: boolean) =>
  `min-h-9 rounded-full border px-3 text-sm transition disabled:opacity-60 ${
    on ? "border-brand-strong bg-brand-strong text-white" : "border-line text-ink-2 hover:border-brand"
  }`;

/** Añadir a alguien del staff: a qué equipo, quién es, qué hace y qué puede ver o editar. */
export default function StaffInvite({ teams, activeId }: { teams: { id: string; name: string }[]; activeId: string }) {
  // con varios equipos hay que marcar uno; con uno solo ya viene marcado
  const [picked, setPicked] = useState<string | null>(teams.length > 1 ? null : activeId);
  const [name, setName] = useState("");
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

  // si el equipo activo cambió por otro lado, hay que volver a marcarlo
  const team = picked === activeId ? (teams.find((t) => t.id === picked) ?? { id: activeId, name: "tu equipo" }) : null;

  function pickTeam(id: string) {
    start(async () => {
      setMsg(null);
      const r = await chooseTeam(id);
      if (r.error) return setMsg({ ok: false, text: r.error });
      setPicked(id);
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!team) return;
    start(async () => {
      setMsg(null);
      const r = await inviteStaff({
        teamId: team.id,
        fullName: name,
        email,
        role: full ? "admin" : (preset?.role ?? "coach"),
        title: kind === OTHER ? title : kind === ADMIN ? "" : kind,
        access: full ? null : access,
      });
      if (r.error) return setMsg({ ok: false, text: r.error });
      setMsg({ ok: true, text: `✓ Invitación enviada a ${email} para entrar a ${team.name}.` });
      setEmail("");
      setName("");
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

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">1. ¿A qué equipo?</legend>
          <div role="radiogroup" aria-label="Equipo" className="flex flex-wrap gap-1.5">
            {(teams.length ? teams : [{ id: activeId, name: "Tu equipo" }]).map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={team?.id === t.id} disabled={pending} onClick={() => pickTeam(t.id)} className={chip(team?.id === t.id)}>
                {t.name}
              </button>
            ))}
          </div>
          {!team && <p className="mt-2 text-sm text-ink-3">Marca el equipo para seguir.</p>}
        </fieldset>

        {team && (
          <>
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">2. ¿Quién es?</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Su correo">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="correo@ejemplo.com" />
            </Field>
            <Field label="Nombre y apellido (opcional)">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Ej. Lucía Pérez" />
            </Field>
          </div>
          <p className="mt-1.5 text-xs text-ink-3">Si dejas el nombre vacío, lo escribe esa persona al aceptar. Si lo pones tú, podrá corregirlo.</p>
        </div>

        <div>
        <p className="mb-1.5 text-sm font-medium text-ink">3. ¿Qué hace y qué puede ver?</p>
        <div role="radiogroup" aria-label="Perfil" className="flex flex-wrap gap-1.5">
          {[...PRESETS.map((p) => p.title), OTHER, ADMIN].map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => pick(k)}
              className={chip(kind === k)}
            >
              {k}
            </button>
          ))}
        </div>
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

        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Enviando…" : "Enviar invitación"}
        </Button>
          </>
        )}
        {msg && (
          <p role="status" className={`text-sm ${msg.ok ? "text-ok-text" : "text-bad-text"}`}>
            {msg.text}
          </p>
        )}
      </form>
    </Card>
  );
}
