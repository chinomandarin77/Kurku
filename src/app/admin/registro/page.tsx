import { requirePlatformAdmin } from "@/lib/admin";
import { PLANS, STATUSES, isPlan, isStatus } from "@/lib/plans";
import { display as rajdhani } from "../../fonts";

type Audit = { created_at: string; admin_name: string | null; team_name: string | null; action: string; detail: { plan?: string; status?: string } | null };

export default async function AdminAuditPage() {
  const { supabase } = await requirePlatformAdmin();
  const { data } = await supabase.rpc("admin_audit", { p_team_id: null });
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>Registro de cambios</h1>
      <p className="text-sm text-ink-3">Todo lo que cambia un admin de Kurku queda anotado acá.</p>
      <ul className="divide-y divide-line rounded-[14px] border border-line bg-surface text-sm">
        {((data ?? []) as Audit[]).map((a, i) => (
          <li key={i} className="flex flex-wrap gap-x-3 px-4 py-2.5">
            <span className="text-ink-3">{new Date(a.created_at).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            <span className="font-medium">{a.admin_name ?? "—"}</span>
            <span>
              {a.team_name ?? "—"}: plan {a.detail?.plan && isPlan(a.detail.plan) ? PLANS[a.detail.plan].label : "—"}, estado{" "}
                {a.detail?.status && isStatus(a.detail.status) ? STATUSES[a.detail.status].label.toLowerCase() : "—"}
            </span>
          </li>
        ))}
        {!data?.length && <li className="px-4 py-6 text-center text-ink-3">Sin cambios todavía.</li>}
      </ul>
    </div>
  );
}
