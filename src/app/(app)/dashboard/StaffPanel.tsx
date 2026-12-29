import { localNow } from "@/lib/date";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "@/lib/auth";
import { appliesToAthlete, daysUntil, hasDebrief, kindLabel } from "@/lib/events";
import { formAppliesTo, localYmd, type Form } from "@/lib/forms";
import { acwrTone, fmtMinutes, loadStats, type LogLite } from "@/lib/load";
import { assess, mergeDays, type Checkin, type Recovery } from "@/lib/response";
import { rajdhani } from "../fonts";
import PageHead from "../PageHead";
import WelcomeModal from "../WelcomeModal";
import { Card, CardHeader, Empty } from "../ui";
import { dotClass } from "../calendario/eventColors";
import PanelEditor from "./PanelEditor";
import { DEFAULT_WIDGETS, PANEL_WIDGETS, canUseWidget, isWidget, type WidgetId } from "./widgets";

type Ev = {
  id: string; kind: string; title: string; starts_at: string; ends_at: string | null; all_day: boolean | null;
  location: string | null; color: string | null; athlete_id: string | null; group_id?: string | null; priority?: string | null;
};
type Log = LogLite & { id: string; feeling: number | null; event_id: string | null; title: string | null; coach_seen_at: string | null };

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Todas las filas: Supabase entrega como máximo 1000 por consulta. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await page(from, from + 999);
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < 1000) return out;
  }
}

const VERDICT_CLS = { ok: "bg-ok-soft text-ok-text", warn: "bg-warn-soft text-warn-text", bad: "bg-bad-soft text-bad-text", none: "bg-sunken text-ink-2" };
const VERDICT_ORDER = { bad: 0, warn: 1, ok: 2, none: 3 };

/** Panel del coach: tarjetas que cada uno elige y ordena ("Editar panel"). */
export default async function StaffPanel({
  supabase,
  user,
  profile,
  welcome,
}: {
  supabase: SupabaseClient;
  user: { id: string };
  profile: Profile;
  welcome: boolean;
}) {
  const teamId = profile.team_id!;
  const now = localNow();
  const today = localYmd(now);
  const weekday = now.getDay();
  const d28 = localYmd(new Date(now.getTime() - 27 * 86400000));
  const in14 = localYmd(new Date(now.getTime() + 14 * 86400000));

  // las tablas nuevas pueden no existir todavía: sus consultas vuelven vacías
  const [prefs, team, athletesRes, eventsRes, logs, membersRes, groupsRes, formsRes, asgRes, respRes, painRes, unreadRes, checkins, recovery] = await Promise.all([
    supabase.from("panel_prefs").select("widgets").eq("profile_id", user.id).eq("team_id", teamId).maybeSingle(),
    supabase.from("teams").select("name").eq("id", teamId).maybeSingle(),
    supabase.from("athletes").select("id, full_name").eq("team_id", teamId).eq("active", true).order("full_name"),
    supabase
      .from("events")
      .select("*")
      .eq("team_id", teamId)
      .or(`starts_at.gte.${today}T00:00:00Z,ends_at.gte.${today}T00:00:00Z`)
      .order("starts_at")
      .limit(300),
    allRows<Log>((from, to) =>
      supabase
        .from("session_logs")
        .select("id, athlete_id, event_id, title, log_date, duration_min, rpe, feeling, coach_seen_at")
        .eq("team_id", teamId)
        .gte("log_date", d28)
        .order("id")
        .range(from, to),
    ),
    supabase.from("athlete_group_members").select("group_id, athlete_id"),
    supabase.from("athlete_groups").select("id, name").eq("team_id", teamId),
    supabase.from("forms").select("*").eq("team_id", teamId).eq("active", true),
    supabase.from("form_assignments").select("form_id, athlete_id"),
    supabase.from("form_responses").select("form_id, athlete_id").eq("team_id", teamId).eq("response_date", today),
    supabase.from("health_checkins").select("athlete_id, muscle_pain").eq("team_id", teamId).eq("checkin_date", today),
    supabase.from("event_comments").select("id, event_id, athlete_id").eq("team_id", teamId).eq("from_staff", false).is("read_at", null).neq("author_id", user.id).limit(50),
    allRows<Checkin & { athlete_id: string }>((from, to) =>
      supabase
        .from("health_checkins")
        .select("athlete_id, checkin_date, sleep_hours, sleep_quality, mood, soreness_overall")
        .eq("team_id", teamId)
        .gte("checkin_date", d28)
        .order("athlete_id")
        .order("checkin_date")
        .range(from, to),
    ),
    allRows<Recovery & { athlete_id: string }>((from, to) =>
      supabase
        .from("recovery_daily")
        .select("athlete_id, day, source, sleep_hours, sleep_score, hrv, resting_hr, recovery")
        .eq("team_id", teamId)
        .gte("day", d28)
        .order("athlete_id")
        .order("day")
        .order("source")
        .range(from, to),
    ),
  ]);

  const athletes = (athletesRes.data ?? []) as { id: string; full_name: string }[];
  const nameOf = new Map(athletes.map((a) => [a.id, a.full_name]));
  const events = (eventsRes.data ?? []) as Ev[];
  const members = (membersRes.data ?? []) as { group_id: string; athlete_id: string }[];
  const groupName = new Map(((groupsRes.data ?? []) as { id: string; name: string }[]).map((g) => [g.id, g.name]));
  const groupsOf = (athleteId: string) => new Set(members.filter((m) => m.athlete_id === athleteId).map((m) => m.group_id));
  const forWhom = (e: Ev) => (e.group_id ? (groupName.get(e.group_id) ?? "grupo") : e.athlete_id ? (nameOf.get(e.athlete_id) ?? "—") : "Equipo");
  const targeted = (e: Ev) => athletes.filter((a) => appliesToAthlete(e, a.id, groupsOf(a.id)));

  const saved = ((prefs.data?.widgets ?? []) as string[]).filter(isWidget);
  const widgets: WidgetId[] = (prefs.data ? saved : DEFAULT_WIDGETS).filter((id) => canUseWidget(profile, id));

  // ── datos derivados ──
  const dayOf = (e: Ev) => e.starts_at.slice(0, 10);
  const active = (e: Ev) => dayOf(e) <= today && (e.ends_at ?? e.starts_at).slice(0, 10) >= today;
  const todays = events.filter((e) => dayOf(e) === today && hasDebrief(e.kind));
  const upcoming = events.filter((e) => dayOf(e) > today && dayOf(e) <= in14 && e.kind !== "cycle").slice(0, 8);
  const nextComp = events.find((e) => e.kind === "regatta" && dayOf(e) >= today);
  const outs = events.filter((e) => (e.kind === "injury" || e.kind === "note") && active(e));
  const cycle = events.find((e) => e.kind === "cycle" && active(e));

  const stats = athletes.map((a) => ({ a, s: loadStats(logs.filter((l) => l.athlete_id === a.id), now) }));
  const mine = <T extends { athlete_id: string }>(rows: T[], id: string) => rows.filter((x) => x.athlete_id === id);
  const responses = athletes
    .map((a) => ({ a, ...assess({ logs: mine(logs, a.id), days: mergeDays(mine(checkins, a.id), mine(recovery, a.id)), today }) }))
    .sort((x, y) => VERDICT_ORDER[x.verdict.tone] - VERDICT_ORDER[y.verdict.tone]);
  const unseen = logs.filter((l) => !l.coach_seen_at).sort((x, y) => (x.log_date < y.log_date ? 1 : -1));
  const unread = (unreadRes.data ?? []) as { id: string; event_id: string; athlete_id: string }[];
  const threads = [...new Map(unread.map((c) => [`${c.event_id}:${c.athlete_id}`, c])).values()];

  const forms = (formsRes.data ?? []) as Form[];
  const assigned = new Set(((asgRes.data ?? []) as { form_id: string; athlete_id: string }[]).map((x) => `${x.form_id}:${x.athlete_id}`));
  const answered = new Set(((respRes.data ?? []) as { form_id: string; athlete_id: string }[]).map((x) => `${x.form_id}:${x.athlete_id}`));
  const formRows = forms
    .map((f) => {
      const due = athletes.filter((a) => formAppliesTo(f, a.id, weekday, assigned));
      return { f, due, done: due.filter((a) => answered.has(`${f.id}:${a.id}`)) };
    })
    .filter((r) => r.due.length > 0);

  const alerts: { text: string; href?: string }[] = [];
  for (const { a, s } of stats) {
    const href = `/equipos/${teamId}/${a.id}/carga`;
    if (s.acwr != null && s.acwr > 1.5) alerts.push({ text: `${a.full_name}: sobrecarga (agudo:crónico ${s.acwr.toFixed(2)})`, href });
    else if (s.monotony != null && s.monotony > 2.5 && s.sessions >= 4) alerts.push({ text: `${a.full_name}: monotonía alta (${s.monotony.toFixed(1)})`, href });
  }
  for (const p of (painRes.data ?? []) as { athlete_id: string; muscle_pain: Record<string, number> | null }[]) {
    if (Math.max(0, ...Object.values(p.muscle_pain ?? {})) >= 3) {
      alerts.push({ text: `${nameOf.get(p.athlete_id) ?? "—"}: dolor fuerte reportado hoy`, href: `/equipos/${teamId}/${p.athlete_id}/salud` });
    }
  }
  for (const e of outs.filter((x) => x.kind === "injury")) alerts.push({ text: `${forWhom(e)}: ${e.title}`, href: `/calendario/${e.id}` });

  const row = "flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-t border-line py-2.5 text-sm first:border-0 first:pt-0";
  const more = (href: string, label: string) => (
    <Link href={href} className="text-sm text-brand-text hover:underline">
      {label} →
    </Link>
  );

  const render: Record<WidgetId, () => React.ReactNode> = {
    alertas: () =>
      alerts.length ? (
        <Card key="alertas" className="border-bad/30 bg-bad-soft lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-bad-text">Alertas</p>
          <ul className="mt-2 space-y-1 text-sm text-bad-text">
            {alerts.map((a, i) => (
              <li key={i}>
                ⚠ {a.href ? <Link href={a.href} className="hover:underline">{a.text}</Link> : a.text}
              </li>
            ))}
          </ul>
        </Card>
      ) : null,

    respuesta: () => (
      <Card key="respuesta" className="lg:col-span-2">
        <CardHeader title="Cómo llega cada deportista" hint="Carga, sueño, dolor, ánimo y reloj de los últimos 7 días. Primero, a quién mirar." />
        {!athletes.length ? (
          <Empty title="Todavía no hay deportistas." />
        ) : (
          <ul>
            {responses.map(({ a, verdict, signals }) => (
              <li key={a.id} className={row}>
                <Link href={`/equipos/${teamId}/${a.id}/carga`} className="min-w-0 flex-1 truncate font-medium text-ink hover:underline">
                  {a.full_name}
                </Link>
                <span className="order-last w-full text-xs text-ink-3 sm:order-none sm:w-auto">
                  {signals
                    .filter((s) => s.tone !== "ok")
                    .slice(0, 3)
                    .map((s) => `${s.label}: ${s.value}`)
                    .join(" · ")}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${VERDICT_CLS[verdict.tone]}`}>{verdict.label}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    ),

    competencia: () => {
      if (!nextComp) return null;
      const d = daysUntil(nextComp.starts_at, now);
      return (
        <Card key="competencia" className="border-brand/30 bg-brand-soft">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-text">Próxima competencia</p>
          <div className="mt-2 flex items-end gap-4">
            <p className={`${rajdhani.className} text-5xl font-bold leading-none tabular-nums text-brand-text`}>{d}</p>
            <div className="min-w-0 pb-0.5">
              <p className="text-sm text-ink-2">{d === 0 ? "¡Es hoy!" : d === 1 ? "día" : "días"}</p>
              <Link href={`/calendario/${nextComp.id}`} className="block truncate font-semibold text-ink hover:underline">
                {nextComp.title}
              </Link>
              <p className="truncate text-xs capitalize text-ink-3">
                {fmtDay(nextComp.starts_at)}
                {nextComp.location ? ` · ${nextComp.location}` : ""}
                {nextComp.priority ? ` · prioridad ${nextComp.priority}` : ""}
              </p>
            </div>
          </div>
          {cycle && <p className="mt-3 border-t border-brand/20 pt-2 text-xs text-ink-2">Ciclo actual: <span className="font-medium">{cycle.title}</span></p>}
        </Card>
      );
    },

    hoy: () => (
      <Card key="hoy">
        <CardHeader title="Hoy" hint={now.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })} action={more("/calendario?vista=semana", "Semana")} />
        {!todays.length ? (
          <Empty title="Nada planificado para hoy." />
        ) : (
          <ul>
            {todays.map((e) => {
              const who = targeted(e);
              const done = who.filter((a) => logs.some((l) => l.event_id === e.id && l.athlete_id === a.id)).length;
              return (
                <li key={e.id} className={row}>
                  <span className={`h-2 w-2 shrink-0 self-center rounded-full ${dotClass(e.color, e.kind)}`} />
                  <Link href={`/calendario/${e.id}`} className="min-w-0 flex-1 truncate font-medium text-ink hover:underline">
                    {!e.all_day && <span className="mr-1.5 font-normal text-ink-3">{e.starts_at.slice(11, 16)}</span>}
                    {e.title}
                  </Link>
                  <span className="text-xs text-ink-3">{forWhom(e)}</span>
                  <span className={`text-xs tabular-nums ${done === who.length && who.length ? "text-ok-text" : "text-ink-2"}`}>
                    {done}/{who.length} hecho
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    ),

    revisar: () => (
      <Card key="revisar">
        <CardHeader title="Por revisar" hint="Sesiones que registraron tus deportistas y comentarios nuevos" />
        {!unseen.length && !threads.length ? (
          <Empty title="Estás al día. 🙌" />
        ) : (
          <ul>
            {threads.slice(0, 5).map((c) => (
              <li key={c.id} className={row}>
                <span aria-hidden>💬</span>
                <Link href={`/calendario/${c.event_id}?atleta=${c.athlete_id}`} className="min-w-0 flex-1 truncate font-medium text-brand-text hover:underline">
                  Comentario nuevo de {nameOf.get(c.athlete_id) ?? "un deportista"}
                </Link>
              </li>
            ))}
            {unseen.slice(0, 6).map((l) => (
              <li key={l.id} className={row}>
                <Link
                  href={l.event_id ? `/calendario/${l.event_id}?atleta=${l.athlete_id}` : `/equipos/${teamId}/${l.athlete_id}/carga`}
                  className="min-w-0 flex-1 truncate hover:underline"
                >
                  <span className="font-medium text-ink">{nameOf.get(l.athlete_id) ?? "—"}</span>
                  <span className="text-ink-2"> · {l.title ?? "Sesión"}</span>
                </Link>
                <span className="text-xs text-ink-3">
                  {l.duration_min ? fmtMinutes(l.duration_min) : ""} · RPE {l.rpe ?? "—"}
                </span>
              </li>
            ))}
            {unseen.length > 6 && <li className="pt-2 text-xs text-ink-3">y {unseen.length - 6} más</li>}
          </ul>
        )}
      </Card>
    ),

    formularios: () => (
      <Card key="formularios">
        <CardHeader title="Formularios de hoy" action={more("/formularios", "Ver respuestas")} />
        {!formRows.length ? (
          <Empty title="Hoy no hay formularios asignados." />
        ) : (
          <ul>
            {formRows.map(({ f, due, done }) => {
              const pct = Math.round((done.length / due.length) * 100);
              const missing = due.filter((a) => !done.includes(a));
              return (
                <li key={f.id} className="border-t border-line py-2.5 text-sm first:border-0 first:pt-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-ink">{f.title}</span>
                    <span className="tabular-nums text-ink-2">
                      {done.length}/{due.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div className={`h-full rounded-full ${pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                  </div>
                  {missing.length > 0 && missing.length <= 6 && (
                    <p className="mt-1 truncate text-xs text-ink-3">Falta: {missing.map((a) => a.full_name.split(" ")[0]).join(", ")}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    ),

    bajas: () => (
      <Card key="bajas">
        <CardHeader title="Lesiones y notas activas" hint="Quién no está al 100 % hoy" />
        {!outs.length ? (
          <Empty title="Todos disponibles." />
        ) : (
          <ul>
            {outs.map((e) => (
              <li key={e.id} className={row}>
                <span className={`h-2 w-2 shrink-0 self-center rounded-full ${dotClass(e.color, e.kind)}`} />
                <Link href={`/calendario/${e.id}`} className="min-w-0 flex-1 truncate hover:underline">
                  <span className="font-medium text-ink">{forWhom(e)}</span>
                  <span className="text-ink-2"> · {e.title}</span>
                </Link>
                <span className="text-xs text-ink-3">
                  {kindLabel(e.kind)}
                  {e.ends_at ? ` · hasta ${fmtDay(e.ends_at)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    ),

    carga: () => (
      <Card key="carga" className="lg:col-span-2">
        <CardHeader title="Carga del equipo" hint="Últimos 7 días · carga = RPE × minutos de cada sesión" />
        {!stats.some((x) => x.s.week > 0 || x.s.chronic > 0) ? (
          <Empty
            title="Todavía no hay sesiones registradas."
            hint="Cuando tus deportistas respondan “¿Cómo te fue?” después de cada entrenamiento, aquí verás su carga."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-ink-3">
                <tr>
                  <th className="py-1 font-medium">Deportista</th>
                  <th className="font-medium">Sesiones</th>
                  <th className="font-medium">Tiempo</th>
                  <th className="text-right font-medium">Carga</th>
                  <th className="pl-4 font-medium">Agudo:crónico</th>
                  <th className="font-medium">Monotonía</th>
                </tr>
              </thead>
              <tbody>
                {stats.map(({ a, s }) => {
                  const t = acwrTone(s.acwr);
                  return (
                    <tr key={a.id} className="border-t border-line">
                      <td className="py-2">
                        <Link href={`/equipos/${teamId}/${a.id}/carga`} className="font-medium hover:text-brand-text hover:underline">
                          {a.full_name}
                        </Link>
                      </td>
                      <td className="tabular-nums text-ink-2">{s.sessions || "—"}</td>
                      <td className="text-ink-2">{s.minutes ? fmtMinutes(s.minutes) : "—"}</td>
                      <td className="text-right font-semibold tabular-nums">{Math.round(s.week) || "—"}</td>
                      <td className={`pl-4 tabular-nums ${t.cls}`}>
                        {s.acwr != null ? (
                          <>
                            <span className="font-semibold">{s.acwr.toFixed(2)}</span> <span className="text-xs">{t.label}</span>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className={`tabular-nums ${s.monotony != null && s.monotony > 2 ? "text-warn-text" : "text-ink-2"}`}>
                        {s.monotony != null ? s.monotony.toFixed(1) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    ),

    proximos: () => (
      <Card key="proximos" className="lg:col-span-2">
        <CardHeader title="Próximos eventos" hint="Siguientes 14 días" action={more("/calendario", "Calendario")} />
        {!upcoming.length ? (
          <Empty title="Nada programado." action={<Link href="/calendario" className="text-sm text-brand-text hover:underline">Planificar</Link>} />
        ) : (
          <ul>
            {upcoming.map((e) => (
              <li key={e.id} className={row}>
                <span className="w-24 shrink-0 text-xs capitalize text-ink-3">{fmtDay(e.starts_at)}</span>
                <span className={`h-2 w-2 shrink-0 self-center rounded-full ${dotClass(e.color, e.kind)}`} />
                <Link href={`/calendario/${e.id}`} className="min-w-0 flex-1 truncate font-medium text-ink hover:underline">
                  {e.title}
                </Link>
                <span className="text-xs text-ink-3">
                  {kindLabel(e.kind)} · {forWhom(e)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    ),
  };

  const cards = widgets.map((id) => render[id]()).filter(Boolean);

  return (
    <div className="max-w-6xl space-y-5">
      <WelcomeModal show={welcome} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHead eyebrow={team.data?.name ?? "Tu equipo"} title="Panel" />
        <div className="mb-6 flex flex-1 justify-end">
          <PanelEditor current={widgets} available={PANEL_WIDGETS.map((w) => w.id).filter((id) => canUseWidget(profile, id))} />
        </div>
      </div>
      {cards.length ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 [&>*]:min-w-0">{cards}</div>
      ) : (
        <Card>
          <Empty title="Tu panel está vacío." hint="Usa “Editar panel” para elegir qué quieres ver, o entra a Equipos para ver a cada deportista." />
        </Card>
      )}
    </div>
  );
}
