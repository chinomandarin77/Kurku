"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { rajdhani } from "../fonts";
import { Button, Card, Field, Input, Textarea } from "../ui";
import { QUESTION_TYPES, WEEK_ORDER, WEEKDAYS_ES, scaleRange, type Form, type Question, type QuestionType } from "@/lib/forms";
import { saveForm } from "./actions";
import QuestionField from "./QuestionField";

type Athlete = { id: string; full_name: string };
type Group = { id: string; name: string; athlete_ids: string[] };

const newId = () => `q${Math.random().toString(36).slice(2, 8)}`;

export default function FormBuilder({
  form,
  assignedIds,
  athletes,
  groups,
  backTo,
}: {
  form: Pick<Form, "title" | "description" | "questions" | "assign_all" | "weekdays" | "active"> & { id: string | null };
  assignedIds: string[];
  athletes: Athlete[];
  groups: Group[];
  /** deportista desde cuyo plan se abrió: al guardar vuelve ahí */
  backTo?: string;
}) {
  const [error, action, pending] = useActionState(saveForm, null);
  const [questions, setQuestions] = useState<Question[]>(form.questions);
  const [days, setDays] = useState<Set<number>>(new Set(form.weekdays));
  const [assignAll, setAssignAll] = useState(form.assign_all);
  const [picked, setPicked] = useState<Set<string>>(new Set(assignedIds));
  const [preview, setPreview] = useState(false);

  const update = (i: number, patch: Partial<Question>) =>
    setQuestions((qs) => qs.map((q, x) => (x === i ? { ...q, ...patch } : q)));
  const move = (i: number, d: -1 | 1) =>
    setQuestions((qs) => {
      const j = i + d;
      if (j < 0 || j >= qs.length) return qs;
      const c = [...qs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const add = (type: QuestionType) =>
    setQuestions((qs) => [
      ...qs,
      { id: newId(), type, label: "", ...(type === "scale" ? { min: 1, max: 5 } : {}), ...(type === "choice" ? { options: ["", ""] } : {}) },
    ]);
  const toggle = <T,>(set: Set<T>, v: T) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    return n;
  };

  return (
    <form action={action} className="space-y-5">
      {form.id && <input type="hidden" name="id" value={form.id} />}
      {backTo && <input type="hidden" name="volver" value={backTo} />}
      <input type="hidden" name="questions" value={JSON.stringify(questions)} />
      {[...days].map((d) => (
        <input key={d} type="hidden" name="weekdays" value={d} />
      ))}
      <input type="hidden" name="assign" value={assignAll ? "all" : "some"} />
      {!assignAll && [...picked].map((id) => <input key={id} type="hidden" name="athlete_ids" value={id} />)}

      <Card className="space-y-3">
        <Field label="Nombre">
          <Input name="title" defaultValue={form.title} placeholder="Ej: Wellness diario" required />
        </Field>
        <Field label="Indicaciones para el deportista (opcional)">
          <Textarea name="description" rows={2} defaultValue={form.description ?? ""} placeholder="Ej: respóndelo al despertar" />
        </Field>
      </Card>

      {/* ── Preguntas ── */}
      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className={`${rajdhani.className} text-lg font-bold`}>Preguntas</h2>
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className="text-sm text-brand-text hover:underline"
          >
            {preview ? "Seguir editando" : "Ver como deportista"}
          </button>
        </div>

        {preview ? (
          <div className="space-y-5 rounded-xl border border-dashed border-line-strong p-4">
            {questions.filter((q) => q.label.trim()).map((q) => (
              <QuestionField key={q.id} q={q} value={undefined} onChange={() => {}} />
            ))}
            {!questions.some((q) => q.label.trim()) && <p className="text-sm text-ink-3">Todavía no hay preguntas con texto.</p>}
          </div>
        ) : (
          <ol className="space-y-3">
            {questions.map((q, i) => (
              <li key={q.id} className="rounded-xl border border-line bg-sunken/50 p-3">
                <div className="flex items-start gap-2">
                  <span className="mt-2 w-5 shrink-0 text-center text-sm font-semibold text-ink-3">{i + 1}</span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <input
                        aria-label={`Texto de la pregunta ${i + 1}`}
                        value={q.label}
                        onChange={(e) => update(i, { label: e.target.value })}
                        placeholder="Escribe la pregunta"
                        className="min-w-[200px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                      />
                      <select
                        aria-label="Tipo de respuesta"
                        value={q.type}
                        onChange={(e) => {
                          const type = e.target.value as QuestionType;
                          update(i, {
                            type,
                            ...(type === "scale" ? { min: q.min ?? 1, max: q.max ?? 5 } : {}),
                            ...(type === "choice" && !(q.options?.length) ? { options: ["", ""] } : {}),
                          });
                        }}
                        className="rounded-lg border border-line-strong bg-surface px-2 py-2 text-sm outline-none focus:border-brand"
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.type} value={t.type}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {q.type === "scale" && (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                        Del
                        <input type="number" aria-label="Mínimo" value={scaleRange(q).min} onChange={(e) => update(i, { min: Number(e.target.value) })} className="w-16 rounded-lg border border-line-strong bg-surface px-2 py-1" />
                        al
                        <input type="number" aria-label="Máximo" value={q.max ?? 5} onChange={(e) => update(i, { max: Number(e.target.value) })} className="w-16 rounded-lg border border-line-strong bg-surface px-2 py-1" />
                      </div>
                    )}

                    {q.type === "choice" && (
                      <div className="space-y-1.5">
                        {(q.options ?? []).map((o, oi) => (
                          <div key={oi} className="flex items-center gap-2">
                            <span className="h-3 w-3 shrink-0 rounded-full border border-line-strong" aria-hidden />
                            <input
                              aria-label={`Opción ${oi + 1}`}
                              value={o}
                              onChange={(e) => update(i, { options: (q.options ?? []).map((x, xi) => (xi === oi ? e.target.value : x)) })}
                              placeholder={`Opción ${oi + 1}`}
                              className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-brand"
                            />
                            {(q.options?.length ?? 0) > 2 && (
                              <button type="button" aria-label="Quitar opción" onClick={() => update(i, { options: (q.options ?? []).filter((_, xi) => xi !== oi) })} className="px-1 text-ink-3 hover:text-bad-text">
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                        <button type="button" onClick={() => update(i, { options: [...(q.options ?? []), ""] })} className="text-xs text-brand-text hover:underline">
                          + Agregar opción
                        </button>
                      </div>
                    )}

                    <label className="flex items-center gap-2 text-xs text-ink-2">
                      <input type="checkbox" checked={!!q.required} onChange={(e) => update(i, { required: e.target.checked })} />
                      Obligatoria
                    </label>
                  </div>

                  <div className="flex shrink-0 flex-col items-center gap-0.5 text-ink-3">
                    <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)} className="rounded px-1.5 hover:bg-surface hover:text-ink disabled:opacity-30">↑</button>
                    <button type="button" aria-label="Bajar" disabled={i === questions.length - 1} onClick={() => move(i, 1)} className="rounded px-1.5 hover:bg-surface hover:text-ink disabled:opacity-30">↓</button>
                    <button type="button" aria-label="Quitar pregunta" onClick={() => setQuestions((qs) => qs.filter((_, x) => x !== i))} className="rounded px-1.5 hover:bg-surface hover:text-bad-text">×</button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}

        {!preview && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="text-sm text-ink-3">Agregar:</span>
            {QUESTION_TYPES.map((t) => (
              <button
                key={t.type}
                type="button"
                title={t.hint}
                onClick={() => add(t.type)}
                className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-2 transition hover:border-brand hover:text-brand-text"
              >
                + {t.label}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* ── Cuándo y a quién ── */}
      <Card className="space-y-5">
        <div>
          <h2 className={`${rajdhani.className} mb-1 text-lg font-bold`}>¿Qué días?</h2>
          <p className="mb-3 text-sm text-ink-3">Se repite cada semana, como un entrenamiento más.</p>
          <div className="flex flex-wrap gap-1.5">
            {WEEK_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={days.has(d)}
                onClick={() => setDays((s) => toggle(s, d))}
                className={`h-10 w-12 rounded-lg border text-sm font-medium transition ${
                  days.has(d) ? "border-brand-strong bg-brand-strong text-white" : "border-line bg-surface text-ink-2 hover:border-brand"
                }`}
              >
                {WEEKDAYS_ES[d]}
              </button>
            ))}
            <button type="button" onClick={() => setDays(new Set([0, 1, 2, 3, 4, 5, 6]))} className="ml-1 text-sm text-brand-text hover:underline">
              Todos
            </button>
          </div>
        </div>

        <div>
          <h2 className={`${rajdhani.className} mb-3 text-lg font-bold`}>¿Quién lo responde?</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { v: true, t: "Todo el equipo" },
              { v: false, t: "Algunos deportistas" },
            ].map((o) => (
              <label key={o.t} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${assignAll === o.v ? "border-brand-strong bg-brand-soft font-medium" : "border-line"}`}>
                <input type="radio" name="assign_ui" checked={assignAll === o.v} onChange={() => setAssignAll(o.v)} className="sr-only" />
                {o.t}
              </label>
            ))}
          </div>

          {!assignAll && (
            <div className="mt-3 rounded-xl border border-line p-3">
              {groups.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
                  <span className="text-xs text-ink-3">Grupos:</span>
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPicked((s) => new Set([...s, ...g.athlete_ids]))}
                      className="rounded-full bg-sunken px-2.5 py-1 text-xs text-ink-2 hover:bg-brand-soft hover:text-brand-text"
                    >
                      + {g.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-1 sm:grid-cols-2">
                {athletes.map((a) => (
                  <label key={a.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-sunken">
                    <input type="checkbox" checked={picked.has(a.id)} onChange={() => setPicked((s) => toggle(s, a.id))} />
                    {a.full_name}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-3">{picked.size} elegido{picked.size === 1 ? "" : "s"}</p>
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" name="active" defaultChecked={form.active} />
          Activo (si lo desactivas, deja de pedirse sin borrar las respuestas)
        </label>
      </Card>

      {error && <p className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad-text">{error}</p>}

      <div className="sticky bottom-20 z-10 flex items-center gap-3 rounded-xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur lg:bottom-4">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Guardando…" : form.id ? "Guardar cambios" : "Crear formulario"}
        </Button>
        <Link href="/formularios" className="text-sm text-ink-3 hover:text-ink">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
