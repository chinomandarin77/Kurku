import { can, canOpenCalendar } from "@/lib/staff-access";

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

type Who = Parameters<typeof can>[0];
/** Secciones que este miembro del staff puede abrir (según sus permisos). */
export const canSee = (p: Who, seg: AthleteSection): boolean =>
  seg === "calendario"
    ? canOpenCalendar(p)
    : seg === "carga"
      ? can(p, "calendario")
      : seg === "rutina"
        ? can(p, "plan")
        : seg === "salud"
          ? can(p, "salud") || can(p, "formularios")
          : seg === "datos"
            ? can(p, "deportistas", "edit")
            : true;

export const isSection = (s: string | undefined | null): s is NonNullable<AthleteSection> =>
  !!s && ATHLETE_SECTIONS.some((x) => x.seg === s);
