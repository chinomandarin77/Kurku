"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { youtubeEmbed } from "@/lib/plan";
import type { ExerciseFile } from "./types";

type Opened = ExerciseFile & { url: string | null };

/** Video y archivos de un ejercicio. Se cargan recién al abrirlos (los archivos son privados). */
export default function ExerciseMedia({ name, videoUrl, files = [] }: { name: string; videoUrl?: string; files?: ExerciseFile[] }) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState<Opened[] | null>(null);
  if (!videoUrl && !files.length) return null;
  const embed = videoUrl ? youtubeEmbed(videoUrl) : null;
  const btn = "inline-flex min-h-8 items-center gap-1 rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-brand-text transition hover:border-brand";

  // un link de otro sitio (Instagram, Drive…) se abre directo
  if (videoUrl && !embed && !files.length) {
    return (
      <a href={videoUrl} target="_blank" rel="noopener noreferrer" className={btn}>
        ▶ Ver video ↗
      </a>
    );
  }

  async function toggle() {
    setOpen((o) => !o);
    if (opened || !files.length) return;
    const { data } = await createClient().storage.from("exercise-files").createSignedUrls(files.map((f) => f.path), 3600);
    setOpened(files.map((f, i) => ({ ...f, url: data?.[i]?.signedUrl ?? null })));
  }

  return (
    <div>
      <button type="button" onClick={toggle} aria-expanded={open} className={btn}>
        {videoUrl ? "▶ Ver video" : "📎 Ver archivos"}
        {videoUrl && files.length > 0 && ` y ${files.length} archivo${files.length === 1 ? "" : "s"}`}
      </button>
      {open && (
        <div className="mt-2 max-w-md space-y-2">
          {embed && (
            <iframe
              src={embed}
              title={`Video: ${name}`}
              allow="fullscreen; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              className="aspect-video w-full rounded-lg border border-line"
            />
          )}
          {videoUrl && (
            <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="block text-xs text-ink-2 underline hover:text-ink">
              {embed ? "Abrir en YouTube ↗" : "Abrir el video ↗"}
            </a>
          )}
          {files.length > 0 && !opened && <p className="text-xs text-ink-3">Cargando…</p>}
          {opened?.map((f) =>
            !f.url ? (
              <p key={f.path} className="text-xs text-bad-text">No se pudo abrir {f.name}.</p>
            ) : f.type.startsWith("video/") ? (
              <video key={f.path} src={f.url} controls playsInline preload="metadata" className="w-full rounded-lg border border-line" />
            ) : f.type.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.path} src={f.url} alt={f.name || `Imagen de ${name}`} className="w-full rounded-lg border border-line" />
            ) : (
              <a key={f.path} href={f.url} target="_blank" rel="noopener noreferrer" className="block text-sm text-brand-text underline">
                📄 {f.name}
              </a>
            ),
          )}
        </div>
      )}
    </div>
  );
}
