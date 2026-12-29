"use client";

import { useEffect, useRef, useState } from "react";
import { nameKey, parseExerciseList } from "@/lib/plan";
import { rajdhani } from "../fonts";
import { Button, Card, Textarea } from "../ui";
import ExerciseRow from "./ExerciseRow";
import { ACTIVITIES, type DayPlan, type Exercise } from "./types";

const EMPTY_EX: Exercise = { name: "", sets_reps: "", note: "", weighted: true };
const FIELD =
  "w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 outline-none transition placeholder:text-ink-3/70 hover:border-line focus:border-brand focus:bg-surface";

/** Una sesión del día: qué es (gym, bici, navegar…) y su contenido. */
export default function SessionCard({
  session: d,
  index,
  count,
  teamId,
  lastKg,
  onChange,
  onRemove,
  onUndoable,
}: {
  session: DayPlan;
  index: number;
  count: number;
  teamId: string;
  lastKg: Record<string, number>;
  onChange: (fn: (s: DayPlan) => DayPlan) => void;
  onRemove: () => void;
  /** guarda el estado actual para poder deshacer el cambio que viene */
  onUndoable: (text: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const focusRow = useRef<number | null>(null); // fila recién agregada
  const [listOpen, setListOpen] = useState(false);
  const [listText, setListText] = useState("");
  const exercises = d.exercises ?? [];
  const current = d.kind === "gym" ? "Gym" : d.kind === "rest" ? "Descanso" : (d.activity ?? "Otra");
  // el descanso es de todo el día: con más de una sesión no aplica
  const options = ["Gym", ...ACTIVITIES, ...(count === 1 ? ["Descanso"] : [])];
  const preview = listOpen ? parseExerciseList(listText) : [];

  useEffect(() => {
    if (focusRow.current === null) return;
    box.current?.querySelector<HTMLInputElement>(`[data-ex-name="${focusRow.current}"]`)?.focus();
    focusRow.current = null;
  }, [d]);

  const patch = (p: Partial<DayPlan>) => onChange((s) => ({ ...s, ...p }));
  const mapExercises = (fn: (list: Exercise[]) => Exercise[]) => onChange((s) => ({ ...s, exercises: fn(s.exercises ?? []) }));
  const insertAt = (i: number, ex: Exercise) => {
    mapExercises((l) => [...l.slice(0, i), ex, ...l.slice(i)]);
    focusRow.current = i;
  };

  function pick(o: string) {
    if (o === current && d.title) return;
    const kind: DayPlan["kind"] = o === "Gym" ? "gym" : o === "Descanso" ? "rest" : "other";
    // el título que puso el preparador se conserva; el automático cambia con el tipo
    const auto = ["", "Gym", "Descanso", "Actividad", ...ACTIVITIES].includes(d.title);
    patch({
      kind,
      activity: kind === "other" ? o : undefined,
      title: kind === "rest" ? "Descanso" : auto ? "" : d.title,
      ...(kind === "gym" && !exercises.length ? { exercises: [{ ...EMPTY_EX }] } : {}),
    });
  }

  function addList() {
    if (!preview.length) return;
    onUndoable(`Se agregaron ${preview.length} ejercicios.`);
    mapExercises((l) => [...l.filter((e) => e.name.trim()), ...preview]);
    setListText("");
    setListOpen(false);
  }

  return (
    <Card className="mt-3">
      <div ref={box} role="group" aria-label={`Sesión ${index + 1}`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className={`${rajdhani.className} text-lg font-bold text-ink`}>Sesión {index + 1}</h4>
          {count > 1 && (
            <Button variant="ghost" size="sm" onClick={onRemove}>
              Quitar sesión
            </Button>
          )}
        </div>
        <div role="radiogroup" aria-label={`Tipo de la sesión ${index + 1}`} className="mb-3 flex flex-wrap gap-1.5">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={current === o}
              onClick={() => pick(o)}
              className={`min-h-8 rounded-full border px-3 text-xs font-medium transition ${
                current === o ? "border-brand-strong bg-brand-strong text-white" : "border-line text-ink-2 hover:border-brand/50"
              }`}
            >
              {o}
            </button>
          ))}
        </div>

        {d.kind !== "rest" && (
          <input
            aria-label={`Título de la sesión ${index + 1}`}
            placeholder={d.kind === "gym" ? "Título (ej. Piernas y core)" : current === "Otra" ? "Título (ej. Yoga)" : "Título (opcional)"}
            value={d.title}
            onChange={(e) => patch({ title: e.target.value })}
            className={`${FIELD} ${rajdhani.className} !px-0 text-2xl font-bold text-ink`}
          />
        )}
        <input
          aria-label={d.kind === "gym" ? "Enfoque" : "Notas"}
          placeholder={d.kind === "gym" ? "Indicaciones de la sesión (opcional)" : "Qué hacer: tiempo, distancia, intensidad (opcional)"}
          value={(d.kind === "gym" ? d.focus : d.notes) ?? ""}
          onChange={(e) => patch(d.kind === "gym" ? { focus: e.target.value } : { notes: e.target.value })}
          className={`${FIELD} !px-0 mt-1 text-sm text-ink-2`}
        />

        {d.kind === "gym" && (
          <>
            <ol className="mt-4 divide-y divide-line">
              {exercises.map((ex, i) => (
                <ExerciseRow
                  key={i}
                  ex={ex}
                  index={i}
                  count={exercises.length}
                  teamId={teamId}
                  lastKg={lastKg[nameKey(ex.name)]}
                  onChange={(p) => mapExercises((l) => l.map((e, x) => (x === i ? { ...e, ...(typeof p === "function" ? p(e) : p) } : e)))}
                  onMove={(dir) =>
                    mapExercises((l) => {
                      const next = [...l];
                      [next[i], next[i + dir]] = [next[i + dir], next[i]];
                      return next;
                    })
                  }
                  onDuplicate={() => insertAt(i + 1, structuredClone(ex))}
                  onRemove={() => {
                    if (ex.name.trim()) onUndoable(`Se quitó ${ex.name}.`);
                    mapExercises((l) => l.filter((_, x) => x !== i));
                  }}
                  onEnter={() => insertAt(i + 1, { ...EMPTY_EX })}
                />
              ))}
            </ol>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => insertAt(exercises.length, { ...EMPTY_EX })}>
                + Agregar ejercicio
              </Button>
              <Button variant="secondary" size="sm" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>
                Pegar una lista
              </Button>
            </div>
          </>
        )}

        {d.kind === "gym" && listOpen && (
          <div className="mt-3 rounded-xl bg-sunken p-3">
            <label className="block text-sm text-ink-2">
              Pega desde Excel, WhatsApp o tus notas: un ejercicio por línea.
              <Textarea
                rows={5}
                autoFocus
                value={listText}
                onChange={(e) => setListText(e.target.value)}
                placeholder={"Sentadilla 4x8 80 kg descanso 90 s\nZancada 3x6 por lado 20 kg (bajar lento)\nPlancha 3x30s"}
                className="mt-1"
              />
            </label>
            <p className="mt-1 text-xs text-ink-3">En Excel, el orden de las columnas es: ejercicio, series, repeticiones, kg, descanso y nota.</p>
            <div className="mt-2 flex items-center gap-3">
              <Button variant="primary" size="sm" onClick={addList} disabled={!preview.length}>
                {preview.length ? `Agregar ${preview.length} ejercicio${preview.length === 1 ? "" : "s"}` : "Agregar"}
              </Button>
              <span className="truncate text-xs text-ink-3">{preview.map((p) => p.name).join(", ")}</span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
