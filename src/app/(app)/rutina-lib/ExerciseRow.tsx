"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmtRest, parseRest, safeUrl } from "@/lib/plan";
import ExerciseMedia from "./ExerciseMedia";
import type { Exercise, ExerciseFile } from "./types";

const INPUT =
  "w-full min-w-0 rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-ink outline-none transition placeholder:text-ink-3/70 hover:border-line-strong focus:border-brand focus:ring-1 focus:ring-brand";
const MAX_MB = 50;

const toNum = (s: string) => {
  const n = Number(s.replace(",", "."));
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Texto libre que se guarda como número: deja escribir "62," o "1 min" sin borrarlo a medio camino. */
function NumField({
  label, value, onChange, parse = toNum, show = String, placeholder, disabled, className = "",
}: {
  label: string;
  value: number | null | undefined;
  onChange: (n: number | null) => void;
  parse?: (s: string) => number | null;
  show?: (n: number) => string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const bad = draft != null && draft.trim() !== "" && parse(draft) == null;
  return (
    <label className={`block text-[11px] text-ink-3 ${className}`}>
      {label}
      <input
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={bad}
        value={draft ?? (value != null ? show(value) : "")}
        onChange={(e) => {
          setDraft(e.target.value);
          onChange(parse(e.target.value));
        }}
        onBlur={() => setDraft(null)}
        className={`${INPUT} mt-0.5 disabled:opacity-40 ${bad ? "!border-bad" : ""}`}
      />
    </label>
  );
}

/** Una fila del plan: nombre, series, repeticiones, peso, descanso, nota, video y archivos. */
export default function ExerciseRow({
  ex, index, count, teamId, lastKg, onChange, onMove, onDuplicate, onRemove, onEnter,
}: {
  ex: Exercise;
  index: number;
  count: number;
  teamId: string;
  /** último peso que registró el deportista en este ejercicio */
  lastKg?: number;
  onChange: (patch: Partial<Exercise> | ((e: Exercise) => Partial<Exercise>)) => void;
  onMove: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onEnter: () => void;
}) {
  const files = ex.files ?? [];
  const [more, setMore] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const weighted = ex.weighted !== false;
  const badUrl = !!ex.video_url?.trim() && !safeUrl(ex.video_url);

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    setUploading(true);
    const added: ExerciseFile[] = [];
    const supabase = createClient();
    for (const f of Array.from(list).slice(0, 6 - files.length)) {
      if (f.size > MAX_MB * 1024 * 1024) {
        setError(`${f.name} pesa más de ${MAX_MB} MB. Súbelo a YouTube y pega el link.`);
        continue;
      }
      const ext = (f.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const path = `${teamId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("exercise-files").upload(path, f, { contentType: f.type });
      if (error) setError(/mime/i.test(error.message) ? `${f.name}: solo fotos, videos (MP4, MOV, WEBM) o PDF.` : `No se pudo subir ${f.name}. Intenta de nuevo.`);
      else added.push({ path, name: f.name, type: f.type });
    }
    // la fila pudo cambiar mientras subía
    if (added.length) onChange((e) => ({ files: [...(e.files ?? []), ...added] }));
    setUploading(false);
  }

  const icon = (label: string, text: string, onClick: () => void, opts: { disabled?: boolean; danger?: boolean } = {}) => (
    <button
      type="button"
      aria-label={`${label}: ${ex.name || `ejercicio ${index + 1}`}`}
      title={label}
      disabled={opts.disabled}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md text-ink-3 transition hover:bg-sunken disabled:opacity-30 ${opts.danger ? "hover:text-bad-text" : "hover:text-ink"}`}
    >
      {text}
    </button>
  );

  return (
    <li className="py-4 first:pt-0">
      <div className="flex items-center gap-2">
        <span className="w-5 shrink-0 text-center text-sm font-bold text-ink-3">{index + 1}</span>
        <input
          aria-label={`Nombre del ejercicio ${index + 1}`}
          placeholder="Nombre del ejercicio"
          value={ex.name}
          onChange={(e) => onChange({ name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            onEnter();
          }}
          data-ex-name={index}
          className={`${INPUT} font-semibold`}
        />
        <div className="flex shrink-0">
          {icon("Subir", "↑", () => onMove(-1), { disabled: index === 0 })}
          {icon("Bajar", "↓", () => onMove(1), { disabled: index === count - 1 })}
          {icon("Duplicar", "⧉", onDuplicate)}
          {icon("Quitar", "×", onRemove, { danger: true })}
        </div>
      </div>

      <div className="mt-2 grid grid-cols-2 items-end gap-2 pl-7 sm:grid-cols-[64px_84px_104px_84px_96px_minmax(0,1fr)]">
        <NumField label="Series" placeholder="4" value={ex.sets} onChange={(sets) => onChange({ sets: sets == null ? null : Math.round(sets) })} />
        <label className="block text-[11px] text-ink-3">
          Repeticiones
          <input
            placeholder="8, 8-10, 30 s"
            value={ex.reps ?? ""}
            onChange={(e) => onChange({ reps: e.target.value })}
            className={`${INPUT} mt-0.5`}
          />
        </label>
        <label className="flex min-h-[34px] cursor-pointer items-center gap-1.5 text-xs text-ink-2" title="Las repeticiones son para cada lado">
          <input type="checkbox" checked={!!ex.per_side} onChange={(e) => onChange({ per_side: e.target.checked })} />
          por cada lado
        </label>
        <NumField
          label="Peso (kg)"
          placeholder={!weighted ? "—" : lastKg != null ? `últ. ${lastKg}` : "kg"}
          disabled={!weighted}
          value={weighted ? ex.kg : null}
          onChange={(kg) => onChange({ kg })}
        />
        <NumField label="Descanso" placeholder="90 s, 2 min" value={ex.rest_sec} parse={parseRest} show={fmtRest} onChange={(rest_sec) => onChange({ rest_sec })} />
        <label className="col-span-2 block text-[11px] text-ink-3 sm:col-span-1">
          Nota
          <input
            placeholder="Bajar lento, RIR 2…"
            value={ex.note ?? ""}
            onChange={(e) => onChange({ note: e.target.value })}
            className={`${INPUT} mt-0.5`}
          />
        </label>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 pl-7">
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="min-h-8 text-xs font-semibold text-brand-text hover:underline">
          {more ? "Cerrar video y archivos" : ex.video_url || files.length ? `▶ Video y archivos (${(ex.video_url ? 1 : 0) + files.length})` : "+ Video o archivo"}
        </button>
        <label className="flex min-h-8 cursor-pointer items-center gap-1.5 text-xs text-ink-2">
          <input type="checkbox" checked={!weighted} onChange={(e) => onChange({ weighted: !e.target.checked })} />
          Sin peso
        </label>
      </div>

      {more && (
        <div className="ml-7 mt-2 space-y-3 rounded-xl bg-sunken p-3">
          <label className="block text-[11px] text-ink-3">
            Link del video (YouTube, Instagram, Drive…)
            <input
              type="url"
              placeholder="https://"
              value={ex.video_url ?? ""}
              onChange={(e) => onChange({ video_url: e.target.value })}
              className={`${INPUT} mt-0.5`}
            />
            {badUrl && <span className="mt-1 block text-bad-text">Ese link no parece válido: no se va a guardar.</span>}
          </label>
          {files.length > 0 && (
            <ul className="space-y-1">
              {files.map((f) => (
                <li key={f.path} className="flex items-center justify-between gap-2 text-sm text-ink-2">
                  <span className="truncate">📎 {f.name}</span>
                  <button type="button" onClick={() => onChange({ files: files.filter((x) => x.path !== f.path) })} className="shrink-0 text-xs text-ink-3 underline hover:text-bad-text">
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          {files.length < 6 && (
            <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface px-3 py-3 text-center text-sm text-ink-2 transition focus-within:border-brand hover:border-brand">
              {uploading ? "Subiendo…" : `Subir foto, video o PDF (hasta ${MAX_MB} MB)`}
              <input
                type="file"
                multiple
                disabled={uploading}
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,application/pdf"
                onChange={(e) => {
                  upload(e.target.files);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
          )}
          {error && <p role="alert" className="text-xs text-bad-text">{error}</p>}
          <ExerciseMedia key={`${safeUrl(ex.video_url)}-${files.length}`} name={ex.name} videoUrl={safeUrl(ex.video_url)} files={files} />
        </div>
      )}
    </li>
  );
}
