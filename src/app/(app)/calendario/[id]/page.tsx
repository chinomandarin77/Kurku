import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";
import { can, eventArea } from "@/lib/staff-access";
import { PRIORITIES, appliesToAthlete, daysUntil, hasDebrief, isRangeKind, isUuid, kindLabel, kindsFor } from "@/lib/events";
import { FEELING, fmtMinutes, sessionLoad } from "@/lib/load";
import { rajdhani } from "../../fonts";
import { Card, CardHeader, Badge } from "../../ui";
import { PLAN_LABEL } from "../planTypes";
import { dotClass } from "../eventColors";
import { deleteEvent, markSeen, saveAsTemplate } from "../actions";
import DebriefForm, { type LogRow } from "../DebriefForm";
import CommentThread, { type CommentRow } from "../CommentThread";
import { EditEventForm, ReplicateForm, type EventFull } from "../EventTools";

type EventDetail = EventFull & { plan_items: { label: string }[] | null; team_id: string };
type Log = LogRow & { athlete_id: string };
type Comment = CommentRow & { athlete_id: string; read_at: string | null; from_staff: boolean | null };

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ atleta?: string; plantilla?: string; volver?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, user, profile } = await requireUser();
  const staff = isStaff(profile);
  const answers = can(profile, "calendario", "edit"); // comenta y marca sesiones como vistas

  const { data: event } = await supabase.from("events").select("*").eq("id", id).maybeSingle<EventDetail>();
  if (!event) notFound();
  const canEdit = can(profile, eventArea(event.kind), "edit");

  const back = sp.volver && /^\/(equipos\/|calendario|mensajes$|sesiones$|dashboard$)/.test(sp.volver) ? sp.volver : "/calendario";
  const debrief = hasDebrief(event.kind);

  // deportistas del equipo, grupos, sesiones registradas y comentarios (las tablas
  // nuevas pueden no existir todavía: en ese caso vuelven vacías)
  const [{ data: athleteRows }, { data: groupRows }, { data: memberRows }, { data: logRows }, { data: commentRows }] = await Promise.all([
    supabase.from("athletes").select("id, full_name, profile_id, active").eq("team_id", event.team_id).order("full_name"),
    supabase.from("athlete_groups").select("id, name").order("name"),
    supabase.from("athlete_group_members").select("group_id, athlete_id"),
    supabase.from("session_logs").select("id, athlete_id, duration_min, rpe, feeling, notes, coach_seen_at").eq("event_id", id),
    supabase.from("event_comments").select("id, athlete_id, author_id, body, created_at, read_at, from_staff").eq("event_id", id).order("created_at"),
  ]);
  const athletes = (athleteRows ?? []) as { id: string; full_name: string; profile_id: string | null; active: boolean }[];
  const groups = (groupRows ?? []) as { id: string; name: string }[];
  const members = (memberRows ?? []) as { group_id: string; athlete_id: string }[];
  const logs = (logRows ?? []) as Log[];
  const comments = (commentRows ?? []) as Comment[];
  const groupsOf = (athleteId: string) => new Set(members.filter((m) => m.athlete_id === athleteId).map((m) => m.group_id));

  const targetName = event.group_id
    ? (groups.find((g) => g.id === event.group_id)?.name ?? "un grupo")
    : event.athlete_id
      ? (athletes.find((a) => a.id === event.athlete_id)?.full_name ?? "un deportista")
      : "todo el equipo";

  const me = athletes.find((a) => a.profile_id === user.id);
  const mineApplies = !!me && appliesToAthlete(event, me.id, groupsOf(me.id));
  const targeted = athletes.filter((a) => a.active && appliesToAthlete(event, a.id, groupsOf(a.id)));

  // hilo abierto: el del deportista (si lo es) o el elegido por el coach
  const threadAthlete = staff ? (targeted.find((a) => a.id === sp.atleta) ?? (targeted.length === 1 ? targeted[0] : null)) : mineApplies ? me! : null;
  const thread = threadAthlete ? comments.filter((c) => c.athlete_id === threadAthlete.id) : [];
  // sin leer = lo que escribió el otro lado (el staff lee al deportista y al revés)
  const unreadForMe = (c: Comment) => !c.read_at && c.author_id !== user.id && !!c.from_staff !== staff;
  if (threadAthlete && thread.some(unreadForMe)) {
    await supabase.rpc("mark_event_thread_read", { p_event_id: id, p_athlete_id: threadAthlete.id });
  }

  const date = new Date(event.starts_at);
  const fmtDate = (d: Date) =>
    d.toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const range = isRangeKind(event.kind) && event.ends_at && event.ends_at.slice(0, 10) !== event.starts_at.slice(0, 10);
  const until = daysUntil(event.starts_at);
  const opts = {
    athletes: athletes.filter((a) => a.active).map((a) => ({ id: a.id, name: a.full_name })),
    groups,
  };
  const doneCount = targeted.filter((a) => logs.some((l) => l.athlete_id === a.id)).length;
  const myLog = me ? logs.find((l) => l.athlete_id === me.id) : undefined;

  return (
    <div className="max-w-4xl space-y-5">
      <Link href={back} className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-brand-text">
        ← Volver
      </Link>

      {sp.plantilla && <p className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok-text">Guardado como plantilla: ya aparece al crear un evento.</p>}

      <Card className="sm:p-8">
        <div className={`mb-4 h-1.5 w-16 rounded-full ${dotClass(event.color, event.kind)}`} />
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={event.kind === "regatta" ? "brand" : event.kind === "injury" ? "bad" : "info"}>{kindLabel(event.kind)}</Badge>
          {event.plan_type && <Badge>{PLAN_LABEL[event.plan_type] ?? event.plan_type}</Badge>}
          {event.priority && event.priority in PRIORITIES && (
            <Badge tone="warn">
              {event.priority} · {PRIORITIES[event.priority as keyof typeof PRIORITIES]}
            </Badge>
          )}
          <span className="text-xs text-ink-3">para {targetName}</span>
        </div>

        <h1 className={`${rajdhani.className} mt-3 text-3xl font-bold leading-tight sm:text-4xl`}>{event.title}</h1>

        <p className="mt-2 text-sm text-ink-2 first-letter:uppercase">
          {fmtDate(date)}
          {range && <> → {fmtDate(new Date(event.ends_at!))}</>}
          {!event.all_day && <> · {date.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</>}
          {event.planned_minutes ? <> · {fmtMinutes(event.planned_minutes)}</> : null}
          {event.location && <> · {event.location}</>}
        </p>

        {event.kind === "regatta" && until >= 0 && (
          <p className="mt-3 inline-block rounded-lg bg-brand-soft px-3 py-1.5 text-sm font-semibold text-brand-text">
            {until === 0 ? "¡Es hoy!" : until === 1 ? "Falta 1 día" : `Faltan ${until} días`}
          </p>
        )}
        {event.result && (
          <p className="mt-3 text-sm">
            <span className="font-semibold">Resultado:</span> {event.result}
          </p>
        )}

        {event.description && <p className="mt-4 whitespace-pre-wrap text-sm text-ink-2">{event.description}</p>}

        {event.plan_items && event.plan_items.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-text">Detalle de la sesión</p>
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {event.plan_items.map((item, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-6 shrink-0 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* ── Deportista: cómo le fue + comentarios con el coach ── */}
      {!staff && mineApplies && me && (
        <>
          {debrief && (
            <Card>
              <CardHeader
                title={myLog ? "Tu sesión" : "¿Cómo te fue?"}
                hint={myLog?.coach_seen_at ? "Tu coach ya la vio ✓" : "Toma 20 segundos y le sirve a tu coach para ajustar la carga."}
              />
              <DebriefForm eventId={id} existing={myLog ?? null} defaultMinutes={event.planned_minutes ?? null} />
            </Card>
          )}
          <Card>
            <CardHeader title="Comentarios con tu coach" hint="Pregunta antes de la sesión o cuéntale cómo salió." />
            <CommentThread eventId={id} athleteId={me.id} meId={user.id} athleteProfileId={me.profile_id} athleteName={me.full_name} comments={thread} />
          </Card>
        </>
      )}

      {/* ── Staff: quién la hizo, hilos y herramientas ── */}
      {staff && (
        <>
          {(debrief || comments.length > 0) && can(profile, "calendario") && (
            <Card>
              <CardHeader
                title="Deportistas"
                hint={debrief ? `${doneCount} de ${targeted.length} registraron la sesión` : undefined}
              />
              <ul className="divide-y divide-line">
                {targeted.map((a) => {
                  const log = logs.find((l) => l.athlete_id === a.id);
                  const unread = comments.filter((c) => c.athlete_id === a.id && unreadForMe(c)).length;
                  const total = comments.filter((c) => c.athlete_id === a.id).length;
                  const open = threadAthlete?.id === a.id;
                  return (
                    <li key={a.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <span className="min-w-[140px] font-medium text-ink">{a.full_name}</span>
                        {log ? (
                          <span className="text-ink-2">
                            {log.duration_min ? fmtMinutes(log.duration_min) : "—"} · RPE {log.rpe ?? "—"} · carga{" "}
                            <span className="font-semibold tabular-nums">{sessionLoad(log)}</span>
                            {log.feeling ? ` · ${FEELING[log.feeling]}` : ""}
                          </span>
                        ) : debrief ? (
                          <span className="text-warn-text">{until > 0 ? "Aún no toca" : "Sin registrar"}</span>
                        ) : null}
                        <span className="ml-auto flex items-center gap-3">
                          {log &&
                            (log.coach_seen_at ? (
                              <span className="text-xs text-ok-text">Vista ✓</span>
                            ) : answers && (
                              <form action={markSeen}>
                                <input type="hidden" name="id" value={log.id} />
                                <button className="rounded-lg border border-line px-2.5 py-1 text-xs font-semibold text-ink-2 hover:border-ok hover:text-ok-text">
                                  Marcar vista
                                </button>
                              </form>
                            ))}
                          {(answers || total > 0) && <Link
                            href={`/calendario/${id}?atleta=${a.id}${sp.volver ? `&volver=${encodeURIComponent(sp.volver)}` : ""}`}
                            scroll={false}
                            className={`text-xs hover:underline ${unread ? "font-semibold text-brand-text" : "text-ink-3"}`}
                          >
                            💬 {unread ? `${unread} nuevo${unread === 1 ? "" : "s"}` : total || "Comentar"}
                          </Link>}
                        </span>
                      </div>
                      {log?.notes && <p className="mt-1 text-sm text-ink-2">“{log.notes}”</p>}
                      {open && (
                        <div className="mt-3 rounded-xl border border-line bg-canvas p-3">
                          <CommentThread eventId={id} athleteId={a.id} meId={user.id} athleteProfileId={a.profile_id} athleteName={a.full_name} comments={thread} readOnly={!answers} />
                        </div>
                      )}
                    </li>
                  );
                })}
                {!targeted.length && <li className="py-3 text-sm text-ink-3">No hay deportistas en este evento.</li>}
              </ul>
            </Card>
          )}

          {canEdit && <>
          <Card>
            <details>
              <summary className={`${rajdhani.className} cursor-pointer text-lg font-bold`}>Editar</summary>
              <div className="mt-4">
                <EditEventForm event={event} athletes={opts.athletes} groups={opts.groups} kinds={kindsFor(profile)} />
              </div>
            </details>
          </Card>

          <Card>
            <details>
              <summary className={`${rajdhani.className} cursor-pointer text-lg font-bold`}>Copiar o repetir</summary>
              <p className="mb-3 mt-1 text-sm text-ink-3">Asígnalo a otros deportistas o grupos, muévelo a otra fecha o repítelo cada semana.</p>
              <ReplicateForm eventId={id} athletes={opts.athletes} groups={opts.groups} />
            </details>
          </Card>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            {answers && <form action={saveAsTemplate}>
              <input type="hidden" name="id" value={id} />
              <button className="text-brand-text hover:underline">Guardar como plantilla</button>
            </form>}
            <form action={deleteEvent}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="volver" value={back} />
              <button className="text-bad-text hover:underline">Eliminar evento</button>
            </form>
          </div>
          </>}
        </>
      )}
    </div>
  );
}
