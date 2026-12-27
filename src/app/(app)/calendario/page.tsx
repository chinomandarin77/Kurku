import { localNow } from "@/lib/date";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireUser, isStaff } from "@/lib/auth";
import { rajdhani } from "../fonts";
import PageHead from "../PageHead";
import CalendarMonth from "./CalendarMonth";
import DayView from "./DayView";
import AthleteFilter from "./AthleteFilter";
import type { EventLite, EventTemplate } from "./EventDialog";
import { deleteTemplate } from "./actions";

async function delEvent(formData: FormData) {
  "use server";
  const { supabase, profile } = await requireUser();
  if (!isStaff(profile)) throw new Error("Solo staff.");
  await supabase.from("events").delete().eq("id", String(formData.get("id")));
  revalidatePath("/calendario");
}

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

  const [{ data: events }, { data: athletes }, { data: groupRows }, { data: memberRows }, { data: me }] = await Promise.all([
    supabase.from("events").select("*").order("starts_at"),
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
  }));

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
    label = `Semana del ${f(start)} al ${f(end)}`;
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
  const filterHrefs: Record<string, string> = { "": href({ d: sp.d ?? null, atleta: "" }) };
  for (const a of athletes ?? []) filterHrefs[a.id] = href({ d: sp.d ?? null, atleta: a.id });
  for (const g of groups) filterHrefs[`g:${g.id}`] = href({ d: sp.d ?? null, atleta: `g:${g.id}` });
  const navBtn =
    "rounded-lg border border-line px-2.5 py-1.5 text-ink-2 transition hover:bg-sunken focus-visible:outline-2 focus-visible:outline-brand-strong";

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Regatas · Entrenos" title="Calendario" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={`${rajdhani.className} text-xl font-bold tracking-tight`}>{label}</h2>
          {staff && (
            <p className="text-xs text-ink-3">
              Haz click en un día, o arrastra sobre varios días, para crear un evento.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
                className={`rounded-md px-3 py-1 transition ${
                  vistaNow === o.v ? "bg-brand-strong font-medium text-white" : "text-ink-2 hover:text-ink"
                }`}
              >
                {o.text}
              </Link>
            ))}
          </div>
          <Link href={href({ d: prevD })} aria-label="Anterior" className={navBtn}>
            ←
          </Link>
          <Link href={href({ d: null })} className={`${navBtn} text-sm font-medium`}>
            Hoy
          </Link>
          <Link href={href({ d: nextD })} aria-label="Siguiente" className={navBtn}>
            →
          </Link>
        </div>
      </div>

      {dayView ? (
        <DayView dayKey={days[0].key} events={list} />
      ) : (
      <CalendarMonth
        key={`${days[0].key}-${week}-${athleteFilter}`}
        days={days}
        events={list}
        canCreate={staff}
        athletes={athletes ?? []}
        groups={groups}
        templates={templates}
        defaultAthleteId={athleteFilter || undefined}
        tall={week}
      />
      )}

      {staff && templates.length > 0 && (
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

      {staff && (
        <details className="rounded-xl border border-line bg-surface p-5">
          <summary className="cursor-pointer text-sm font-medium text-ink-3">Borrar eventos</summary>
          <ul className="mt-3 space-y-2 text-sm">
            {list.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0"
              >
                <span className="text-ink-2">
                  {e.starts_at.slice(0, 10)} · {e.title}
                </span>
                <form action={delEvent}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="text-xs text-bad-text hover:underline">borrar</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
