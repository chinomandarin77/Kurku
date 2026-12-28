export type ExerciseFile = { path: string; name: string; type: string };

export type Exercise = {
  name: string;
  /** texto para mostrar ("4 × 8 por lado"). Se arma con sets/reps; en rutinas viejas es lo único que hay */
  sets_reps: string;
  sets?: number | null;
  /** texto: "8", "8-10", "30 s", "máx" */
  reps?: string;
  /** las repeticiones son de cada lado */
  per_side?: boolean;
  /** peso planificado, por repetición */
  kg?: number | null;
  rest_sec?: number | null;
  note?: string;
  weighted?: boolean; // default true
  video_url?: string;
  /** archivos en el bucket exercise-files */
  files?: ExerciseFile[];
};

export type DayPlan = {
  kind: "gym" | "other" | "rest";
  title: string;
  focus?: string;
  notes?: string; // solo para kind !== "gym"
  exercises?: Exercise[]; // solo para kind === "gym"
};

export type Days = Partial<Record<string, DayPlan>>; // clave "0".."6"

export type InfoSection = { title: string; items: string[] };

export type LogEntry = { id: string; kg: number | null; reps: number | null; logged_at: string };

export const WEEKDAY_LABEL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const WEEKDAY_SHORT = ["D", "L", "M", "M", "J", "V", "S"];
