import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/admin";

type Item = { href: string; label: string; hint?: string; external?: boolean };
const VIEWS: { n: number; title: string; who: string; items: Item[] }[] = [
  {
    n: 1,
    title: "Landing de Kurku",
    who: "Lo que ve cualquier visitante",
    items: [
      { href: "/", label: "Página de inicio" },
      { href: "/#como-funciona", label: "Cómo se empieza" },
    ],
  },
  {
    n: 2,
    title: "Admin de Kurku",
    who: "Nosotros: clientes y pagos",
    items: [
      { href: "/admin", label: "Clientes y suscripciones" },
      { href: "/admin/registro", label: "Registro de cambios" },
    ],
  },
  {
    n: 3,
    title: "Vista del coach",
    who: "Cuenta de coach o administrador de equipo",
    items: [
      { href: "/api/preview-role?role=coach", label: "Ver como coach", hint: "solo si eres administrador del equipo" },
      { href: "/dashboard", label: "Panel" },
      { href: "/equipos", label: "Equipos y deportistas" },
      { href: "/calendario", label: "Calendario del equipo" },
      { href: "/formularios", label: "Formularios" },
    ],
  },
  {
    n: 4,
    title: "Vista del deportista",
    who: "Solo plan físico, formularios, calendario y mensajes",
    items: [
      { href: "/api/preview-role?role=athlete", label: "Ver como deportista", hint: "solo si eres administrador del equipo" },
      { href: "/rutina", label: "Plan físico" },
      { href: "/formularios", label: "Formularios" },
      { href: "/calendario", label: "Calendario · Mes" },
      { href: "/calendario?vista=semana", label: "Calendario · Semana" },
      { href: "/calendario?vista=dia", label: "Calendario · Día" },
      { href: "/mensajes", label: "Mensajes" },
      { href: "/cuenta", label: "Mi cuenta (autorización de IA)" },
    ],
  },
];

export default async function VistasPage() {
  await requirePlatformAdmin();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Las 4 vistas de Kurku</h1>
        <p className="mt-1 text-sm text-ink-3">
          Accesos rápidos. Para “ver como” coach o deportista hay que ser administrador de un equipo; para volver a tu
          vista normal, usa “Ver como administrador” en el menú.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {VIEWS.map((v) => (
          <section key={v.n} className="rounded-xl border border-line bg-surface p-5">
            <h2 className="font-semibold">
              {v.n}. {v.title}
            </h2>
            <p className="mb-3 text-xs text-ink-3">{v.who}</p>
            <ul className="space-y-1.5 text-sm">
              {v.items.map((i) => (
                <li key={i.href}>
                  <Link href={i.href} className="text-brand-text hover:underline" prefetch={false}>
                    {i.label} →
                  </Link>
                  {i.hint && <span className="ml-2 text-xs text-ink-3">({i.hint})</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
