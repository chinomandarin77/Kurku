"use client";

import Link from "next/link";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import EventDialog, { type EventLite, type EventTemplate } from "./EventDialog";
import { PLAN_LABEL } from "./planTypes";
import { chipClass, dotClass } from "./eventColors";
import { moveEvent } from "./actions";
import { movePlanDay } from "../rutina-lib/actions";
import { isRangeKind, type EventKind } from "@/lib/events";
import { fmtDay, shiftYmd } from "@/lib/plan";

type Day = { key: string; num: number; inMonth: boolean; isToday: boolean };

/** Plan físico del atleta para una fecha. */
export type RoutineDayChip = { label: string; href: string };

const MAX_CHIPS = 4;
const MAX_CHIPS_TALL = 12;
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

type Move = { type: "event"; id: string; title: string; days: number } | { type: "plan"; title: string; from: string; to: string };
type Drag = { type: "event"; e: EventLite; grabbed: string } | { type: "plan"; from: string; label: string };
type State = { events: EventLite[]; plan: Record<string, RoutineDayChip> };

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const shiftIso = (iso: string, days: number) => shiftYmd(iso.slice(0, 10), days) + iso.slice(10);

function applyMove(s: State, m: Move): State {
  if (m.type === "plan") {
    const plan = { ...s.plan };
    const a = plan[m.from];
    const b = plan[m.to];
    delete plan[m.from];
    delete plan[m.to];
    if (a) plan[m.to] = a;
    if (b) plan[m.from] = b;
    return { ...s, plan };
  }
  return {
    ...s,
    events: s.events.map((e) =>
      e.id === m.id ? { ...e, starts_at: shiftIso(e.starts_at, m.days), ends_at: e.ends_at ? shiftIso(e.ends_at, m.days) : e.ends_at } : e,
    ),
  };
}

export default function CalendarMonth({
  days,
  events: savedEvents,
  canCreate,
  athletes,
  groups,
  templates,
  defaultAthleteId,
  routineByDate,
  planAthleteId,
  kinds,
  tall = false,
}: {
  days: Day[];
  events: EventLite[];
  /** staff: crea eventos y los mueve arrastrando */
  canCreate: boolean;
  athletes: { id: string; full_name: string }[];
  groups?: { id: string; name: string }[];
  templates?: EventTemplate[];
  /** "Para" preseleccionado: id de deportista o "g:<id>" de grupo */
  defaultAthleteId?: string;
  /** muestra el plan físico en cada casilla */
  routineByDate?: Record<string, RoutineDayChip>;
  /** deportista dueño de ese plan: el staff puede arrastrarlo a otro día */
  planAthleteId?: string;
  /** tipos de evento que puede crear y mover (según sus permisos); por defecto, todos */
  kinds?: EventKind[];
  /** vista semana: casillas altas y más eventos por día */
  tall?: boolean;
}) {
  const maxChips = tall ? MAX_CHIPS_TALL : MAX_CHIPS;
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const dragging = anchor !== null;
  const lastAnchor = useRef<string | null>(null);
  const handledByPointer = useRef(false);

  // ── mover arrastrando ──
  const [{ events, plan }, optimistic] = useOptimistic<State, Move>({ events: savedEvents, plan: routineByDate ?? {} }, applyMove);
  const [, startMove] = useTransition();
  const drag = useRef<Drag | null>(null);
  const [dropDay, setDropDay] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; undo?: Move } | null>(null);

  function run(m: Move, isUndo = false) {
    setNotice(null);
    startMove(async () => {
      optimistic(m);
      const r = m.type === "event" ? await moveEvent(m.id, m.days) : await movePlanDay(planAthleteId!, m.from, m.to);
      if (r.error) return setNotice({ text: r.error });
      if (isUndo) return setNotice({ text: "Deshecho." });
      const undo: Move = m.type === "event" ? { ...m, days: -m.days } : { ...m, from: m.to, to: m.from };
      setNotice({ text: `“${m.title}” se movió.`, undo });
    });
  }

  function drop(key: string) {
    const d = drag.current;
    drag.current = null;
    setDropDay(null);
    if (!d) return;
    if (d.type === "plan") {
      if (d.from !== key) run({ type: "plan", title: d.label, from: d.from, to: key });
      return;
    }
    const n = dayDiff(d.grabbed, key);
    if (n) run({ type: "event", id: d.e.id, title: d.e.title, days: n });
  }

  const dragProps = (d: Drag, on: boolean) =>
    on
      ? {
          draggable: true,
          onDragStart: (ev: React.DragEvent) => {
            ev.dataTransfer.effectAllowed = "move";
            ev.dataTransfer.setData("text/plain", d.type === "event" ? d.e.title : d.label);
            drag.current = d;
          },
          onDragEnd: () => {
            drag.current = null;
            setDropDay(null);
          },
        }
      : { draggable: false };
  // las sesiones libres (log:…) no son eventos: no se mueven
  const canMove = (e: EventLite) => canCreate && !e.id.startsWith("log:") && (!kinds || kinds.includes(e.kind as EventKind));

  // ── elegir días para crear ──
  const sel = useMemo(() => {
    if (!anchor || !hover) return null;
    return anchor <= hover ? { from: anchor, to: hover } : { from: hover, to: anchor };
  }, [anchor, hover]);

  useEffect(() => {
    if (!dragging) return;
    const up = () => {
      if (sel) {
        lastAnchor.current = anchor;
        setRange(sel);
      }
      setAnchor(null);
      setHover(null);
    };
    const release = () => setTimeout(() => (handledByPointer.current = false), 0);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointerup", release);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointerup", release);
    };
  }, [dragging, sel, anchor]);

  // eventos de un día (chips) y eventos con rango: notas, lesiones, ciclos (franjas)
  const { byDay, bandsByDay } = useMemo(() => {
    const m = new Map<string, EventLite[]>();
    const bands = new Map<string, { e: EventLite; first: boolean }[]>();
    const first = days[0]?.key ?? "";
    for (const e of [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
      const k = e.starts_at.slice(0, 10);
      if (isRangeKind(e.kind)) {
        const end = (e.ends_at ?? e.starts_at).slice(0, 10);
        for (const d of days) {
          if (d.key < k || d.key > end) continue;
          if (!bands.has(d.key)) bands.set(d.key, []);
          // el título se escribe el primer día, y otra vez cada lunes
          const monday = new Date(`${d.key}T12:00:00`).getDay() === 1;
          bands.get(d.key)!.push({ e, first: d.key === k || d.key === first || monday });
        }
        continue;
      }
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(e);
    }
    return { byDay: m, bandsByDay: bands };
  }, [events, days]);

  function onPointerDown(e: React.PointerEvent, key: string) {
    if (!canCreate || e.button !== 0 || e.pointerType === "touch") return;
    handledByPointer.current = true;
    const from = e.shiftKey && lastAnchor.current ? lastAnchor.current : key;
    setAnchor(from);
    setHover(key);
  }

  // táctil y teclado (Enter): un solo día; en el diálogo se amplía con "Hasta"
  function onClick(key: string) {
    if (handledByPointer.current) {
      handledByPointer.current = false;
      return;
    }
    if (canCreate) setRange({ from: key, to: key });
  }

  return (
    <>
      {notice && (
        <p role="status" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-info-soft px-3 py-2 text-sm text-info-text">
          {notice.text}
          {notice.undo && (
            <button type="button" className="font-semibold underline" onClick={() => run(notice.undo!, true)}>
              Deshacer
            </button>
          )}
        </p>
      )}

      <PhoneCalendar days={days} byDay={byDay} bandsByDay={bandsByDay} plan={plan} tall={tall} />

      <div className="cal-fade hidden overflow-hidden rounded-xl border border-line bg-surface sm:block">
        <div className="grid grid-cols-7 border-b border-line text-center text-xs font-medium text-ink-3">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid select-none grid-cols-7 gap-px bg-line text-sm">
          {days.map((d) => {
            const dayEvents = byDay.get(d.key) ?? [];
            const routine = plan[d.key];
            const selected = (sel && d.key >= sel.from && d.key <= sel.to) || dropDay === d.key;
            return (
              <div
                key={d.key}
                data-day={d.key}
                onPointerDown={(e) => onPointerDown(e, d.key)}
                onPointerEnter={() => dragging && setHover(d.key)}
                onDragOver={(e) => {
                  if (!drag.current) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropDay !== d.key) setDropDay(d.key);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(d.key);
                }}
                className={`relative flex min-w-0 flex-col p-1.5 transition-colors duration-100 ${tall ? "min-h-[360px]" : "min-h-[116px]"} ${
                  selected ? "bg-brand-soft ring-1 ring-inset ring-brand" : d.inMonth ? "bg-surface" : "bg-sunken"
                } ${canCreate && !selected ? "hover:bg-sunken" : ""}`}
              >
                {canCreate && (
                  <button
                    type="button"
                    onClick={() => onClick(d.key)}
                    aria-label={`Crear evento el ${d.key}`}
                    className="absolute inset-0 cursor-cell focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-strong"
                  />
                )}
                <span
                  className={`pointer-events-none relative self-start text-xs ${
                    d.isToday ? "rounded-full bg-brand-strong px-1.5 py-0.5 font-semibold text-white" : d.inMonth ? "px-1 text-ink-2" : "px-1 text-ink-3"
                  }`}
                >
                  {d.num}
                </span>
                {(bandsByDay.get(d.key) ?? []).map(({ e, first }) => (
                  <Link
                    key={e.id}
                    href={e.href ?? `/calendario/${e.id}`}
                    onPointerDown={(ev) => ev.stopPropagation()}
                    {...dragProps({ type: "event", e, grabbed: d.key }, canMove(e))}
                    title={e.title}
                    className={`pointer-events-auto relative -mx-1.5 mt-1 block truncate px-1.5 text-[11px] font-medium leading-4 text-white ${dotClass(e.color, e.kind)}`}
                  >
                    {first ? e.title : "\u00a0"}
                  </Link>
                ))}
                <div className="pointer-events-none relative mt-1 flex flex-1 flex-col gap-1">
                  {dayEvents.slice(0, maxChips).map((e) => (
                    <Chip key={e.id} e={e} drag={dragProps({ type: "event", e, grabbed: d.key }, canMove(e))} />
                  ))}
                  {dayEvents.length > maxChips && (
                    <Link
                      href={`/calendario?vista=dia&d=${d.key}`}
                      onPointerDown={(ev) => ev.stopPropagation()}
                      className="pointer-events-auto px-1 text-[11px] text-ink-2 hover:underline"
                    >
                      +{dayEvents.length - maxChips} más
                    </Link>
                  )}
                  {routine && (
                    <Link
                      href={routine.href}
                      onPointerDown={(ev) => ev.stopPropagation()}
                      {...dragProps({ type: "plan", from: d.key, label: routine.label }, !!planAthleteId)}
                      title={`Plan físico: ${routine.label}`}
                      className="pointer-events-auto relative truncate rounded-md border border-dashed border-line-strong bg-surface px-2 py-0.5 text-xs text-ink-2 transition hover:border-brand hover:text-brand-text"
                    >
                      {routine.label}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {canCreate && (
        <EventDialog
          range={range}
          athletes={athletes}
          groups={groups}
          templates={templates}
          defaultAthleteId={defaultAthleteId}
          kinds={kinds}
          onClose={() => setRange(null)}
          onSaved={() => setRange(null)}
        />
      )}
    </>
  );
}

function Chip({ e, drag }: { e: EventLite; drag: object }) {
  return (
    <Link
      href={e.href ?? `/calendario/${e.id}`}
      onPointerDown={(ev) => ev.stopPropagation()}
      {...drag}
      title={[e.title, e.who && `Para ${e.who}`].filter(Boolean).join(" · ")}
      className={`pointer-events-auto relative block rounded-md px-2 py-1 text-xs leading-tight transition hover:brightness-95 ${chipClass(e.color, e.kind)}`}
    >
      <span className="line-clamp-2 break-words">
        {e.done && <span title="Sesión registrada" className="mr-1 font-bold text-ok-text">✓</span>}
        {!e.all_day && <span className="mr-1 tabular-nums opacity-80">{e.starts_at.slice(11, 16)}</span>}
        <span className="font-medium">{e.title}</span>
      </span>
      {(e.who || e.plan_type) && (
        <span className="block truncate text-[11px] opacity-80">{e.who ?? PLAN_LABEL[e.plan_type!] ?? e.plan_type}</span>
      )}
    </Link>
  );
}

/** Celular: el mes se ve con puntos y abajo la lista del día; la semana, como lista de 7 días. */
function PhoneCalendar({
  days,
  byDay,
  bandsByDay,
  plan,
  tall,
}: {
  days: Day[];
  byDay: Map<string, EventLite[]>;
  bandsByDay: Map<string, { e: EventLite }[]>;
  plan: Record<string, RoutineDayChip>;
  tall: boolean;
}) {
  const [picked, setPicked] = useState((days.find((d) => d.isToday && d.inMonth) ?? days.find((d) => d.inMonth) ?? days[0]).key);
  const itemsOf = (k: string) => [...(bandsByDay.get(k) ?? []).map((b) => b.e), ...(byDay.get(k) ?? [])];
  const list = (k: string) => {
    const items = itemsOf(k);
    return (
      <ul className="space-y-1.5">
        {items.map((e) => (
          <li key={e.id}>
            <Link href={e.href ?? `/calendario/${e.id}`} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm ${chipClass(e.color, e.kind)}`}>
              <span className="w-12 shrink-0 text-xs tabular-nums">{e.all_day || isRangeKind(e.kind) ? "Todo el día" : e.starts_at.slice(11, 16)}</span>
              <span className="min-w-0">
                {e.done && <span className="mr-1 font-bold text-ok-text">✓</span>}
                <span className="font-medium">{e.title}</span>
                {e.who && <span className="block text-xs opacity-80">{e.who}</span>}
              </span>
            </Link>
          </li>
        ))}
        {plan[k] && (
          <li>
            <Link href={plan[k].href} className="flex min-h-11 items-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface px-3 py-2 text-sm text-ink">
              <span className="w-12 shrink-0 text-xs text-ink-3">Físico</span>
              <span className="font-medium">{plan[k].label}</span>
            </Link>
          </li>
        )}
        {!items.length && !plan[k] && <li className="py-1 text-sm text-ink-3">Nada programado.</li>}
      </ul>
    );
  };
  const heading = (k: string) => {
    const s = new Date(`${k}T12:00:00Z`).toLocaleDateString("es-PE", { weekday: "long", timeZone: "UTC" });
    return `${s.charAt(0).toUpperCase()}${s.slice(1)} ${fmtDay(k)}`;
  };

  if (tall) {
    return (
      <div className="space-y-4 sm:hidden">
        {days.map((d) => (
          <section key={d.key}>
            <h3 className={`mb-1.5 text-sm font-semibold ${d.isToday ? "text-brand-text" : "text-ink"}`}>{heading(d.key)}{d.isToday && " · hoy"}</h3>
            {list(d.key)}
          </section>
        ))}
      </div>
    );
  }
  return (
    <div className="sm:hidden">
      <div className="grid grid-cols-7 rounded-xl border border-line bg-surface p-2 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className="py-1 text-xs text-ink-3">{d.charAt(0)}</span>
        ))}
        {days.map((d) => (
          <button
            key={d.key}
            type="button"
            aria-pressed={picked === d.key}
            aria-label={`${heading(d.key)}: ${itemsOf(d.key).length} eventos`}
            onClick={() => setPicked(d.key)}
            className={`flex min-h-12 flex-col items-center justify-center rounded-lg text-sm ${
              picked === d.key ? "bg-brand-strong font-semibold text-white" : d.isToday ? "font-bold text-brand-text" : d.inMonth ? "text-ink" : "text-ink-3"
            }`}
          >
            {d.num}
            <span className="mt-0.5 flex h-1.5 gap-0.5">
              {itemsOf(d.key).slice(0, 3).map((e) => (
                <span key={e.id} className={`h-1.5 w-1.5 rounded-full ${picked === d.key ? "bg-white" : dotClass(e.color, e.kind)}`} />
              ))}
              {plan[d.key] && <span className={`h-1.5 w-1.5 rounded-full border ${picked === d.key ? "border-white" : "border-ink-3"}`} />}
            </span>
          </button>
        ))}
      </div>
      <h3 className="mb-2 mt-4 text-sm font-semibold text-ink">{heading(picked)}</h3>
      {list(picked)}
    </div>
  );
}
