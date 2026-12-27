import { STATUSES, isStatus } from "@/lib/plans";

export type AdminTeam = {
  id: string; name: string; sport: string; created_at: string;
  owner_name: string | null; owner_email: string | null; owner_last_sign_in: string | null;
  staff: number; athletes: number; athletes_linked: number;
  events_30d: number; forms: number; responses_30d: number; checkins_30d: number;
  last_activity: string | null;
  plan: string | null; status: string | null; trial_ends_at: string | null; current_period_end: string | null;
  price_monthly: number | null; currency: string | null;
};

const TONE: Record<string, string> = {
  info: "bg-info-soft text-info-text", ok: "bg-ok-soft text-ok-text", warn: "bg-warn-soft text-warn-text",
  neutral: "bg-sunken text-ink-2", bad: "bg-bad-soft text-bad-text",
};
export function StatusPill({ status }: { status: string | null }) {
  const s = status && isStatus(status) ? STATUSES[status] : null;
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${TONE[s?.tone ?? "neutral"]}`}>
      {s?.label ?? "Sin plan"}
    </span>
  );
}

export const ago = (iso: string | null) => {
  if (!iso) return "nunca";
  const d = Math.floor((Date.now() - Date.parse(iso)) / 86400000);
  return d <= 0 ? "hoy" : d === 1 ? "ayer" : d < 30 ? `hace ${d} días` : `hace ${Math.floor(d / 30)} mes${d >= 60 ? "es" : ""}`;
};

