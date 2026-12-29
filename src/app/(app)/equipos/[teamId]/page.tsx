import { todayYmd } from "@/lib/date";
import Link from "next/link";
import { rajdhani } from "../../fonts";
import { Badge, Empty, LinkButton } from "../../ui";
import Avatar from "../Avatar";
import { can } from "@/lib/staff-access";
import { athleteHref, eventIsFor, getTeam, staffContext, teamAthletes, teamGroups } from "../data";

// Vista "Todo el equipo": una tarjeta por deportista con lo del día.
export default async function TeamOverviewPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const [{ supabase, profile }, team, athletes, groups] = await Promise.all([
    staffContext(),
    getTeam(teamId),
    teamAthletes(teamId),
    teamGroups(teamId),
  ]);
  const today = todayYmd();

  const [{ data: checkins }, { data: routines }, { data: events }] = await Promise.all([
    supabase.from("health_checkins").select("athlete_id").eq("team_id", teamId).eq("checkin_date", today),
    supabase.from("routines").select("athlete_id").eq("team_id", teamId),
    supabase
      .from("events")
      .select("*")
      .eq("team_id", teamId)
      .gte("starts_at", `${today}T00:00:00Z`)
      .order("starts_at")
      .limit(100),
  ]);

  const checked = new Set((checkins ?? []).map((c) => c.athlete_id as string));
  const withRoutine = new Set((routines ?? []).map((r) => r.athlete_id as string));
  const nextFor = (athleteId: string) =>
    (events ?? []).find(eventIsFor(athleteId, groups)) as { title: string; starts_at: string } | undefined;

  const active = athletes.filter((a) => a.active);
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <section className="min-w-0 flex-1 overflow-y-auto bg-canvas px-8 py-6 max-lg:hidden">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-3">Todo el equipo</p>
          <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>{team.name}</h1>
          <p className="mt-1 text-sm text-ink-2">
            {active.length} deportista{active.length === 1 ? "" : "s"} activo{active.length === 1 ? "" : "s"}
            {can(profile, "salud") && <> · {active.filter((a) => checked.has(a.id)).length} con check-in hoy</>}
          </p>
        </div>
        <div className="flex gap-2">
          {can(profile, "calendario") && (
            <LinkButton href="/calendario" size="sm">
              Calendario del equipo
            </LinkButton>
          )}
          {can(profile, "deportistas", "edit") && (
            <LinkButton href={`/atletas/nuevo?volver=/equipos/${teamId}`} variant="primary" size="sm">
              Agregar deportista
            </LinkButton>
          )}
        </div>
      </div>

      {!athletes.length ? (
        <Empty title="Este equipo todavía no tiene deportistas." hint="Agrega el primero para empezar a planificar." />
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
          {athletes.map((a) => {
            const next = nextFor(a.id);
            return (
              <li key={a.id}>
                <Link
                  href={athleteHref(teamId, a.id)}
                  className={`block h-full rounded-[14px] border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(16,24,40,.06)] transition hover:border-brand hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand-strong ${
                    a.active ? "" : "opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Avatar url={a.photo_url} name={a.full_name} size={44} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{a.full_name}</p>
                      <p className="truncate text-xs text-ink-3">{a.boat_class ?? "Sin clase"}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {!a.active ? (
                      <Badge>Inactivo</Badge>
                    ) : !can(profile, "salud") ? null : checked.has(a.id) ? (
                      <Badge tone="ok">Check-in hoy ✓</Badge>
                    ) : (
                      <Badge tone="warn">Sin check-in hoy</Badge>
                    )}
                    {!can(profile, "plan") ? null : withRoutine.has(a.id) ? <Badge tone="info">Con plan</Badge> : <Badge tone="neutral">Sin plan</Badge>}
                  </div>
                  <p className="mt-3 truncate text-xs text-ink-3">
                    {!can(profile, "calendario") ? null : next ? (
                      <>
                        Próximo: <span className="text-ink-2">{next.title}</span> · {fmt(next.starts_at)}
                      </>
                    ) : (
                      "Sin eventos próximos"
                    )}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
