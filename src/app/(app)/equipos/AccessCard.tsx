"use client";

import { useState, useTransition } from "react";
import { useOrigin } from "@/lib/useOrigin";
import { rajdhani } from "../fonts";
import { Button, Card } from "../ui";
import { athleteInviteLink, emailAthleteInvite } from "./actions";

/** Cuenta del deportista: si no tiene, el coach le genera y le manda su link. */
export default function AccessCard({
  athleteId,
  athleteName,
  teamName,
  linked,
  initialToken,
  initialEmail = "",
  sentAt = null,
  highlight = false,
}: {
  athleteId: string;
  athleteName: string;
  teamName: string;
  linked: boolean;
  initialToken: string | null;
  /** correo que ya se usó para invitarlo, y cuándo salió */
  initialEmail?: string;
  sentAt?: string | null;
  highlight?: boolean;
}) {
  const [token, setToken] = useState(initialToken);
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState<string | null>(null);

  const link = token && origin ? `${origin}/acceso/${token}` : "";
  const first = athleteName.split(" ")[0];
  const message = `Hola ${first}! Te creé tu cuenta de ${teamName} en Kurku. Entra con este link para ver tu calendario, rutinas y formularios: ${link}`;

  const get = (renew: boolean) =>
    start(async () => {
      setError(null);
      const r = await athleteInviteLink(athleteId, renew);
      if (r.error) setError(r.error);
      else setToken(r.token ?? null);
    });

  const sendMail = () =>
    start(async () => {
      setError(null);
      setSent(null);
      const r = await emailAthleteInvite(athleteId, email);
      if (r.error) setError(r.error);
      else {
        setSent(email);
        if (!token) {
          const t = await athleteInviteLink(athleteId, false);
          if (t.token) setToken(t.token);
        }
      }
    });

  return (
    <Card className={highlight ? "border-brand/50 bg-brand-soft" : ""}>
      <h2 className={`${rajdhani.className} text-lg font-bold`}>Acceso a Kurku</h2>
      {linked ? (
        <p className="mt-1 text-sm text-ok-text">✓ {first} ya tiene su cuenta vinculada.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-2">
            {first} todavía no tiene cuenta. Mándale su link personal: al abrirlo crea su contraseña y entra directo a esta ficha.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo del deportista"
              aria-label="Correo del deportista"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm"
            />
            <Button type="button" variant="primary" size="sm" disabled={pending || !email.includes("@")} onClick={sendMail}>
              {pending ? "Enviando…" : `${sentAt || sent ? "Reenviar" : "Enviar"} invitación`}
            </Button>
          </div>
          {sentAt && !sent && (
            <p className="mt-1 text-xs text-ink-3">
              Invitación enviada el {new Date(sentAt).toLocaleDateString("es-PE", { day: "numeric", month: "long", timeZone: "America/Lima" })}. Todavía no entró.
            </p>
          )}
          {sent && <p className="mt-1 text-sm text-ok-text">✓ Le enviamos el correo a {sent}.</p>}
          {!token ? (
            <Button type="button" variant="primary" size="sm" className="mt-3" disabled={pending} onClick={() => get(false)}>
              {pending ? "Generando…" : "Generar link de acceso"}
            </Button>
          ) : (
            <div className="mt-3 space-y-2">
              <code className="block truncate rounded-lg border border-line bg-surface px-3 py-2 text-xs text-brand-text">{link || "…"}</code>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={async () => {
                    await navigator.clipboard.writeText(link);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? "¡Copiado!" : "Copiar link"}
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink-2 hover:border-brand hover:text-ink"
                >
                  Enviar por WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(`Tu cuenta de ${teamName} en Kurku`)}&body=${encodeURIComponent(message)}`}
                  className="inline-flex items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink-2 hover:border-brand hover:text-ink"
                >
                  Enviar por correo
                </a>
              </div>
              <button type="button" disabled={pending} onClick={() => get(true)} className="text-xs text-ink-3 hover:text-ink hover:underline">
                Crear un link nuevo (el anterior deja de servir)
              </button>
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-sm text-bad-text">{error}</p>}
    </Card>
  );
}
