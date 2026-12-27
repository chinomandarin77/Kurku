import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/admin";
import { PLANS, STATUSES, isPlan, isStatus } from "@/lib/plans";
import { display as rajdhani } from "../../../fonts";
import { StatusPill, ago, type AdminTeam } from "../../ui";
import SubscriptionForm from "./SubscriptionForm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLE: Record<string, string> = { admin: "Admin", coach: "Coach", fisico: "Prep. físico", nutricionista: "Nutricionista" };

type Staff = { profile_id: string; full_name: string | null; email: string | null; role: string; last_sign_in: string | null };
type Sub = {
  plan: string | null; status: string | null; trial_ends_at: string | null; current_period_end: string | null;
  athlete_limit: number | null; price_monthly: number | null; currency: string | null; notes: string | null;
};
type Audit = { created_at: string; admin_name: string | null; action: string; detail: { plan?: string; status?: string } | null };

export default async function AdminTeamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase } = await requirePlatformAdmin();

  const [{ data: teams }, { data: staff }, { data: audit }] = await Promise.all([
    supabase.rpc("admin_teams"),
    supabase.rpc("admin_team_staff", { p_team_id: id }),
    supabase.rpc("admin_audit", { p_team_id: id }),
  ]);
  const t = ((teams ?? []) as AdminTeam[]).find((x) => x.id === id);
  if (!t) notFound();
  // el detalle del plan (límite y notas) no viene en admin_teams
  const { data: sub } = await supabase.from("team_subscriptions").select("*").eq("team_id", id).maybeSingle<Sub>();

  const stats: [string, number | string][] = [
    ["Deportistas activos", t.athletes],
    ["Con cuenta", t.athletes_linked],
    ["Staff", t.staff],
    ["Formularios activos", t.forms],
    ["Eventos (30 días)", t.events_30d],
    ["Respuestas (30 días)", t.responses_30d],
    ["Check-ins (30 días)", t.checkins_30d],
    ["Última actividad", ago(t.last_activity)],
  ];

  return (
    <div className="max-w-5xl space-y-6">
      <Link href="/admin" className="text-sm text-ink-3 hover:text-brand-text">← Clientes</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>{t.name}</h1>
          <p className="text-sm text-ink-3">
            Cliente desde {new Date(t.created_at).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <StatusPill status={t.status} />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-[14px] border border-line bg-surface p-4">
            <p className="text-xs text-ink-3">{k}</p>
            <p className={`${rajdhani.className} mt-1 text-xl font-bold tabular-nums`}>{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[14px] border border-line bg-surface p-5">
          <h2 className={`${rajdhani.className} mb-4 text-lg font-bold`}>Plan y pagos</h2>
          <SubscriptionForm
            teamId={id}
            sub={sub ?? { plan: t.plan, status: t.status, trial_ends_at: t.trial_ends_at, current_period_end: t.current_period_end, athlete_limit: null, price_monthly: t.price_monthly, currency: t.currency, notes: null }}
          />
        </section>

        <section className="rounded-[14px] border border-line bg-surface p-5">
          <h2 className={`${rajdhani.className} mb-4 text-lg font-bold`}>Staff</h2>
          <ul className="divide-y divide-line text-sm">
            {((staff ?? []) as Staff[]).map((s) => (
              <li key={s.profile_id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.full_name ?? "—"} <span className="text-xs font-normal text-ink-3">· {ROLE[s.role] ?? s.role}</span></p>
                  {s.email && (
                    <a href={`mailto:${s.email}`} className="truncate text-xs text-brand-text hover:underline">{s.email}</a>
                  )}
                </div>
                <span className="shrink-0 text-xs text-ink-3">entró {ago(s.last_sign_in)}</span>
              </li>
            ))}
            {!staff?.length && <li className="py-3 text-ink-3">Sin staff.</li>}
          </ul>

          <h2 className={`${rajdhani.className} mb-3 mt-6 text-lg font-bold`}>Cambios recientes</h2>
          <ul className="space-y-1.5 text-xs text-ink-2">
            {((audit ?? []) as Audit[]).map((a, i) => (
              <li key={i}>
                {new Date(a.created_at).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {a.admin_name ?? "—"}:{" "}
                plan {a.detail?.plan && isPlan(a.detail.plan) ? PLANS[a.detail.plan].label : "—"}, estado{" "}
                {a.detail?.status && isStatus(a.detail.status) ? STATUSES[a.detail.status].label.toLowerCase() : "—"}
              </li>
            ))}
            {!audit?.length && <li className="text-ink-3">Sin cambios todavía.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
