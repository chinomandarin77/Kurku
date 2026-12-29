import { localNow } from "@/lib/date";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";
import { can, canOpenCalendar } from "@/lib/staff-access";
import { kindsFor } from "@/lib/events";
import { rajdhani } from "../fonts";
import CalendarMonth from "./CalendarMonth";
import DayView from "./DayView";
import AthleteFilter from "./AthleteFilter";
import NewEventButton from "./NewEventButton";
import { loadWeeks } from "../rutina-lib/data";
import { hasPlan, mondayOf as mondayYmd } from "@/lib/plan";
import type { RoutineDayChip } from "./CalendarMonth";
import type { EventLite, EventTemplate } from "./EventDialog";
import { deleteTemplate } from "./actions";

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
function addMonths(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}
/** lunes de la semana que contiene d */
function mondayOf(d: Date) {
  const day = (d.getDay() + 6) % 7; // lunes=0 ... domingo=6
  return addDays(d, -day);
}

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ d?: string; vista?: string; atleta?: string }>;
}) {
  const { supabase, profile } = await requireUser();
  const staff = isStaff(profile);
  if (staff && !canOpenCalendar(profile)) redirect("/dashboard");
  // lesiones = área de salud; el resto = calendario
  const kinds = kindsFor(profile);
  const sp = await searchParams;
  const anchor = sp.d && !Number.isNaN(Date.parse(sp.d)) ? new Date(`${sp.d.slice(0, 10)}T12:00:00`) : localNow();
  const dayView = sp.vista === "dia";
  const week = sp.vista === "semana";
  const vistaNow: "mes" | "semana" | "dia" = dayView ? "dia" : week ? "semana" : "mes";
  // filtro: "" = todo el equipo · <id> = un deportista · g:<id> = un grupo
  const athleteFilter = staff && sp.atleta && /^(g:)?[0-9a-f-]{36}$/i.test(sp.atleta) ? sp.atleta : "";

  // links que conservan vista / filtro
  const href = (o: { d?: string | null; vista?: "mes" | "semana" | "dia"; atleta?: string }) => {
    const p = new URLSearchParams();
    if (o.d) p.set("d", o.d);
    const v = o.vista ?? vistaNow;
    if (v !== "mes") p.set("vista", v);
    const a = o.atleta ?? athleteFilter;
    if (a) p.set("atleta", a);
    const q = p.toString();
    return q ? `/calendario?${q}` : "/calendario";
  };

  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const todayKey = ymd(localNow());
  let days: { key: string; num: number; inMonth: boolean; isToday: boolean }[];
  let label: string;
  let prevD: string, nextD: string;
  if (dayView) {
    const k = ymd(anchor);
    days = [{ key: k, num: anchor.getDate(), inMonth: true, isToday: k === todayKey }];
    label = anchor.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    label = label.charAt(0).toUpperCase() + label.slice(1);
    prevD = ymd(addDays(anchor, -1));
    nextD = ymd(addDays(anchor, 1));
  } else if (week) {
    const start = mondayOf(anchor);
    days = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i);
      return { key: ymd(d), num: d.getDate(), inMonth: true, isToday: ymd(d) === todayKey };
    });
    const end = addDays(start, 6);
    const f = (d: Date) => d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
    label = `${f(start)} – ${f(end)}`;
    prevD = ymd(addDays(start, -7));
    nextD = ymd(addDays(start, 7));
  } else {
    const gridStart = mondayOf(monthStart);
    const lastOfMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const weeks = Math.ceil((((monthStart.getDay() + 6) % 7) + lastOfMonth.getDate()) / 7);
    days = Array.from({ length: weeks * 7 }, (_, i) => {
      const d = addDays(gridStart, i);
      return {
        key: ymd(d),
        num: d.getDate(),
        inMonth: d.getMonth() === monthStart.getMonth(),
        isToday: ymd(d) === todayKey,
      };
    });
    const m = monthStart.toLocaleDateString("es-PE", { month: "long" });
    label = `${m.charAt(0).toUpperCase()}${m.slice(1)} ${monthStart.getFullYear()}`;
    prevD = ymd(addMonths(monthStart, -1));
    nextD = ymd(addMonths(monthStart, 1));
  }
  // un día de margen; también lo que empezó antes y sigue (ciclos, lesiones, notas)
  const since = `${ymd(addDays(new Date(`${days[0].key}T12:00:00`), -1))}T00:00:00Z`;
  const until = `${ymd(addDays(new Date(`${days[days.length - 1].key}T12:00:00`), 1))}T23:59:59Z`;

  const [{ data: events }, { data: athletes }, { data: groupRows }, { data: memberRows }, { data: me }] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .or(`starts_at.gte.${since},ends_at.gte.${since}`)
      .lte("starts_at", until)
      .order("starts_at"),
    staff
      ? supabase.from("athletes").select("id, full_name").eq("active", true).order("full_name")
      : Promise.resolve({ data: null }),
    // grupos (sin la migración 0023 vuelven vacíos)
    supabase.from("athlete_groups").select("id, name").order("name"),
    supabase.from("athlete_group_members").select("group_id, athlete_id"),
    staff ? Promise.resolve({ data: null }) : supabase.from("athletes").select("id").eq("profile_id", profile!.id).maybeSingle(),
  ]);
  // plantillas (staff) y sesiones ya registradas (deportista)
  const [{ data: templateRows }, { data: myLogs }] = await Promise.all([
    staff ? supabase.from("event_templates").select("*").order("title") : Promise.resolve({ data: null }),
    !staff && me?.id
      ? supabase.from("session_logs").select("event_id").eq("athlete_id", me.id as string)
      : Promise.resolve({ data: null }),
  ]);
  const templates = (templateRows ?? []) as EventTemplate[];
  const doneIds = new Set(((myLogs ?? []) as { event_id: string | null }[]).map((l) => l.event_id));
  const groups = (groupRows ?? []) as { id: string; name: string }[];
  const members = (memberRows ?? []) as { group_id: string; athlete_id: string }[];

  // qué eventos se ven: los del equipo + los del deportista + los de sus grupos
  const forAthlete = (athleteId: string) => {
    const mine = new Set(members.filter((m) => m.athlete_id === athleteId).map((m) => m.group_id));
    return (e: { athlete_id: string | null; group_id?: string | null }) =>
      (e.athlete_id == null && !e.group_id) || e.athlete_id === athleteId || (!!e.group_id && mine.has(e.group_id));
  };
  const visible = !staff
    ? me?.id
      ? forAthlete(me.id as string)
      : (e: { athlete_id: string | null; group_id?: string | null }) => e.athlete_id == null && !e.group_id
    : !athleteFilter
      ? () => true
      : athleteFilter.startsWith("g:")
        ? (e: { athlete_id: string | null; group_id?: string | null }) =>
            (e.athlete_id == null && !e.group_id) || e.group_id === athleteFilter.slice(2)
        : forAthlete(athleteFilter);

  const names = new Map([...(athletes ?? []).map((a) => [a.id, a.full_name] as const), ...groups.map((g) => [g.id, g.name] as const)]);
  const list: EventLite[] = (events ?? [])
    .filter(visible)
    .map((e) => ({
    id: e.id,
    title: e.title,
    kind: e.kind,
    starts_at: e.starts_at,
    ends_at: e.ends_at ?? null,
    plan_type: e.plan_type,
    all_day: e.all_day ?? false,
    color: e.color ?? null,
    done: doneIds.has(e.id),
    who: staff ? (names.get(e.athlete_id ?? e.group_id ?? "") ?? null) : null,
  }));

  // plan físico: el del deportista que mira, o el del elegido en el filtro
  const planAthlete = staff ? (athleteFilter && !athleteFilter.startsWith("g:") ? athleteFilter : null) : ((me?.id as string | undefined) ?? null);
  const routineByDate: Record<string, RoutineDayChip> = {};
  if (planAthlete) {
    const plan = await loadWeeks(supabase, planAthlete, [...new Set(days.map((d) => mondayYmd(d.key)))]);
    for (const d of days) {
      const ws = mondayYmd(d.key);
      const wd = new Date(`${d.key}T00:00:00Z`).getUTCDay();
      const day = plan.daysFor(ws)[String(wd)];
      if (!day || day.kind === "rest" || !hasPlan({ x: day })) continue;
      routineByDate[d.key] = {
        label: day.title || (day.kind === "gym" ? "Gym" : "Actividad"),
        href: staff ? `/equipos/${profile!.team_id}/${planAthlete}/rutina?semana=${ws}&dia=${wd}` : `/rutina?semana=${ws}&dia=${wd}`,
      };
    }
  }

  const filterHrefs: Record<string, string> = { "": href({ d: sp.d ?? null, atleta: "" }) };
  for (const a of athletes ?? []) filterHrefs[a.id] = href({ d: sp.d ?? null, atleta: a.id });
  for (const g of groups) filterHrefs[`g:${g.id}`] = href({ d: sp.d ?? null, atleta: `g:${g.id}` });
  const navBtn =
    "inline-flex min-h-9 items-center rounded-lg border border-line bg-surface px-3 text-ink-2 transition hover:bg-sunken focus-visible:outline-2 focus-visible:outline-brand-strong";

  const today = ymd(localNow());
  const newDay = dayView ? days[0].key : days.some((d) => d.key === today) ? today : (days.find((d) => d.inMonth)?.key ?? days[0].key);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className={`${rajdhani.className} mr-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl`}>{label}</h1>
        <Link href={href({ d: prevD })} aria-label="Anterior" className={navBtn}>
          ←
        </Link>
        <Link href={href({ d: null })} className={`${navBtn} text-sm font-medium`}>
          Hoy
        </Link>
        <Link href={href({ d: nextD })} aria-label="Siguiente" className={navBtn}>
          →
        </Link>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          {staff && (athletes?.length ?? 0) > 0 && (
            <AthleteFilter athletes={athletes ?? []} groups={groups} value={athleteFilter} hrefFor={filterHrefs} />
          )}
          <div role="group" aria-label="Vista" className="flex rounded-lg border border-line bg-surface p-0.5 text-sm">
            {(
              [
                { v: "mes", text: "Mes" },
                { v: "semana", text: "Semana" },
                { v: "dia", text: "Día" },
              ] as const
            ).map((o) => (
              <Link
                key={o.text}
                href={href({ d: sp.d ?? null, vista: o.v })}
                aria-current={vistaNow === o.v ? "true" : undefined}
                className={`inline-flex min-h-8 items-center rounded-md px-3 transition ${
                  vistaNow === o.v ? "bg-ink font-medium text-white" : "text-ink-2 hover:text-ink"
                }`}
              >
                {o.text}
              </Link>
            ))}
          </div>
          {kinds.length > 0 && (
            <NewEventButton
              kinds={kinds}
              key={newDay}
              day={newDay}
              athletes={athletes ?? []}
              groups={groups}
              templates={templates}
              defaultAthleteId={athleteFilter || undefined}
            />
          )}
        </div>
      </div>

      {dayView ? (
        <DayView dayKey={days[0].key} events={list} plan={routineByDate[days[0].key]} />
      ) : (
      <CalendarMonth
        key={`${days[0].key}-${week}-${athleteFilter}`}
        days={days}
        events={list}
        canCreate={kinds.length > 0}
        kinds={kinds}
        athletes={athletes ?? []}
        groups={groups}
        templates={templates}
        defaultAthleteId={athleteFilter || undefined}
        tall={week}
        routineByDate={routineByDate}
        planAthleteId={can(profile, "plan", "edit") ? (planAthlete ?? undefined) : undefined}
      />
      )}

      {kinds.length > 0 && !dayView && (
        <p className="hidden text-xs text-ink-3 sm:block">
          Haz click en un día para crear un evento, o arrastra un evento para cambiarlo de día.
          {!planAthlete && can(profile, "plan") && " Para ver también el plan físico, elige un deportista arriba."}
        </p>
      )}

      {can(profile, "calendario", "edit") && templates.length > 0 && (
        <details className="rounded-xl border border-line bg-surface p-5">
          <summary className="cursor-pointer text-sm font-medium text-ink-3">Plantillas guardadas ({templates.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {templates.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0">
                <span className="text-ink-2">
                  {t.title}
                  {t.planned_minutes ? <span className="text-ink-3"> · {t.planned_minutes} min</span> : null}
                </span>
                <form action={deleteTemplate}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="text-xs text-bad-text hover:underline">quitar</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
