import type { Profile } from "@/lib/auth";
import { can, canOpenCalendar } from "@/lib/staff-access";

// Herramientas que el admin puede prender/apagar en el nav del equipo.
// Las que no están acá (Página del equipo, Panel, Miembros) van siempre.
// (Atletas, Lesiones y Entrenamientos ya no están en el menú: los
// deportistas se ven desde Equipos.)
export const OPTIONAL_MODULES = [
  { key: "rutina", href: "/rutina", label: "Plan físico" },
  { key: "calendario", href: "/calendario", label: "Calendario" },
  { key: "salud", href: "/salud", label: "Salud" },
  { key: "mensajes", href: "/mensajes", label: "Mensajes" },
  { key: "noticias", href: "/noticias", label: "Noticias" },
] as const;

export type NavItem = { key: string; href: string; label: string };
export type NavGroup = { title?: string; items: NavItem[] };

const ATHLETE_PRIMARY: NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Hoy" },
  { key: "rutina", href: "/rutina", label: "Plan físico" },
  { key: "calendario", href: "/calendario", label: "Calendario" },
  { key: "pagina-equipo", href: "/pagina-equipo", label: "Equipo" },
  { key: "mensajes", href: "/mensajes", label: "Mensajes" },
];
const ATHLETE_MORE: NavItem[] = [
  { key: "sesiones", href: "/sesiones", label: "Mis sesiones" },
  { key: "formularios", href: "/formularios", label: "Formularios" },
  { key: "salud", href: "/salud", label: "Salud" },
  { key: "noticias", href: "/noticias", label: "Noticias" },
  { key: "cuenta", href: "/cuenta", label: "Mi cuenta" },
];

// Staff: menú estilo XPS. "Equipos" es la puerta de entrada a cada
// deportista (columnas Equipos → Deportistas → secciones del atleta).
// Lesiones y Entrenamientos salen del menú (las rutas siguen existiendo).
const S = {
  dashboard: { key: "dashboard", href: "/dashboard", label: "Panel" },
  equipos: { key: "equipos", href: "/equipos", label: "Equipos" },
  mensajes: { key: "mensajes", href: "/mensajes", label: "Mensajes" },
  calendario: { key: "calendario", href: "/calendario", label: "Calendario del equipo" },
  rutina: { key: "rutina", href: "/rutina", label: "Plan físico" },
  formularios: { key: "formularios", href: "/formularios", label: "Formularios" },
  salud: { key: "salud", href: "/salud", label: "Salud" },
  noticias: { key: "noticias", href: "/noticias", label: "Noticias" },
  paginaEquipo: { key: "pagina-equipo", href: "/pagina-equipo", label: "Página del equipo" },
  miembros: { key: "miembros", href: "/equipo/miembros", label: "Miembros" },
  cuenta: { key: "cuenta", href: "/cuenta", label: "Mi cuenta" },
} satisfies Record<string, NavItem>;

const ALWAYS = new Set(["equipos", "miembros", "cuenta"]);

export function navFor(
  profile: Pick<Profile, "role" | "access">,
  hidden: Set<string>
): { primary: NavItem[]; more: NavItem[]; groups: NavGroup[] } {
  const { role } = profile;
  const allowed = (key: string) =>
    role === "athlete" ||
    (key === "calendario"
      ? canOpenCalendar(profile)
      : key === "rutina"
        ? can(profile, "plan")
        : key === "salud" || key === "formularios"
          ? can(profile, key)
          : true);
  const drop = (items: NavItem[]) => items.filter((i) => (ALWAYS.has(i.key) || !hidden.has(i.key)) && allowed(i.key));

  if (role === "athlete") {
    const primary = drop(ATHLETE_PRIMARY);
    const more = drop(ATHLETE_MORE);
    return { primary, more, groups: [{ items: primary }, { title: "Más", items: more }] };
  }

  const groups: NavGroup[] = [
    { items: drop([S.dashboard, S.equipos, S.mensajes]) },
    { title: "Espacio de trabajo", items: drop([S.calendario, S.rutina, S.formularios, S.salud, S.noticias]) },
    {
      title: "Equipo",
      items: drop([S.paginaEquipo, ...(role === "admin" ? [S.miembros] : []), S.cuenta]),
    },
  ].filter((g) => g.items.length > 0);

  // móvil: barra inferior con lo más usado, el resto en "Más"
  const all = groups.flatMap((g) => g.items);
  const primaryKeys = ["dashboard", "equipos", "calendario", "mensajes"];
  const primary = primaryKeys
    .map((k) => all.find((i) => i.key === k))
    .filter((i): i is NavItem => !!i)
    .map((i) => (i.key === "calendario" ? { ...i, label: "Calendario" } : i));
  const more = all.filter((i) => !primaryKeys.includes(i.key));
  return { primary, more, groups };
}
