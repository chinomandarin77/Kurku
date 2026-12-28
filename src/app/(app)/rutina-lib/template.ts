import type { Days, DayPlan, Exercise, InfoSection } from "./types";

const blankExercises = (n: number): Exercise[] =>
  Array.from({ length: n }, () => ({ name: "", sets_reps: "", note: "", weighted: true }));

const gym = (title: string, focus = ""): DayPlan => ({ kind: "gym", title, focus, exercises: blankExercises(6) });

/** Semana tipo (misma estructura que la rutina de referencia): el staff solo llena lo que falta. */
export const ROUTINE_TEMPLATE: { title: string; subtitle: string; days: Days; info: InfoSection[] } = {
  title: "Mi rutina",
  subtitle: "",
  days: {
    "1": gym("Torso A"),
    "2": { kind: "other", title: "Surf o cardio", notes: "Zona 2, 45–90 min a ritmo de conversación." },
    "3": gym("Piernas y core"),
    "4": { kind: "other", title: "Navegar o surf", notes: "" },
    "5": gym("Torso B"),
    "6": gym("Hombros y brazos"),
    "0": { kind: "rest", title: "Descanso", notes: "Caminar o nadar tranquilo." },
  },
  info: [
    { title: "Objetivo", items: [""] },
    { title: "Reglas", items: [""] },
    { title: "Cardio y comida", items: [""] },
    { title: "Regata y progreso", items: [""] },
  ],
};

/** Quita secciones vacías antes de guardar. */
export const cleanInfo = (info: InfoSection[]): InfoSection[] =>
  (Array.isArray(info) ? info : [])
    .slice(0, 20)
    .map((s) => ({
      title: String(s.title ?? "").trim().slice(0, 120),
      items: (s.items ?? []).map((i) => String(i).trim().slice(0, 1000)).filter(Boolean).slice(0, 40),
    }))
    .filter((s) => s.title && s.items.length);
