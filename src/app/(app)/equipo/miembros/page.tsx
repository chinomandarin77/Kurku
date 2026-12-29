import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, isAdmin } from "@/lib/auth";
import { fetchMyTeams, isMissingFunction } from "@/lib/teams";
import PageHead from "../../PageHead";
import StaffInvite from "./StaffInvite";
import MemberAccess from "./MemberAccess";
import { accessSummary, cleanAccess } from "@/lib/staff-access";
import { cancelInvite, removeMember, setMemberRole } from "../actions";
import { Card, Select, Button } from "../../ui";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  coach: "Coach",
  fisico: "Preparador físico",
  nutricionista: "Nutricionista",
  athlete: "Atleta",
};

type Member = {
  id: string;
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  title?: string | null;
  access?: unknown;
};
type Invite = { id: string; email: string; role: string; title?: string | null; access?: unknown };

export default async function MiembrosPage() {
  const { supabase, user, profile, realProfile } = await requireUser();
  if (!isAdmin(profile)) redirect("/dashboard");

  // 0022: todos los miembros del equipo, aunque ahora estén usando otro equipo
  const rpc = await supabase.rpc("team_members_list");
  let rows = rpc.data;
  if (rpc.error) {
    if (!isMissingFunction(rpc.error)) console.error("[kurku] team_members_list", rpc.error);
    const old = await supabase
      .from("profiles")
      .select("id, full_name, role, avatar_url")
      .eq("team_id", profile!.team_id)
      .order("role");
    rows = old.data;
  }
  const members = (rows ?? []) as Member[];
  const teams = (await fetchMyTeams(supabase, realProfile!)).filter((t) => t.role === "admin").map((t) => ({ id: t.id, name: t.name }));
  const teamName = teams.find((t) => t.id === profile!.team_id)?.name;
  const { data: inviteRows } = await supabase.from("team_invites").select("*").order("created_at");
  const invites = (inviteRows ?? []) as Invite[];

  return (
    <div className="max-w-2xl space-y-6">
      <PageHead eyebrow="Staff · Atletas" title={teamName ? `Miembros de ${teamName}` : "Miembros del equipo"} />

      <Card>
        <p className="text-sm text-ink-2">
          Los deportistas entran solo con tu invitación: crea su ficha con su correo y les llega el acceso.{" "}
          <Link href={`/atletas/nuevo?volver=/equipos/${profile!.team_id}`} className="font-semibold text-brand-text hover:underline">
            Añadir deportista
          </Link>
        </p>
      </Card>

      <StaffInvite teams={teams} activeId={profile!.team_id!} />

      {invites.length > 0 && (
        <Card>
          <h2 className="font-semibold text-ink">Invitaciones sin aceptar</h2>
          <ul className="mt-2 divide-y divide-line">
            {invites.map((i) => (
              <li key={i.id} className="flex items-start gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ink">{i.email}</p>
                  <p className="text-xs text-ink-3">
                    {i.title || (ROLE_LABEL[i.role] ?? i.role)} · {i.role === "admin" ? "Acceso completo" : accessSummary(cleanAccess(i.access))}
                  </p>
                </div>
                <form action={cancelInvite}>
                  <input type="hidden" name="id" value={i.id} />
                  <button className="text-xs text-bad-text hover:underline">Anular</button>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {[
        { title: "Staff", list: members.filter((m) => m.role !== "athlete") },
        { title: "Deportistas con cuenta", list: members.filter((m) => m.role === "athlete") },
      ].map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.title}>
              <h2 className="mb-2 font-semibold text-ink">{g.title}</h2>
              <Card className="divide-y divide-line p-0">
                {g.list.map((m) => {
                  const limited = m.role !== "admin" && m.role !== "athlete";
                  return (
                    <details key={m.id}>
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3">
                        {m.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.avatar_url} alt="" className="h-9 w-9 shrink-0 rounded-full border border-line object-cover" />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-text">
                            {(m.full_name || "?").charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">
                            {m.full_name || "Sin nombre"}
                            {m.id === user.id && <span className="font-normal text-ink-3"> (tú)</span>}
                          </span>
                          <span className="block text-xs text-ink-3">
                            {m.title || (ROLE_LABEL[m.role] ?? m.role)}
                            {m.role !== "athlete" && ` · ${accessSummary(limited ? cleanAccess(m.access) : null)}`}
                          </span>
                        </span>
                        {m.id !== user.id && <span className="shrink-0 text-sm text-brand-text">{limited ? "Permisos" : "Cambiar"}</span>}
                      </summary>
                      {m.id !== user.id && (
                        <div className="space-y-4 border-t border-line bg-canvas px-5 py-4">
                          {limited && <MemberAccess key={JSON.stringify([m.title, m.access])} id={m.id} title={m.title ?? ""} access={cleanAccess(m.access)} />}
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <form action={setMemberRole} className="flex items-center gap-1.5">
                              <input type="hidden" name="id" value={m.id} />
                              <Select name="role" aria-label="Rol" defaultValue={m.role} className="py-1.5 text-xs">
                                <option value="athlete">Atleta</option>
                                <option value="coach">Coach</option>
                                <option value="fisico">Preparador físico</option>
                                <option value="nutricionista">Nutricionista</option>
                                <option value="admin">Administrador</option>
                              </Select>
                              <Button size="sm" className="whitespace-nowrap">Cambiar rol</Button>
                            </form>
                            <form action={removeMember}>
                              <input type="hidden" name="id" value={m.id} />
                              <button className="text-xs text-bad-text hover:underline">Sacar del equipo</button>
                            </form>
                          </div>
                        </div>
                      )}
                    </details>
                  );
                })}
              </Card>
            </section>
          ),
      )}
    </div>
  );
}
