"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui";
import { addComment } from "./actions";

export type CommentRow = { id: string; author_id: string; body: string; created_at: string };

/** Hilo de comentarios de una sesión entre el deportista y su coach. */
export default function CommentThread({
  eventId,
  athleteId,
  meId,
  athleteProfileId,
  athleteName,
  comments,
  readOnly = false,
}: {
  eventId: string;
  athleteId: string;
  meId: string;
  /** cuenta del deportista (para saber de qué lado viene cada mensaje) */
  athleteProfileId: string | null;
  athleteName: string;
  comments: CommentRow[];
  /** staff que solo puede ver el calendario */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    start(async () => {
      const r = await addComment(eventId, athleteId, text);
      if (r.error) return setError(r.error);
      setText("");
      router.refresh();
    });
  }

  return (
    <div>
      {comments.length > 0 ? (
        <ul className="mb-3 space-y-2">
          {comments.map((c) => {
            const mine = c.author_id === meId;
            const who = mine ? "Tú" : c.author_id === athleteProfileId ? athleteName : "Coach";
            return (
              <li key={c.id} className={`flex ${mine ? "justify-end" : ""}`}>
                <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${mine ? "bg-brand-soft" : "bg-sunken"}`}>
                  <p suppressHydrationWarning className="mb-0.5 text-[11px] text-ink-3">
                    {who} ·{" "}
                    {new Date(c.created_at).toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                  <p className="whitespace-pre-wrap text-ink">{c.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mb-3 text-sm text-ink-3">Todavía no hay comentarios sobre esta sesión.</p>
      )}
      {!readOnly && <form onSubmit={send} className="flex items-end gap-2">
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Escribe un comentario"
          placeholder="Escribe un comentario…"
          className="min-h-10 flex-1 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand"
        />
        <Button type="submit" variant="primary" disabled={pending || !text.trim()}>
          Enviar
        </Button>
      </form>}
      {error && <p role="alert" className="mt-1 text-sm text-bad-text">{error}</p>}
    </div>
  );
}
