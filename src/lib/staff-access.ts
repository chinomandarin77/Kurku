// Permisos del staff por área (migración 0032). La base los hace cumplir con RLS;
// aquí solo se decide qué se muestra. `access` en null = acceso completo.

export type Level = "none" | "view" | "edit";
export type Area = "calendario" | "plan" | "salud" | "formularios" | "deportistas" | "equipo";
export type StaffAccess = Record<Area, Level>;

/** `min`: lo que ve todo el equipo no se puede ocultar. */
export const AREAS: { key: Area; label: string; hint: string; min?: "view" }[] = [
  { key: "calendario", label: "Calendario y carga", hint: "Eventos, sesiones, RPE y comentarios" },
  { key: "plan", label: "Plan físico", hint: "Ejercicios, pesos y archivos" },
  { key: "salud", label: "Salud y lesiones", hint: "Sueño, dolor, reloj y lesiones" },
  { key: "formularios", label: "Formularios", hint: "Preguntas y respuestas" },
  { key: "deportistas", label: "Fichas y grupos", hint: "Datos personales e invitaciones", min: "view" },
  { key: "equipo", label: "Página del equipo", hint: "Avisos y archivos", min: "view" },
];

export const LEVEL_LABEL: Record<Level, string> = { none: "No ve", view: "Solo ve", edit: "Puede editar" };

export const all = (level: Level) =>
  Object.fromEntries(AREAS.map((a) => [a.key, level === "none" && a.min ? a.min : level])) as StaffAccess;

/** Perfiles sugeridos: rellenan el formulario y luego se ajustan área por área. */
export const PRESETS: { title: string; role: "coach" | "fisico" | "nutricionista"; access: StaffAccess }[] = [
  { title: "Co-coach", role: "coach", access: all("edit") },
  { title: "Entrenador técnico", role: "coach", access: { ...all("view"), calendario: "edit", equipo: "edit" } },
  { title: "Coach de agua", role: "coach", access: { ...all("view"), calendario: "edit", equipo: "edit" } },
  { title: "Preparador físico", role: "fisico", access: { ...all("view"), plan: "edit", formularios: "edit" } },
  { title: "Nutricionista", role: "nutricionista", access: { ...all("view"), formularios: "edit" } },
  { title: "Fisioterapeuta", role: "coach", access: { ...all("view"), salud: "edit", formularios: "edit" } },
  { title: "Supervisor", role: "coach", access: all("view") },
];

/** Datos que llegan del navegador o de la base → permisos válidos (null = completo). */
export function cleanAccess(raw: unknown): StaffAccess | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out = Object.fromEntries(
    AREAS.map((a) => [a.key, r[a.key] === "edit" || r[a.key] === "view" ? r[a.key] : (a.min ?? "none")]),
  ) as StaffAccess;
  return AREAS.every((a) => out[a.key] === "edit") ? null : out;
}

type Who = { role: string; access?: StaffAccess | null } | null | undefined;

/** ¿Este miembro del staff puede ver (o editar) el área? Un deportista nunca pasa por aquí. */
export function can(p: Who, area: Area, level: "view" | "edit" = "view"): boolean {
  if (!p || p.role === "athlete") return false;
  if (p.role === "admin" || !p.access) return true;
  const has = p.access[area];
  return has === "edit" || (level === "view" && has === "view");
}

/** Las lesiones son del área de salud; el resto de eventos, del calendario. */
export const eventArea = (kind: string): Area => (kind === "injury" ? "salud" : "calendario");

/** Quien registra lesiones necesita el calendario aunque no vea el resto. */
export const canOpenCalendar = (p: Who) => can(p, "calendario") || can(p, "salud", "edit");

/** "Ve: Salud, Plan físico · Edita: Formularios" */
export function accessSummary(access: StaffAccess | null | undefined): string {
  if (!access) return "Acceso completo";
  const list = (l: Level) => AREAS.filter((a) => access[a.key] === l).map((a) => a.label.toLowerCase());
  return [
    list("edit").length ? `Edita ${list("edit").join(", ")}` : "",
    list("view").length ? `Solo ve ${list("view").join(", ")}` : "",
    list("none").length ? `No ve ${list("none").join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
