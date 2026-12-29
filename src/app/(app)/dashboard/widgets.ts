import { can, canOpenCalendar } from "@/lib/staff-access";

// Tarjetas del Panel del coach. El orden de esta lista es el orden por defecto.
export const PANEL_WIDGETS = [
  { id: "alertas", label: "Alertas", hint: "Sobrecarga, dolor fuerte, lesiones" },
  { id: "respuesta", label: "Cómo llega cada deportista", hint: "Carga contra sueño, dolor, ánimo y reloj" },
  { id: "competencia", label: "Próxima competencia", hint: "Cuenta regresiva" },
  { id: "hoy", label: "Hoy", hint: "Lo planificado para hoy" },
  { id: "revisar", label: "Por revisar", hint: "Sesiones sin ver y comentarios nuevos" },
  { id: "formularios", label: "Formularios de hoy", hint: "Quién respondió" },
  { id: "bajas", label: "Lesiones y notas activas", hint: "Quién no está disponible" },
  { id: "carga", label: "Carga del equipo", hint: "RPE × minutos, agudo:crónico, monotonía" },
  { id: "proximos", label: "Próximos eventos", hint: "Los siguientes 14 días" },
] as const;

export type WidgetId = (typeof PANEL_WIDGETS)[number]["id"];
export const DEFAULT_WIDGETS: WidgetId[] = PANEL_WIDGETS.map((w) => w.id);
export const isWidget = (v: string): v is WidgetId => PANEL_WIDGETS.some((w) => w.id === v);

/** Tarjetas que tienen sentido con los permisos de esta persona. */
export function canUseWidget(p: Parameters<typeof can>[0], id: WidgetId): boolean {
  if (id === "alertas") return can(p, "calendario") || can(p, "salud");
  if (id === "respuesta") return can(p, "calendario") && can(p, "salud");
  if (id === "formularios") return can(p, "formularios");
  if (id === "bajas") return can(p, "salud") || canOpenCalendar(p);
  if (id === "revisar") return can(p, "calendario", "edit");
  return can(p, "calendario");
}
