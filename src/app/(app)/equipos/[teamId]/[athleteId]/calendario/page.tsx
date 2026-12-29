import { localNow } from "@/lib/date";
import Link from "next/link";
import CalendarMonth, { type RoutineDayChip } from "../../../../calendario/CalendarMonth";
import { loadWeeks } from "../../../../rutina-lib/data";
import type { EventLite, EventTemplate } from "../../../../calendario/EventDialog";
import { redirect } from "next/navigation";
import { can, canOpenCalendar } from "@/lib/staff-access";
import { hasDebrief, isRangeKind, kindsFor } from "@/lib/events";
import { fmtMinutes, sessionLoad } from "@/lib/load";
import { rajdhani } from "../../../../fonts";
import { athleteHref, eventIsFor, getAthlete, staffContext, teamAthletes, teamGroups } from "../../../data";
import NewEventButton from "../../../../calendario/NewEventButton";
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
  searchParams: Promise<{ d?: string; equipo?: string; ver?: string }>;
}) {
  const { teamId, athleteId } = await params;
  const sp = await searchParams;
  const withTeam = sp.equipo !== "0";
  // planificado vs. realizado (como en Nolio)
  const view: "ambos" | "plan" | "hecho" = sp.ver === "plan" || sp.ver === "hecho" ? sp.ver : "ambos";
  const [{ supabase, profile }, athlete, athletes, groups] = await Promise.all([
    staffContext(),
    getAthlete(teamId, athleteId),
    teamAthletes(teamId),
    teamGroups(teamId),
  ]);

  if (!canOpenCalendar(profile)) redirect("/dashboard");
  const kinds = kindsFor(profile);
  const editPlan = can(profile, "plan", "edit");

  const anchor = sp.d && /^\d{4}-\d{2}(-\d{2})?$/.test(sp.d) ? new Date(`${sp.d.slice(0, 7)}-01T12:00:00`) : localNow();
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const lastOfMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
  const lead = (monthStart.getDay() + 6) % 7; // lunes = 0
  const gridStart = addDays(monthStart, -lead);
  const weeks = Math.ceil((lead + lastOfMonth.getDate()) / 7);
  const todayKey = ymd(localNow());
  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = addDays(gridStart, i);
    return { key: ymd(d), num: d.getDate(), inMonth: d.getMonth() === monthStart.getMonth(), isToday: ymd(d) === todayKey };
  });

  // margen de un día a cada lado por las horas guardadas como UTC
  const q = supabase
    .from("events")
    .select("*")
    .eq("team_id", teamId)
    // empiezan en el mes, o empezaron antes pero siguen (ciclos, lesiones, notas)
    .or(`starts_at.gte.${ymd(addDays(gridStart, -1))}T00:00:00Z,ends_at.gte.${ymd(addDays(gridStart, -1))}T00:00:00Z`)
    .lte("starts_at", `${ymd(addDays(gridStart, weeks * 7 + 1))}T23:59:59Z`)
    .order("starts_at");
  const [{ data: events }, plan, { data: logRows }, { data: templateRows }] = await Promise.all([
    q,
    loadWeeks(supabase, athleteId, Array.from({ length: weeks }, (_, w) => ymd(addDays(gridStart, w * 7)))),
    supabase
      .from("session_logs")
      .select("id, event_id, log_date, title, duration_min, rpe")
      .eq("athlete_id", athleteId)
      .gte("log_date", ymd(gridStart))
      .lte("log_date", ymd(addDays(gridStart, weeks * 7))),
    supabase.from("event_templates").select("*").order("title"),
  ]);
  type LogRow = { id: string; event_id: string | null; log_date: string; title: string | null; duration_min: number | null; rpe: number | null };
  const logs = (logRows ?? []) as LogRow[];
  const doneIds = new Set(logs.map((l) => l.event_id).filter(Boolean));

  // el plan físico de esa semana se ve en cada día; click = editar ese día
  const routineByDate: Record<string, RoutineDayChip> = {};
  days.forEach((day, i) => {
    const ws = ymd(addDays(gridStart, Math.floor(i / 7) * 7));
    const wd = (i + 1) % 7; // la grilla empieza en lunes
    const d = plan.daysFor(ws)[String(wd)];
    if (!d || d.kind === "rest") return;
    routineByDate[day.key] = {
      label: d.title || (d.kind === "gym" ? "Gym" : "Actividad"),
      href: `${athleteHref(teamId, athleteId, "rutina")}?semana=${ws}&dia=${wd}`,
    };
  });

  // suyos + de sus grupos (+ los de todo el equipo, si está prendido)
  const base = athleteHref(teamId, athleteId, "calendario");
  const mine = (events ?? []).filter(eventIsFor(athleteId, groups, { includeTeam: withTeam }));
  const list: EventLite[] = mine
    .filter((e) => view !== "hecho" || doneIds.has(e.id) || isRangeKind(e.kind))
    .map((e) => ({
      id: e.id,
      title: e.title,
      kind: e.kind,
      starts_at: e.starts_at,
      ends_at: e.ends_at ?? null,
      plan_type: e.plan_type,
      all_day: e.all_day ?? false,
      color: e.color ?? null,
      done: view !== "plan" && doneIds.has(e.id),
      href: `/calendario/${e.id}?atleta=${athleteId}&volver=${encodeURIComponent(base)}`,
    }));
  // sesiones libres (sin evento planificado) que registró el deportista
  if (view !== "plan") {
    for (const l of logs.filter((x) => !x.event_id)) {
      list.push({
        id: `log:${l.id}`,
        title: l.title ?? "Sesión libre",
        kind: "training",
        starts_at: `${l.log_date}T00:00:00Z`,
        plan_type: null,
        all_day: true,
        color: "verde",
        done: true,
        href: athleteHref(teamId, athleteId, "carga"),
      });
    }
  }

  // totales por semana: planificado vs. realizado
  const weekRows = Array.from({ length: weeks }, (_, w) => {
    const a = ymd(addDays(gridStart, w * 7));
    const b = ymd(addDays(gridStart, w * 7 + 6));
    const planned = mine.filter((e) => hasDebrief(e.kind) && e.starts_at.slice(0, 10) >= a && e.starts_at.slice(0, 10) <= b);
    const done = logs.filter((l) => l.log_date >= a && l.log_date <= b);
    return {
      label: `${addDays(gridStart, w * 7).toLocaleDateString("es-PE", { day: "numeric", month: "short" })} – ${addDays(gridStart, w * 7 + 6).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}`,
      planned: planned.length,
      plannedMin: planned.reduce((t, e) => t + (e.planned_minutes ?? 0), 0),
      done: done.length,
      doneMin: done.reduce((t, l) => t + (l.duration_min ?? 0), 0),
      load: done.reduce((t, l) => t + sessionLoad(l), 0),
    };
  });

  const link = (d: string | null, equipo = withTeam, ver: string = view) => {
    const p = new URLSearchParams();
    if (d) p.set("d", d);
    if (!equipo) p.set("equipo", "0");
    if (ver !== "ambos") p.set("ver", ver);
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
        hint={!kinds.length ? undefined : `Haz click en un día para planificarle algo a ${athlete.full_name.split(" ")[0]}. Arrastra un evento o su plan físico para cambiarlo de día.`}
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

        <div role="group" aria-label="Planificado o realizado" className="flex rounded-lg border border-line bg-surface p-0.5 text-sm">
          {[
            { v: "ambos", text: "Todo" },
            { v: "plan", text: "Planificado" },
            { v: "hecho", text: "Realizado" },
          ].map((o) => (
            <Link
              key={o.v}
              href={link(cur, withTeam, o.v)}
              aria-current={view === o.v ? "true" : undefined}
              className={`rounded-md px-3 py-1 transition ${view === o.v ? "bg-ink font-medium text-white" : "text-ink-2 hover:text-ink"}`}
            >
              {o.text}
            </Link>
          ))}
        </div>

        <Link
          href={link(cur, !withTeam)}
          role="switch"
          aria-checked={withTeam}
          className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink-2 transition hover:text-ink"
        >
          <span aria-hidden className={`flex h-4 w-4 items-center justify-center rounded border text-[11px] leading-none ${withTeam ? "border-brand-strong bg-brand-strong text-white" : "border-line-strong"}`}>
            {withTeam && "✓"}
          </span>
          Eventos del equipo
        </Link>
        {kinds.length > 0 && <NewEventButton
          kinds={kinds}
          day={cur === todayKey.slice(0, 7) ? todayKey : `${cur}-01`}
          athletes={athletes.filter((a) => a.active || a.id === athleteId)}
          groups={groups.map((g) => ({ id: g.id, name: g.name }))}
          templates={(templateRows ?? []) as EventTemplate[]}
          defaultAthleteId={athleteId}
        />}
      </div>

      <CalendarMonth
        key={`${cur}-${athleteId}`}
        days={days}
        events={list}
        canCreate={kinds.length > 0}
        kinds={kinds}
        athletes={athletes.filter((a) => a.active || a.id === athleteId)}
        groups={groups.map((g) => ({ id: g.id, name: g.name }))}
        templates={(templateRows ?? []) as EventTemplate[]}
        defaultAthleteId={athleteId}
        routineByDate={routineByDate}
        planAthleteId={editPlan ? athleteId : undefined}
      />

      {can(profile, "calendario") && <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-sunken text-left text-xs text-ink-3">
            <tr>
              <th className="px-4 py-2 font-medium">Semana</th>
              <th className="px-3 py-2 font-medium">Planificado</th>
              <th className="px-3 py-2 font-medium">Realizado</th>
              <th className="px-3 py-2 text-right font-medium">Carga (RPE × min)</th>
            </tr>
          </thead>
          <tbody>
            {weekRows.map((w) => (
              <tr key={w.label} className="border-t border-line">
                <td className="px-4 py-2 text-ink-2">{w.label}</td>
                <td className="px-3 py-2">
                  {w.planned ? `${w.planned} sesion${w.planned === 1 ? "" : "es"}` : "—"}
                  {w.plannedMin > 0 && <span className="text-ink-3"> · {fmtMinutes(w.plannedMin)}</span>}
                </td>
                <td className={`px-3 py-2 ${w.planned && w.done >= w.planned ? "text-ok-text" : ""}`}>
                  {w.done ? `${w.done} sesion${w.done === 1 ? "" : "es"}` : "—"}
                  {w.doneMin > 0 && <span className="text-ink-3"> · {fmtMinutes(w.doneMin)}</span>}
                </td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{w.load || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
      {can(profile, "plan") && (
        <p className="mt-2 text-xs text-ink-3">
          Los recuadros punteados son su plan físico (gym u otra actividad): haz click para {editPlan ? "editarlo o arrástralo a otro día" : "verlo"}.
        </p>
      )}
    </div>
  );
}
