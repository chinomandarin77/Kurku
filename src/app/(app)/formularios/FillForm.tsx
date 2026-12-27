"use client";

import { useState, useTransition } from "react";
import { rajdhani } from "../fonts";
import { Button, Card } from "../ui";
import type { Answers, Form } from "@/lib/forms";
import QuestionField from "./QuestionField";
import { submitResponse } from "./actions";

/** El deportista responde un formulario (o edita su respuesta de hoy). */
export default function FillForm({ form, existing }: { form: Pick<Form, "id" | "title" | "description" | "questions">; existing: Answers | null }) {
  const [answers, setAnswers] = useState<Answers>(existing ?? {});
  const [done, setDone] = useState(!!existing);
  const [editing, setEditing] = useState(!existing);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await submitResponse(form.id, answers);
      if (r.error) return setError(r.error);
      setDone(true);
      setEditing(false);
    });
  }

  return (
    <Card className={done && !editing ? "border-ok/40 bg-ok-soft" : ""}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className={`${rajdhani.className} text-lg font-bold`}>{form.title}</h2>
          {form.description && <p className="text-sm text-ink-3">{form.description}</p>}
        </div>
        {done && !editing && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-ok-text">Listo ✓</span>
            <button type="button" onClick={() => setEditing(true)} className="text-sm text-ink-3 hover:text-ink hover:underline">
              Editar
            </button>
          </div>
        )}
      </div>

      {editing && (
        <form onSubmit={send} className="mt-4 space-y-5">
          {form.questions.map((q) => (
            <QuestionField key={q.id} q={q} value={answers[q.id] ?? undefined} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v ?? null }))} />
          ))}
          {error && <p className="text-sm text-bad-text">{error}</p>}
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Enviando…" : "Enviar"}
          </Button>
        </form>
      )}
    </Card>
  );
}
