"use client";

import { useActionState } from "react";
import { PLANS, STATUSES } from "@/lib/plans";
import { setSubscription } from "../../actions";

const field = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand";
const d = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

export default function SubscriptionForm({
  teamId,
  sub,
}: {
  teamId: string;
  sub: {
    plan: string | null; status: string | null; trial_ends_at: string | null; current_period_end: string | null;
    athlete_limit: number | null; price_monthly: number | null; currency: string | null; notes: string | null;
  };
}) {
  const [msg, action, pending] = useActionState(setSubscription, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="team_id" value={teamId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Plan</span>
          <select name="plan" defaultValue={sub.plan ?? "prueba"} className={field}>
            {Object.entries(PLANS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Estado</span>
          <select name="status" defaultValue={sub.status ?? "trial"} className={field}>
            {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Fin de la prueba</span>
          <input type="date" name="trial_ends_at" defaultValue={d(sub.trial_ends_at)} className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Pagado hasta</span>
          <input type="date" name="current_period_end" defaultValue={d(sub.current_period_end)} className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Precio mensual</span>
          <div className="flex gap-2">
            <input name="price_monthly" inputMode="decimal" defaultValue={sub.price_monthly ?? ""} placeholder="0" className={field} />
            <select name="currency" defaultValue={sub.currency ?? "USD"} className="rounded-lg border border-line-strong bg-surface px-2 text-sm">
              <option>USD</option>
              <option>PEN</option>
              <option>EUR</option>
            </select>
          </div>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-ink-3">Límite de deportistas (vacío = sin límite)</span>
          <input name="athlete_limit" inputMode="numeric" defaultValue={sub.athlete_limit ?? ""} className={field} />
        </label>
      </div>
      <label className="block text-sm">
        <span className="mb-1 block text-xs text-ink-3">Notas internas</span>
        <textarea name="notes" rows={3} defaultValue={sub.notes ?? ""} placeholder="Ej: pagó por transferencia, 1 mes de cortesía…" className={field} />
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-brand-strong px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Guardando…" : "Guardar"}
        </button>
        {msg === "ok" ? <span className="text-sm text-ok-text">Guardado ✓</span> : msg && <span className="text-sm text-bad-text">{msg}</span>}
      </div>
    </form>
  );
}
