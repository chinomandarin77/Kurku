// Secciones de cada deportista (tercera columna). `seg` = carpeta de la ruta.
export const ATHLETE_SECTIONS = [
  { seg: null, label: "Resumen", icon: "dashboard" },
  { seg: "calendario", label: "Calendario", icon: "calendario" },
  { seg: "carga", label: "Carga y sesiones", icon: "entrenamientos" },
  { seg: "rutina", label: "Plan físico", icon: "rutina" },
  { seg: "salud", label: "Salud y formularios", icon: "salud" },
  { seg: "datos", label: "Datos personales", icon: "perfil" },
] as const;

export type AthleteSection = (typeof ATHLETE_SECTIONS)[number]["seg"];

export const isSection = (s: string | undefined | null): s is NonNullable<AthleteSection> =>
  !!s && ATHLETE_SECTIONS.some((x) => x.seg === s);
