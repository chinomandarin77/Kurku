import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/admin";
import { PLANS, STATUSES, isPlan } from "@/lib/plans";
import { StatusPill, ago, type AdminTeam } from "./ui";
import { display as rajdhani } from "../fonts";

type Overview = {
  teams: number; coaches: number; athletes: number; athletes_linked: number;
  active_7d: number; new_teams_30d: number; paying: number; trial: number; mrr: number;
};
/** Salud de la cuenta: ¿lo están usando? */
function engagement(t: AdminTeam) {
  const days = t.last_activity ? (Date.now() - Date.parse(t.last_activity)) / 86400000 : Infinity;
  if (days > 21 || t.athletes === 0) return { label: "En riesgo", cls: "text-bad-text" };
  if (days > 7 || t.athletes_linked === 0) return { label: "Tibio", cls: "text-warn-text" };
  return { label: "Activo", cls: "text-ok-text" };
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string }> }) {
  const { supabase } = await requirePlatformAdmin();
  const sp = await searchParams;
  const [{ data: ov }, { data: teamsData, error }] = await Promise.all([
    supabase.rpc("admin_overview").maybeSingle<Overview>(),
    supabase.rpc("admin_teams"),
  ]);
  if (error) return <p className="text-sm text-bad-text">No se pudo cargar: {error.message}</p>;

  const q = (sp.q ?? "").trim().toLowerCase();
  const teams = ((teamsData ?? []) as AdminTeam[]).filter(
    (t) =>
      (!q || [t.name, t.owner_name, t.owner_email].some((v) => v?.toLowerCase().includes(q))) &&
      (!sp.estado || t.status === sp.estado),
  );
  const kpis: [string, string | number, string?][] = ov
    ? [
        ["Equipos (clientes)", ov.teams, `${ov.new_teams_30d} nuevos en 30 días`],
        ["Coaches / staff", ov.coaches],
        ["Deportistas activos", ov.athletes, `${ov.athletes_linked} con cuenta`],
        ["Usuarios activos 7 días", ov.active_7d],
        ["Pagando", ov.paying, `${ov.trial} en prueba`],
        ["Ingreso mensual (manual)", `$${Number(ov.mrr).toFixed(0)}`, "suma de precios de planes activos"],
      ]
    : [];

  return (
    <div className="space-y-6">
      <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>Clientes</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(([label, value, hint]) => (
          <div key={label} className="rounded-[14px] border border-line bg-surface p-4">
            <p className="text-xs text-ink-3">{label}</p>
            <p className={`${rajdhani.className} mt-1 text-2xl font-bold tabular-nums`}>{value}</p>
            {hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}
          </div>
        ))}
      </div>

      <form className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={sp.q}
          placeholder="Buscar equipo, coach o correo"
          className="min-w-[240px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <select name="estado" defaultValue={sp.estado ?? ""} className="rounded-lg border border-line-strong bg-surface px-2.5 py-2 text-sm">
          <option value="">Todos los estados</option>
          {Object.entries(STATUSES).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button className="rounded-lg bg-brand-strong px-3 py-2 text-sm font-semibold text-white">Filtrar</button>
      </form>

      <div className="overflow-x-auto rounded-[14px] border border-line bg-surface">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-sunken text-left text-xs text-ink-3">
            <tr>
              <th className="px-4 py-2 font-medium">Equipo</th>
              <th className="px-3 py-2 font-medium">Dueño</th>
              <th className="px-3 py-2 font-medium">Plan</th>
              <th className="px-3 py-2 text-right font-medium">Deportistas</th>
              <th className="px-3 py-2 text-right font-medium">Uso 30 días</th>
              <th className="px-3 py-2 font-medium">Última actividad</th>
              <th className="px-3 py-2 font-medium">Salud</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => {
              const e = engagement(t);
              return (
                <tr key={t.id} className="border-t border-line hover:bg-sunken/60">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/equipos/${t.id}`} className="font-medium text-ink hover:text-brand-text hover:underline">
                      {t.name}
                    </Link>
                    <p className="text-xs text-ink-3">desde {new Date(t.created_at).toLocaleDateString("es-PE", { month: "short", year: "numeric" })}</p>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="truncate">{t.owner_name ?? "—"}</p>
                    <p className="truncate text-xs text-ink-3">{t.owner_email}</p>
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="mb-0.5">{t.plan && isPlan(t.plan) ? PLANS[t.plan].label : "—"}</p>
                    <StatusPill status={t.status} />
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {t.athletes} <span className="text-xs text-ink-3">({t.athletes_linked} con cuenta)</span>
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs text-ink-2">
                    {t.events_30d} eventos · {t.responses_30d} formularios · {t.checkins_30d} check-ins
                  </td>
                  <td className="px-3 py-2.5 text-ink-2">{ago(t.last_activity)}</td>
                  <td className={`px-3 py-2.5 font-medium ${e.cls}`}>{e.label}</td>
                </tr>
              );
            })}
            {!teams.length && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-ink-3">Sin resultados.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-3">
        Acá solo hay datos de cuentas y de uso. Las respuestas de salud y formularios de los deportistas no se muestran.
      </p>
    </div>
  );
}
