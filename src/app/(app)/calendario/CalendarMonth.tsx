"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import EventDialog, { type EventLite, type EventTemplate } from "./EventDialog";
import { PLAN_LABEL } from "./planTypes";
import { chipClass, dotClass } from "./eventColors";
import { isRangeKind } from "@/lib/events";

type Day = { key: string; num: number; inMonth: boolean; isToday: boolean };

/** Rutina semanal del atleta, por día de la semana (0 = domingo). */
export type RoutineDayChip = { label: string; href: string };

const MAX_CHIPS = 4;
const MAX_CHIPS_TALL = 12;
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export default function CalendarMonth({
  days,
  events,
  canCreate,
  athletes,
  groups,
  templates,
  defaultAthleteId,
  routineByWeekday,
  tall = false,
}: {
  days: Day[];
  events: EventLite[];
  canCreate: boolean;
  athletes: { id: string; full_name: string }[];
  groups?: { id: string; name: string }[];
  templates?: EventTemplate[];
  /** "Para" preseleccionado: id de deportista o "g:<id>" de grupo */
  defaultAthleteId?: string;
  /** muestra el día de rutina en cada casilla, con link para editarlo */
  routineByWeekday?: Partial<Record<number, RoutineDayChip>>;
  /** vista semana: casillas altas y más eventos por día */
  tall?: boolean;
}) {
  const maxChips = tall ? MAX_CHIPS_TALL : MAX_CHIPS;
  const cellH = tall ? "min-h-[360px]" : "min-h-[100px] sm:min-h-[128px]";
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const dragging = anchor !== null;
  const lastAnchor = useRef<string | null>(null);
  const handledByPointer = useRef(false);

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
    for (const e of events) {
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
      <div className="cal-fade overflow-x-auto rounded-xl border border-line bg-surface p-2 sm:p-4">
        <div className="grid grid-cols-7 gap-px text-center text-xs text-ink-3">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1.5">
              {d}
            </div>
          ))}
        </div>
        <div className="grid select-none grid-cols-7 gap-px bg-line text-sm">
          {days.map((d) => {
            // días de otros meses: casilla vacía, sin número, eventos ni click
            if (!d.inMonth) {
              return <div key={d.key} aria-hidden className={`${cellH} bg-sunken`} />;
            }
            const dayEvents = byDay.get(d.key) ?? [];
            const routine = routineByWeekday?.[new Date(`${d.key}T12:00:00`).getDay()];
            const selected = sel && d.key >= sel.from && d.key <= sel.to;
            return (
              <div
                key={d.key}
                onPointerDown={(e) => onPointerDown(e, d.key)}
                onPointerEnter={() => dragging && setHover(d.key)}
                className={`relative flex ${cellH} flex-col p-1.5 transition-colors duration-100 ${
                  selected ? "bg-brand-soft ring-1 ring-inset ring-brand" : "bg-surface"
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
                    d.isToday ? "rounded bg-brand-strong px-1 text-white" : "text-ink-3"
                  }`}
                >
                  {d.num}
                </span>
                {(bandsByDay.get(d.key) ?? []).map(({ e, first }) => (
                  <Link
                    key={e.id}
                    href={e.href ?? `/calendario/${e.id}`}
                    onPointerDown={(ev) => ev.stopPropagation()}
                    title={e.title}
                    className={`pointer-events-auto relative -mx-1.5 mt-1 block truncate px-1.5 text-[10px] font-medium leading-4 text-white ${dotClass(e.color, e.kind)}`}
                  >
                    {first ? e.title : "\u00a0"}
                  </Link>
                ))}
                <div className="pointer-events-none relative mt-1 flex flex-1 flex-col gap-1">
                  {dayEvents.slice(0, maxChips).map((e) => (
                    <Chip key={e.id} e={e} count={tall ? 1 : Math.min(dayEvents.length + (routine ? 1 : 0), maxChips)} grow={!tall} />
                  ))}
                  {dayEvents.length > maxChips && (
                    <p className="text-[10px] text-ink-3">+{dayEvents.length - maxChips} más</p>
                  )}
                  {routine && (
                    <Link
                      href={routine.href}
                      onPointerDown={(ev) => ev.stopPropagation()}
                      title={`Rutina: ${routine.label} · click para editar este día`}
                      className="pointer-events-auto relative mt-auto truncate rounded-md border border-dashed border-line-strong px-2 py-0.5 text-[11px] leading-tight text-ink-2 transition hover:border-brand hover:text-brand-text"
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
          onClose={() => setRange(null)}
          onSaved={() => setRange(null)}
        />
      )}
    </>
  );
}

function Chip({ e, count, grow = true }: { e: EventLite; count: number; grow?: boolean }) {
  // con pocos eventos el texto es más grande y puede ocupar varias líneas
  const text = count === 1 ? "line-clamp-4 text-sm" : count === 2 ? "line-clamp-2 text-xs" : "truncate text-[11px]";
  const body = (
    <>
      {e.done && <span title="Sesión registrada" className="mr-1 font-bold text-ok-text">✓</span>}
      {!e.all_day && `${e.starts_at.slice(11, 16)} `}
      {e.title}
      {e.plan_type && <span className="ml-1 opacity-70">· {PLAN_LABEL[e.plan_type]}</span>}
    </>
  );
  return (
    <Link
      href={e.href ?? `/calendario/${e.id}`}
      onPointerDown={(ev) => ev.stopPropagation()}
      className={`pointer-events-auto relative flex min-h-6 ${grow ? "flex-1" : ""} items-center rounded-md px-2 py-1 leading-tight transition hover:brightness-95 ${chipClass(e.color, e.kind)} ${e.done ? "ring-1 ring-inset ring-ok/60" : ""}`}
    >
      <span className={`min-w-0 ${text}`}>{body}</span>
    </Link>
  );
}
