import Link from "next/link";
import CalendarMonth, { type RoutineDayChip } from "../../../../calendario/CalendarMonth";
import type { Days } from "../../../../rutina-lib/types";
import type { EventLite } from "../../../../calendario/EventDialog";
import { rajdhani } from "../../../../fonts";
import { athleteHref, eventIsFor, getAthlete, staffContext, teamAthletes, teamGroups } from "../../../data";
import SectionHead from "../SectionHead";

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Calendario de un deportista: sus eventos + (opcional) los de todo el equipo.
export default async function AthleteCalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
  searchParams: Promise<{ d?: string; equipo?: string }>;
}) {
  const { teamId, athleteId } = await params;
  const sp = await searchParams;
  const withTeam = sp.equipo !== "0";
  const [{ supabase }, athlete, athletes, groups] = await Promise.all([
    staffContext(),
    getAthlete(teamId, athleteId),
    teamAthletes(teamId),
    teamGroups(teamId),
  ]);

  const anchor = sp.d && /^\d{4}-\d{2}(-\d{2})?$/.test(sp.d) ? new Date(`${sp.d.slice(0, 7)}-01T12:00:00`) : new Date();
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const lastOfMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const lead = (monthStart.getDay() + 6) % 7; // lunes = 0
  const gridStart = addDays(monthStart, -lead);
  const weeks = Math.ceil((lead + lastOfMonth.getDate()) / 7);
  const todayKey = ymd(new Date());
  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = addDays(gridStart, i);
    return { key: ymd(d), num: d.getDate(), inMonth: d.getMonth() === monthStart.getMonth(), isToday: ymd(d) === todayKey };
  });

  // margen de un día a cada lado por las horas guardadas como UTC
  const q = supabase
    .from("events")
    .select("*")
    .eq("team_id", teamId)
    .gte("starts_at", `${ymd(addDays(gridStart, -1))}T00:00:00Z`)
    .lte("starts_at", `${ymd(addDays(gridStart, weeks * 7 + 1))}T23:59:59Z`)
    .order("starts_at");
  const [{ data: events }, { data: routine }] = await Promise.all([
    q,
    supabase.from("routines").select("days").eq("athlete_id", athleteId).maybeSingle<{ days: Days }>(),
  ]);

  // la rutina semanal se ve en cada día; click = editar ese día de la rutina
  const routineByWeekday: Partial<Record<number, RoutineDayChip>> = {};
  for (const [k, d] of Object.entries(routine?.days ?? {})) {
    if (!d || d.kind === "rest") continue;
    const label = d.title || (d.kind === "gym" ? "Gym" : "Actividad");
    routineByWeekday[Number(k)] = { label, href: `${athleteHref(teamId, athleteId, "rutina")}?dia=${k}` };
  }

  // suyos + de sus grupos (+ los de todo el equipo, si está prendido)
  const list: EventLite[] = (events ?? []).filter(eventIsFor(athleteId, groups, { includeTeam: withTeam })).map((e) => ({
    id: e.id,
    title: e.title,
    kind: e.kind,
    starts_at: e.starts_at,
    plan_type: e.plan_type,
    all_day: e.all_day ?? false,
    color: e.color ?? null,
  }));

  const base = athleteHref(teamId, athleteId, "calendario");
  const link = (d: string | null, equipo = withTeam) => {
    const p = new URLSearchParams();
    if (d) p.set("d", d);
    if (!equipo) p.set("equipo", "0");
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };
  const cur = ymd(monthStart).slice(0, 7);
  const prev = ymd(new Date(monthStart.getFullYear(), monthStart.getMonth() - 1, 1)).slice(0, 7);
  const next = ymd(new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1)).slice(0, 7);
  const monthName = monthStart.toLocaleDateString("es-PE", { month: "long" });
  const label = `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${monthStart.getFullYear()}`;
  const navBtn =
    "rounded-lg border border-line bg-surface px-2.5 py-1.5 text-ink-2 transition hover:bg-sunken focus-visible:outline-2 focus-visible:outline-brand-strong";

  return (
    <div className="max-w-6xl">
      <SectionHead
        title="Calendario"
        hint={`Haz click en un día, o arrastra sobre varios, para planificarle algo a ${athlete.full_name.split(" ")[0]}.`}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href={link(prev)} aria-label="Mes anterior" className={navBtn}>
            ←
          </Link>
          <Link href={link(null)} className={`${navBtn} text-sm font-medium`}>
            Hoy
          </Link>
          <Link href={link(next)} aria-label="Mes siguiente" className={navBtn}>
            →
          </Link>
          <h2 className={`${rajdhani.className} ml-2 text-xl font-bold tracking-tight`}>{label}</h2>
        </div>

        <div role="group" aria-label="Qué eventos ver" className="flex rounded-lg border border-line bg-surface p-0.5 text-sm">
          {[
            { on: true, text: "Con eventos del equipo" },
            { on: false, text: "Solo los suyos y de sus grupos" },
          ].map((o) => (
            <Link
              key={o.text}
              href={link(cur, o.on)}
              aria-current={withTeam === o.on ? "true" : undefined}
              className={`rounded-md px-3 py-1 transition ${
                withTeam === o.on ? "bg-brand-strong font-medium text-white" : "text-ink-2 hover:text-ink"
              }`}
            >
              {o.text}
            </Link>
          ))}
        </div>
      </div>

      <CalendarMonth
        key={`${cur}-${athleteId}`}
        days={days}
        events={list}
        canCreate
        athletes={athletes.filter((a) => a.active || a.id === athleteId)}
        groups={groups.map((g) => ({ id: g.id, name: g.name }))}
        defaultAthleteId={athleteId}
        routineByWeekday={routineByWeekday}
      />
      <p className="mt-2 text-xs text-ink-3">
        Los recuadros punteados son su rutina semanal (gym u otra actividad): haz click para editar ese día.
      </p>
    </div>
  );
}
