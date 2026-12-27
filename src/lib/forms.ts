import { localNow } from "@/lib/date";
// Formularios que arma el coach (migración 0023_forms_groups_invites.sql).

export type QuestionType = "scale" | "number" | "text" | "choice" | "yesno";

export type Question = {
  id: string;
  type: QuestionType;
  label: string;
  required?: boolean;
  /** scale: rango (por defecto 1..5) */
  min?: number;
  max?: number;
  /** choice: opciones */
  options?: string[];
};

export type Form = {
  id: string;
  team_id: string;
  title: string;
  description: string | null;
  questions: Question[];
  assign_all: boolean;
  /** 0 = domingo … 6 = sábado */
  weekdays: number[];
  active: boolean;
};

export type Answers = Record<string, string | number | boolean | null>;

export const QUESTION_TYPES: { type: QuestionType; label: string; hint: string }[] = [
  { type: "scale", label: "Escala", hint: "Del 1 al 5, del 1 al 10…" },
  { type: "yesno", label: "Sí / No", hint: "Una respuesta rápida" },
  { type: "choice", label: "Opciones", hint: "Elige una de varias" },
  { type: "number", label: "Número", hint: "Horas, kg, minutos…" },
  { type: "text", label: "Texto libre", hint: "Comentarios" },
];

export const WEEKDAYS_ES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
/** orden de la semana empezando en lunes */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function scaleRange(q: Question) {
  const min = Number.isFinite(q.min) ? Number(q.min) : 1;
  const max = Number.isFinite(q.max) ? Number(q.max) : 5;
  return { min, max: Math.max(min + 1, Math.min(max, min + 20)) };
}

export function weekdaysLabel(days: number[]) {
  if (days.length === 7) return "Todos los días";
  const set = new Set(days);
  if ([1, 2, 3, 4, 5].every((d) => set.has(d)) && days.length === 5) return "De lunes a viernes";
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => WEEKDAYS_ES[d]).join(", ") || "Ningún día";
}

/** ¿Le toca este formulario a este deportista en este día? */
export function formAppliesTo(form: Form, athleteId: string, weekday: number, assigned: Set<string>) {
  return form.active && form.weekdays.includes(weekday) && (form.assign_all || assigned.has(`${form.id}:${athleteId}`));
}

/** Texto corto de una respuesta, para tablas e historial. */
export function answerText(q: Question, v: Answers[string] | undefined) {
  if (v === undefined || v === null || v === "") return "—";
  if (q.type === "yesno") return v === true || v === "true" ? "Sí" : "No";
  if (q.type === "scale") {
    const { max } = scaleRange(q);
    return `${v}/${max}`;
  }
  return String(v);
}

/** Limpia y valida lo que manda el formulario del deportista. */
export function parseAnswers(questions: Question[], raw: Record<string, unknown>): { answers: Answers; error?: string } {
  const answers: Answers = {};
  for (const q of questions) {
    const v = raw[q.id];
    const empty = v === undefined || v === null || v === "";
    if (empty) {
      if (q.required) return { answers, error: `Falta responder: ${q.label}` };
      answers[q.id] = null;
      continue;
    }
    switch (q.type) {
      case "scale": {
        const n = Number(v);
        const { min, max } = scaleRange(q);
        if (!Number.isInteger(n) || n < min || n > max) return { answers, error: `Valor fuera de rango: ${q.label}` };
        answers[q.id] = n;
        break;
      }
      case "number": {
        const n = Number(String(v).replace(",", "."));
        if (!Number.isFinite(n)) return { answers, error: `Número inválido: ${q.label}` };
        answers[q.id] = n;
        break;
      }
      case "yesno":
        answers[q.id] = v === true || v === "true";
        break;
      case "choice":
        if (!(q.options ?? []).includes(String(v))) return { answers, error: `Opción inválida: ${q.label}` };
        answers[q.id] = String(v);
        break;
      default:
        answers[q.id] = String(v).slice(0, 2000);
    }
  }
  return { answers };
}

/** Limpia las preguntas que arma el coach antes de guardarlas. */
export function cleanQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  const out: Question[] = [];
  for (const r of raw.slice(0, 40)) {
    if (!r || typeof r !== "object") continue;
    const q = r as Partial<Question>;
    const label = String(q.label ?? "").trim().slice(0, 200);
    const type = QUESTION_TYPES.some((t) => t.type === q.type) ? (q.type as QuestionType) : "text";
    if (!label) continue;
    const id = /^[a-z0-9_-]{1,40}$/i.test(String(q.id)) ? String(q.id) : `q${out.length + 1}_${Date.now().toString(36)}`;
    const item: Question = { id, type, label, required: !!q.required };
    if (type === "scale") {
      const { min, max } = scaleRange(q as Question);
      item.min = min;
      item.max = max;
    }
    if (type === "choice") {
      item.options = (q.options ?? []).map((o) => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 12);
      if (item.options.length < 2) continue;
    }
    out.push(item);
  }
  // ids únicos
  const seen = new Set<string>();
  return out.map((q, i) => (seen.has(q.id) ? { ...q, id: `${q.id}_${i}` } : (seen.add(q.id), q)));
}

/** Formulario de ejemplo para empezar (wellness diario). */
export const FORM_TEMPLATE: Pick<Form, "title" | "description" | "questions"> = {
  title: "Wellness diario",
  description: "Toma 30 segundos. Respóndelo antes de entrenar.",
  questions: [
    { id: "sueno", type: "scale", label: "¿Cómo dormiste?", min: 1, max: 5, required: true },
    { id: "fatiga", type: "scale", label: "Nivel de fatiga", min: 1, max: 5, required: true },
    { id: "animo", type: "scale", label: "Estado de ánimo", min: 1, max: 5, required: true },
    { id: "dolor", type: "yesno", label: "¿Tienes algún dolor o molestia?" },
    { id: "comentario", type: "text", label: "Comentario para tu coach" },
  ],
};

/** Fecha local "YYYY-MM-DD" (el deportista responde "hoy" en su zona). */
export function localYmd(d = localNow()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
