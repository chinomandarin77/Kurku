"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { Answers, Form } from "@/lib/forms";
import { checkIndex, dateInWeek, dayCheckIndexes, dayLabel, daySessions, fmtDay, fmtRest, fmtSetsReps, hasPlan, nameKey, repsNumber, sessionLabel, shiftYmd, weekLabel } from "@/lib/plan";
import FillForm from "../formularios/FillForm";
import { rajdhani } from "../fonts";
import { Card, Button } from "../ui";
import { toggleCheck, clearChecks, logWeight, deleteLog, completeSession } from "./actions";
import ExerciseMedia from "./ExerciseMedia";
import { WEEKDAY_SHORT, WEEKDAY_LABEL, type Days, type Exercise, type InfoSection, type LogEntry } from "./types";

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // lunes..domingo
const NAV = "inline-flex min-h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm text-ink-2 transition hover:bg-sunken hover:text-ink";
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short" });

export default function AthleteRoutineView({
  week,
  thisWeek,
  today,
  todayForms,
  initialDay,
  title,
  subtitle,
  days,
  info,
  initialChecks,
  initialLogs,
}: {
  /** lunes de la semana que se ve */
  week: string;
  thisWeek: string;
  today: string;
  /** formularios del coach que tocan hoy */
  todayForms: { form: Form; answers: Answers | null }[];
  /** día abierto al entrar (llega desde el calendario) */
  initialDay?: number;
  title: string;
  subtitle: string | null;
  days: Days;
  info: InfoSection[];
  initialChecks: Record<number, number[]>;
  initialLogs: Record<string, LogEntry[]>;
}) {
  const isThisWeek = week === thisWeek;
  const [current, setCurrent] = useState(initialDay ?? (isThisWeek ? new Date(`${today}T00:00:00Z`).getUTCDay() : 1));
  const [view, setView] = useState<"dia" | "semana">("dia");
  const [checks, setChecks] = useState(initialChecks);
  const [logs, setLogs] = useState(initialLogs);
  const [openLog, setOpenLog] = useState<string | null>(null);
  const [kg, setKg] = useState("");
  const [reps, setReps] = useState("");
  const [pending, startTransition] = useTransition();
  const [sessionMsg, setSessionMsg] = useState<number | null>(null); // sesión recién terminada

  const day = days[String(current)];
  const sessions = daySessions(day);
  const pendingForms = todayForms.filter((f) => !f.answers).length;
  const doneIdx = checks[current] ?? [];

  function toggle(i: number) {
    const next = doneIdx.includes(i) ? doneIdx.filter((x) => x !== i) : [...doneIdx, i];
    setChecks((prev) => ({ ...prev, [current]: next }));
    startTransition(() => toggleCheck(week, current, i));
  }

  function resetSession(sn: number) {
    const from = checkIndex(sn, 0);
    setChecks((prev) => ({ ...prev, [current]: (prev[current] ?? []).filter((i) => i < from || i >= from + 100) }));
    startTransition(() => clearChecks(week, current, sn));
  }

  function openLogFor(i: number, ex: Exercise) {
    const k = `${current}-${i}`;
    if (openLog === k) {
      setOpenLog(null);
      return;
    }
    const last = logs[nameKey(ex.name)]?.[0];
    // se propone lo planificado; si no hay, lo último que levantó
    const planned = repsNumber(ex.reps);
    setKg(String(ex.kg ?? last?.kg ?? ""));
    setReps(String(planned != null ? Math.round(planned) : (last?.reps ?? "")));
    setOpenLog(k);
  }

  function saveLog(i: number, name: string) {
    const k = kg ? parseFloat(kg.replace(",", ".")) : NaN;
    const r = reps ? parseInt(reps, 10) : NaN;
    if (!(k >= 0) || !(r > 0)) return;
    const entry: LogEntry = { id: `tmp-${Date.now()}`, kg: k, reps: r, logged_at: new Date().toISOString() };
    const key = nameKey(name);
    setLogs((prev) => ({ ...prev, [key]: [entry, ...(prev[key] ?? [])].slice(0, 20) }));
    startTransition(() => logWeight(current, i, name, k, r));
  }

  function removeLog(key: string, id: string) {
    setLogs((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((l) => l.id !== id) }));
    if (!id.startsWith("tmp-")) startTransition(() => deleteLog(id));
  }

  function finishSession(sn: number) {
    startTransition(async () => {
      await completeSession(sessionLabel(sessions[sn]));
      setSessionMsg(sn);
      setTimeout(() => setSessionMsg(null), 4000);
    });
  }

  return (
    <div>
      <div className="mb-1">
        <h1 className={`${rajdhani.className} text-3xl font-extrabold tracking-tight text-ink sm:text-4xl`}>
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>

      {pendingForms > 0 && (
        <Link
          href={isThisWeek ? "#formularios" : "/formularios"}
          className="mt-4 flex items-center justify-between gap-3 rounded-[14px] border border-brand/40 bg-brand-soft px-5 py-4 transition hover:border-brand"
        >
          <span>
            <span className="block font-semibold text-ink">
              {pendingForms === 1 ? "Te falta el formulario de hoy" : `Te faltan ${pendingForms} formularios de hoy`}
            </span>
            <span className="text-sm text-ink-2">Respóndelo antes de entrenar: toma menos de un minuto.</span>
          </span>
          <span className="shrink-0 text-brand-text">Responder →</span>
        </Link>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Link href={`/rutina?semana=${shiftYmd(week, -7)}`} aria-label="Semana anterior" className={NAV}>←</Link>
        <Link href={`/rutina?semana=${shiftYmd(week, 7)}`} aria-label="Semana siguiente" className={NAV}>→</Link>
        <h2 className={`${rajdhani.className} mx-1 text-lg font-bold text-ink`}>{isThisWeek ? "Esta semana" : weekLabel(week)}</h2>
        {!isThisWeek && <Link href="/rutina" className={NAV}>Ir a hoy</Link>}
        <div role="group" aria-label="Vista" className="ml-auto flex rounded-lg border border-line bg-surface p-0.5 text-sm">
          {(["dia", "semana"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-9 rounded-md px-3 transition ${view === v ? "bg-ink font-medium text-white" : "text-ink-2 hover:text-ink"}`}
            >
              {v === "dia" ? "Día" : "Semana"}
            </button>
          ))}
        </div>
      </div>

      {!hasPlan(days) && (
        <Card className="mt-5">
          <p className="text-sm font-medium text-ink">Todavía no hay plan para esta semana.</p>
          <p className="mt-1 text-sm text-ink-2">Cuando tu preparador lo publique, aparecerá aquí.</p>
        </Card>
      )}

      {hasPlan(days) && view === "semana" && (
        <ul className="mt-4 space-y-2">
          {WEEK_ORDER.map((n) => {
            const d = days[String(n)];
            const date = dateInWeek(week, n);
            const idx = dayCheckIndexes(d);
            const n_ex = idx.length;
            const n_done = idx.filter((i) => checks[n]?.includes(i)).length;
            return (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => {
                    setCurrent(n);
                    setView("dia");
                  }}
                  className={`w-full rounded-[14px] border bg-surface p-4 text-left transition hover:border-brand ${date === today ? "border-brand" : "border-line"}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-ink-3">
                      {WEEKDAY_LABEL[n]} {fmtDay(date)}
                      {date === today && <span className="ml-1.5 text-brand-text">Hoy</span>}
                    </span>
                    {n_ex > 0 && <span className={`text-xs ${n_done === n_ex ? "text-ok-text" : "text-ink-3"}`}>{n_done}/{n_ex}</span>}
                  </span>
                  <span className={`block font-semibold ${!d || d.kind === "rest" ? "text-ink-3" : "text-ink"}`}>{d ? dayLabel(d) : "Sin plan"}</span>
                  {n_ex > 0 && (
                    <span className="mt-1 block text-sm text-ink-2">
                      {daySessions(d).flatMap((x) => (x.kind === "gym" ? (x.exercises ?? []) : [])).map((e) => [e.name, fmtSetsReps(e)].filter(Boolean).join(" ")).join(" · ")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasPlan(days) && view === "dia" && (
      <>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {WEEK_ORDER.map((n) => {
          const d = days[String(n)];
          const label = !d ? "—" : d.kind === "rest" ? "Libre" : dayLabel(d);
          return (
            <button
              key={n}
              type="button"
              onClick={() => setCurrent(n)}
              aria-pressed={n === current}
              aria-label={`${WEEKDAY_LABEL[n]}: ${label}`}
              className={`min-w-0 rounded-xl border py-2.5 text-center transition ${
                n === current
                  ? "border-brand-strong bg-brand-strong text-white"
                  : "border-line bg-surface text-ink hover:border-brand/50"
              }`}
            >
              <span className={`${rajdhani.className} block text-lg font-bold leading-none`}>
                {WEEKDAY_SHORT[n]}
              </span>
              <span className={`mt-1 block truncate px-1 text-[10px] ${n === current ? "text-white/80" : "text-ink-3"}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-3">
        {WEEKDAY_LABEL[current]} {fmtDay(dateInWeek(week, current))}
        {dateInWeek(week, current) === today && " · hoy"}
      </p>

      {!day && (
        <Card className="mt-5">
          <p className="text-sm text-ink-2">Nada planeado para este día.</p>
        </Card>
      )}

      {sessions.map((day, sn) => {
        const number = sessions.length > 1 && <p className="text-xs font-medium text-ink-3">Sesión {sn + 1}</p>;
        if (day.kind !== "gym") {
          return (
            <Card key={sn} className="mt-5">
              {number}
              <h2 className={`${rajdhani.className} text-2xl font-bold text-ink`}>{sessionLabel(day)}</h2>
              {day.notes && <p className="mt-1.5 text-sm text-ink-2">{day.notes}</p>}
            </Card>
          );
        }
        const total = day.exercises?.length ?? 0;
        const doneCount = (day.exercises ?? []).filter((_, n) => doneIdx.includes(checkIndex(sn, n))).length;
        const allDone = total > 0 && doneCount === total;
        const progress = total ? (doneCount / total) * 100 : 0;
        return (
        <Card key={sn} className="mt-5">
            {number}
          <h2 className={`${rajdhani.className} text-2xl font-bold text-ink`}>{sessionLabel(day)}</h2>
          {day.focus && <p className="mt-1 text-sm text-ink-2">{day.focus}</p>}
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-brand-strong transition-all" style={{ width: `${progress}%` }} />
          </div>

          <ol className="mt-4 divide-y divide-line">
            {(day.exercises ?? []).map((ex, n) => {
              const i = checkIndex(sn, n);
              const isDone = doneIdx.includes(i);
              const key = nameKey(ex.name);
              const hist = logs[key] ?? [];
              const last = hist[0];
              const weighted = ex.weighted !== false;
              const isOpen = openLog === `${current}-${i}`;
              return (
                <li key={i} className="py-3.5 first:pt-0">
                  <div className="grid grid-cols-[34px_1fr_auto] items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      aria-pressed={isDone}
                      aria-label={`Marcar ${ex.name}`}
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-bold transition ${
                        isDone ? "border-ok-text bg-ok-text text-white" : "border-line-strong text-ink-3"
                      }`}
                    >
                      {isDone ? "✓" : n + 1}
                    </button>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${isDone ? "text-ink-3 line-through" : "text-ink"}`}>
                        {ex.name}
                      </p>
                      {ex.note && <p className="mt-0.5 text-sm text-ink-2">{ex.note}</p>}
                      {(ex.kg || ex.rest_sec) && (
                        <p className="mt-0.5 text-xs text-ink-2">
                          {[ex.kg && `${ex.kg} kg`, ex.rest_sec && `Descanso ${fmtRest(ex.rest_sec)}`].filter(Boolean).join(" · ")}
                        </p>
                      )}
                      {last && (
                        <p className="mt-0.5 text-xs font-medium text-brand-text">
                          Última: {last.kg} kg × {last.reps} ({fmtDate(last.logged_at)})
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className={`${rajdhani.className} whitespace-nowrap text-lg font-bold text-brand-text`}>
                        {fmtSetsReps(ex).replace(" por lado", "")}
                      </p>
                      {ex.per_side && <p className="text-xs text-ink-2">por cada lado</p>}
                      {weighted && (
                        <button
                          type="button"
                          onClick={() => openLogFor(i, ex)}
                          className={`mt-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                            isOpen ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink-2 hover:border-brand/50"
                          }`}
                        >
                          Peso
                        </button>
                      )}
                    </div>
                  </div>

                  {(ex.video_url || (ex.files?.length ?? 0) > 0) && (
                    <div className="ml-[46px] mt-2">
                      <ExerciseMedia name={ex.name} videoUrl={ex.video_url} files={ex.files} />
                    </div>
                  )}

                  {weighted && isOpen && (
                    <div className="ml-11 mt-3 rounded-xl bg-sunken p-3">
                      <div className="flex flex-wrap items-end gap-2">
                        <label className="flex flex-col gap-1 text-xs text-ink-3">
                          Kg
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            value={kg}
                            onChange={(e) => setKg(e.target.value)}
                            className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs text-ink-3">
                          Reps
                          <input
                            type="number"
                            min={1}
                            value={reps}
                            onChange={(e) => setReps(e.target.value)}
                            className="w-20 rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-brand"
                          />
                        </label>
                        <Button variant="primary" size="sm" onClick={() => saveLog(i, ex.name)} disabled={pending}>
                          Guardar
                        </Button>
                      </div>
                      {hist.length > 0 && (
                        <ul className="mt-2.5 space-y-1 text-xs">
                          {hist.slice(0, 5).map((h) => (
                            <li key={h.id} className="flex items-center justify-between border-t border-line pt-1 first:border-0 first:pt-0">
                              <span className="text-ink-3">{fmtDate(h.logged_at)}</span>
                              <span className="text-ink-2">
                                {h.kg} kg × {h.reps}{" "}
                                <button
                                  type="button"
                                  onClick={() => removeLog(key, h.id)}
                                  className="ml-1.5 text-ink-3 underline hover:text-bad-text"
                                >
                                  borrar
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={() => finishSession(sn)} disabled={pending || !allDone}>
              Terminé la sesión
            </Button>
            {!allDone && total > 0 && (
              <span className="text-xs text-ink-3">
                Marca todos los ejercicios para terminar ({doneCount}/{total})
              </span>
            )}
            {doneCount > 0 && (
              <button type="button" onClick={() => resetSession(sn)} className="text-sm text-ink-3 underline hover:text-ink">
                Desmarcar todo
              </button>
            )}
            {sessionMsg === sn && <span className="text-xs font-medium text-ok-text">¡Avisado! Tu coach ya lo sabe.</span>}
          </div>
        </Card>
        );
      })}

      </>
      )}

      {isThisWeek && todayForms.length > 0 && (
        <section id="formularios" className="mt-8 scroll-mt-20 space-y-3">
          <h2 className={`${rajdhani.className} text-xl font-bold text-ink`}>Formularios de hoy</h2>
          {todayForms.map((f) => (
            <FillForm key={f.form.id} form={f.form} existing={f.answers} />
          ))}
        </section>
      )}

      {info.length > 0 && (
        <div className="mt-8 space-y-0 divide-y divide-line border-y border-line">
          {info.map((sec) => (
            <details key={sec.title} className="group py-1">
              <summary className={`${rajdhani.className} flex cursor-pointer list-none items-center justify-between py-3 text-lg font-bold text-ink`}>
                {sec.title}
                <span className="text-brand-text transition group-open:rotate-45">+</span>
              </summary>
              <ul className="mb-3 ml-5 list-disc space-y-1.5 text-sm text-ink-2">
                {sec.items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-ink-3">
        En la vista Día, toca el número para marcar un ejercicio. Toca «Peso» para registrar lo que levantaste.
      </p>
    </div>
  );
}
