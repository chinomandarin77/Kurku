"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { MAX_SESSIONS, dateInWeek, dayLabel, daySessions, fmtDay, normalizeDays, sessionLabel, shiftYmd, weekLabel, weekStats } from "@/lib/plan";
import { rajdhani } from "../fonts";
import { Button } from "../ui";
import { deleteWeek, saveRoutine } from "./actions";
import CopyWeekPanel from "./CopyWeekPanel";
import PlanChart from "./PlanChart";
import PlanForms from "./PlanForms";
import SessionCard from "./SessionCard";
import type { PlanEditorData } from "./data";
import { WEEKDAY_SHORT, WEEKDAY_LABEL, type Days, type DayPlan, type InfoSection } from "./types";

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes..domingo
const EMPTY_DAY: DayPlan = { kind: "rest", title: "Descanso" };
// el día copiado vive en el navegador: se puede pegar en otra semana o en otro deportista
const CLIP = "kurku_dia_copiado";

const FIELD =
  "w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 outline-none transition placeholder:text-ink-3/70 hover:border-line focus:border-brand focus:bg-surface";
const NAV =
  "inline-flex min-h-9 items-center rounded-lg border border-line bg-surface px-3 text-sm text-ink-2 transition hover:bg-sunken hover:text-ink";

const tileLabel = (d?: DayPlan) => (!d ? "—" : d.kind === "rest" ? "Libre" : dayLabel(d));

export default function RoutineEditor({
  data,
  athleteName,
  path,
  backHref = "/rutina",
  initialDay,
}: {
  data: PlanEditorData;
  athleteName: string;
  /** ruta de esta misma página, para cambiar de semana */
  path: string;
  /** null = sin link de volver (p. ej. dentro de la vista en columnas) */
  backHref?: string | null;
  /** día de la semana abierto al entrar (0 = domingo); por defecto hoy */
  initialDay?: number;
}) {
  const { athleteId, teamId, week, thisWeek, today, isOwn, isNew, initial } = data;
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [subtitle, setSubtitle] = useState(initial.subtitle);
  const [days, setDays] = useState<Days>(() => normalizeDays(initial.days));
  const [info, setInfo] = useState<InfoSection[]>(initial.info);
  const [current, setCurrent] = useState(initialDay ?? new Date(`${today}T00:00:00Z`).getUTCDay());
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [panel, setPanel] = useState<"copy" | null>(null);
  const [undo, setUndo] = useState<{ days: Days; text: string } | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [clip, setClip] = useState<{ day: DayPlan; from: string } | null>(null);

  const snapshot = JSON.stringify({ title, subtitle, days, info });
  // semana tipo nueva (plantilla): se puede guardar de inmediato
  const [savedSnapshot, setSavedSnapshot] = useState(isNew && !week ? "" : snapshot);
  const dirty = snapshot !== savedSnapshot;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const read = () => {
      try {
        const c = JSON.parse(localStorage.getItem(CLIP) ?? "null");
        setClip(c?.day?.kind ? c : null);
      } catch {
        setClip(null);
      }
    };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  const stats = useMemo(() => weekStats(days, data.lastKg), [days, data.lastKg]);
  /** cambio grande (pegar, arrastrar, quitar): se puede deshacer */
  const replaceDay = (n: number, day: DayPlan, text: string) => {
    setUndo({ days, text });
    setDays({ ...days, [String(n)]: structuredClone(day) });
  };

  const d = days[String(current)] ?? EMPTY_DAY;
  const sessions = daySessions(d);
  const setSessions = (fn: (list: DayPlan[]) => DayPlan[]) =>
    setDays((prev) => {
      const list = fn(daySessions(prev[String(current)] ?? EMPTY_DAY));
      const [first, ...more] = list;
      return { ...prev, [String(current)]: more.length ? { ...first, more } : first };
    });
  const dayName = (n: number) => WEEKDAY_LABEL[n].toLowerCase();

  function copyDay() {
    const c = { day: d, from: `${dayName(current)} de ${athleteName}` };
    setClip(c);
    try {
      localStorage.setItem(CLIP, JSON.stringify(c));
    } catch {
      // sin almacenamiento (modo privado): se puede pegar solo en esta pantalla
    }
  }

  function dropOn(n: number) {
    const src = dragFrom === null ? undefined : days[String(dragFrom)];
    if (src && dragFrom !== n) {
      replaceDay(n, src, `El ${dayName(dragFrom!)} se copió al ${dayName(n)}.`);
      setCurrent(n);
    }
    setDragFrom(null);
    setDragOver(null);
  }

  const updateSection = (i: number, patch: Partial<InfoSection>) =>
    setInfo((prev) => prev.map((s, x) => (x === i ? { ...s, ...patch } : s)));

  function save() {
    setError(null);
    startTransition(async () => {
      const r = await saveRoutine(athleteId, week, { title, subtitle, days, info });
      if (r.error) return setError(r.error);
      setSavedSnapshot(snapshot);
      setSaved(true);
    });
  }

  const url = (w: string | null) => `${path}?semana=${w ?? "tipo"}`;
  function leave(href: string) {
    if (dirty && !window.confirm("Tienes cambios sin guardar en este plan. ¿Salir sin guardarlos?")) return;
    router.push(href);
  }
  const go = (w: string | null) => leave(url(w));

  function resetWeek() {
    if (!week || !window.confirm(`¿Borrar el plan del ${weekLabel(week)}? Esa semana volverá a mostrar la semana tipo.`)) return;
    startTransition(async () => {
      const r = await deleteWeek(athleteId, week);
      if (r.error) setError(r.error);
      else window.location.reload();
    });
  }

  return (
    <div>
      {backHref && (
        <Link href={backHref} className="text-sm text-ink-3 hover:text-brand-text">
          ← Rutinas
        </Link>
      )}

      <div className={backHref ? "mt-2" : ""}>
        <input
          aria-label="Título del plan"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={`${FIELD} ${rajdhani.className} !px-0 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl`}
        />
        <input
          aria-label="Subtítulo"
          placeholder="Subtítulo (opcional)"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          className={`${FIELD} !px-0 text-sm text-ink-2`}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Semana anterior" className={NAV} onClick={() => go(shiftYmd(week ?? thisWeek, -7))}>
          ←
        </button>
        <button type="button" aria-label="Semana siguiente" className={NAV} onClick={() => go(shiftYmd(week ?? thisWeek, 7))}>
          →
        </button>
        {week !== thisWeek && (
          <button type="button" className={NAV} onClick={() => go(thisWeek)}>
            Esta semana
          </button>
        )}
        <h2 className={`${rajdhani.className} mx-1 text-xl font-bold text-ink`}>
          {week ? `${week === thisWeek ? "Esta semana · " : ""}${weekLabel(week)}` : "Semana tipo"}
        </h2>
        <span className="ml-auto flex flex-wrap gap-2">
          {week && (
            <button type="button" className={NAV} onClick={() => go(null)}>
              Semana tipo
            </button>
          )}
          <Button variant="primary" size="sm" className="min-h-9" aria-expanded={panel === "copy"} onClick={() => setPanel(panel === "copy" ? null : "copy")}>
            Copiar semana a…
          </Button>
        </span>
      </div>
      <p className="mt-2 text-sm text-ink-3">
        {!week
          ? `Es la semana que ${athleteName} ve cuando no le armaste un plan propio para esos días.`
          : isOwn
            ? "Esta semana tiene su propio plan."
            : isNew
              ? "Todavía no hay plan. Elige un día, marca qué toca y agrega los ejercicios."
              : "Estás viendo la semana tipo. Si la cambias y guardas, queda un plan propio solo para esta semana."}
        {isOwn && (
          <button type="button" onClick={resetWeek} disabled={pending} className="ml-2 underline hover:text-bad-text">
            Borrar y volver a la semana tipo
          </button>
        )}
      </p>

      {panel === "copy" && (
        <CopyWeekPanel
          days={days}
          week={week ?? thisWeek}
          isBase={!week}
          athleteId={athleteId}
          athleteName={athleteName}
          plannedWeeks={data.plannedWeeks}
          teammates={data.teammates}
          onClose={() => setPanel(null)}
        />
      )}

      <div className="mt-5 grid grid-cols-7 gap-1.5">
        {WEEK_ORDER.map((n) => {
          const on = n === current;
          return (
            <button
              key={n}
              type="button"
              draggable={!!days[String(n)]}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "copy";
                e.dataTransfer.setData("text/plain", WEEKDAY_LABEL[n]);
                setDragFrom(n);
              }}
              onDragOver={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                setDragOver(n);
              }}
              onDrop={(e) => {
                e.preventDefault();
                dropOn(n);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setDragOver(null);
              }}
              onClick={() => setCurrent(n)}
              aria-pressed={on}
              aria-label={`${WEEKDAY_LABEL[n]}: ${tileLabel(days[String(n)])}`}
              className={`min-w-0 rounded-xl border py-2.5 text-center transition ${
                dragOver === n && dragFrom !== n ? "ring-2 ring-brand" : ""
              } ${on ? "border-brand-strong bg-brand-strong text-white" : "border-line bg-surface text-ink hover:border-brand/50"}`}
            >
              <span className={`${rajdhani.className} block text-lg font-bold leading-none`}>
                {WEEKDAY_SHORT[n]}
                {week && <span className="ml-1 hidden text-sm font-medium sm:inline">{Number(dateInWeek(week, n).slice(8))}</span>}
              </span>
              <span className={`mt-1 block truncate px-1 text-[11px] ${on ? "text-white/85" : "text-ink-3"}`}>{tileLabel(days[String(n)])}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-3">Arrastra un día sobre otro para copiarlo.</p>

      {undo && (
        <p role="status" className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-info-soft px-3 py-2 text-sm text-info-text">
          {undo.text}
          <button
            type="button"
            className="font-semibold underline"
            onClick={() => {
              setDays(undo.days);
              setUndo(null);
            }}
          >
            Deshacer
          </button>
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <h3 className={`${rajdhani.className} mr-2 text-xl font-bold text-ink`}>
          {WEEKDAY_LABEL[current]}
          {week && ` ${fmtDay(dateInWeek(week, current))}`}
        </h3>
        <span className="ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={copyDay} disabled={!days[String(current)]}>
            Copiar día
          </Button>
          {clip && (
            <Button variant="ghost" size="sm" title={`Copiado: ${clip.from}`} onClick={() => replaceDay(current, clip.day, `Se pegó el ${clip.from}.`)}>
              Pegar aquí
            </Button>
          )}
        </span>
      </div>
      {sessions.map((x, i) => (
        <SessionCard
          key={`${current}-${i}-${sessions.length}`}
          session={x}
          index={i}
          count={sessions.length}
          teamId={teamId}
          lastKg={data.lastKg}
          onChange={(fn) => setSessions((l) => l.map((y, n) => (n === i ? fn(y) : y)))}
          onRemove={() => {
            setUndo({ days, text: `Se quitó la sesión ${i + 1} (${sessionLabel(x)}).` });
            setSessions((l) => l.filter((_, n) => n !== i));
          }}
          onUndoable={(text) => setUndo({ days, text })}
        />
      ))}
      {d.kind !== "rest" && sessions.length < MAX_SESSIONS && (
        <button
          type="button"
          onClick={() => setSessions((l) => [...l, { kind: "other", activity: "Navegar", title: "" }])}
          className="mt-3 min-h-11 w-full rounded-[14px] border border-dashed border-line-strong text-sm font-medium text-ink-2 transition hover:border-brand hover:text-brand-text"
        >
          + Añadir sesión
        </button>
      )}

      {week && <PlanChart history={data.history} week={week} stats={stats} />}

      <div className="mt-8 space-y-0 divide-y divide-line border-y border-line">
        {info.map((sec, i) => (
          <details key={i} className="group py-1" open={sec.title === "Nueva sección"}>
            <summary className={`${rajdhani.className} flex cursor-pointer list-none items-center justify-between py-3 text-lg font-bold text-ink`}>
              {sec.title || "Sin título"}
              <span className="text-brand-text transition group-open:rotate-45">+</span>
            </summary>
            <div className="mb-3 space-y-1.5">
              <div className="flex items-center gap-2">
                <input
                  aria-label="Título de la sección"
                  value={sec.title}
                  onChange={(e) => updateSection(i, { title: e.target.value })}
                  className={`${FIELD} text-sm font-semibold`}
                />
                <Button variant="ghost" size="sm" onClick={() => setInfo((p) => p.filter((_, x) => x !== i))}>
                  Quitar sección
                </Button>
              </div>
              {sec.items.map((it, j) => (
                <div key={j} className="flex items-start gap-2">
                  <span className="mt-1.5 text-ink-3">•</span>
                  <textarea
                    aria-label={`Punto ${j + 1}`}
                    rows={1}
                    value={it}
                    onChange={(e) => updateSection(i, { items: sec.items.map((x, y) => (y === j ? e.target.value : x)) })}
                    className={`${FIELD} resize-y text-sm text-ink-2`}
                  />
                  <IconBtn
                    label="Quitar punto"
                    danger
                    onClick={() => updateSection(i, { items: sec.items.filter((_, y) => y !== j) })}
                  >
                    ×
                  </IconBtn>
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => updateSection(i, { items: [...sec.items, ""] })}>
                + Punto
              </Button>
            </div>
          </details>
        ))}
      </div>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        onClick={() => setInfo((p) => [...p, { title: "Nueva sección", items: [""] }])}
      >
        + Sección (Objetivo, Reglas…)
      </Button>

      {data.forms && (
        <PlanForms
          forms={data.forms}
          canEdit={data.canEditForms}
          athleteId={athleteId}
          athleteName={athleteName}
          answersHref={`/equipos/${teamId}/${athleteId}/salud`}
          onNew={() => leave(`/formularios/nuevo?atleta=${athleteId}`)}
        />
      )}

      <div className="sticky bottom-20 z-10 mt-8 flex items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-lg lg:bottom-4">
        <Button variant="primary" onClick={save} disabled={pending || !dirty}>
          {pending ? "Guardando…" : week ? "Guardar esta semana" : "Guardar semana tipo"}
        </Button>
        <span className="text-xs" aria-live="polite">
          {error ? (
            <span className="text-bad-text">{error}</span>
          ) : dirty ? (
            <span className="text-warn-text">Cambios sin guardar</span>
          ) : saved ? (
            <span className="font-medium text-ok-text">Guardado ✓</span>
          ) : null}
        </span>
      </div>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-7 w-7 items-center justify-center rounded-md text-ink-3 transition hover:bg-sunken disabled:opacity-30 ${
        danger ? "hover:text-bad-text" : "hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
