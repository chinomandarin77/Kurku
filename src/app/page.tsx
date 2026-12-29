import Link from "next/link";
import HeroBackground from "./HeroBackground";
import KurkuGlobe from "./KurkuGlobe";
import Reveal from "./Reveal";
import { display, mono } from "./fonts";
import { createClient } from "@/lib/supabase/server";

const SIGNUP = "/login?modo=registro";

const STEPS = [
  { title: "Crea tu equipo", body: "Nombre, lugar y logo. Si trabajas con más gente, invitas a tu staff por correo." },
  { title: "Invita a tus deportistas", body: "Escribes su nombre y su correo. Les llega su acceso personal." },
  { title: "Planifica y mira cómo llegan", body: "Ellos registran lo que hacen y cómo se sienten. Tú ves quién necesita un ajuste." },
];

type Icon = "sail" | "pulse" | "calendar" | "flag" | "dumbbell" | "heart" | "form" | "oar" | "ball" | "wave" | "grid";

/** Recuadros de la portada. `slot` = ubicación en la grilla de 4 columnas (desde lg). */
const FEATURES: { title: string; body: string; icon: Icon; slot: string }[] = [
  { title: "Deportistas y equipo", body: "La ficha de cada uno, sus grupos y tu staff, cada quien con los permisos que elijas.", icon: "sail", slot: "lg:col-span-2 lg:row-span-2" },
  { title: "Carga y recuperación", body: "Esfuerzo por minutos, sueño y dolor. Con reloj o sin él.", icon: "pulse", slot: "lg:col-span-2" },
  { title: "Calendario", body: "Arrastra y todo el equipo lo ve.", icon: "calendar", slot: "" },
  { title: "Mensajes", body: "Comenta cada sesión y avisa al equipo.", icon: "flag", slot: "" },
  { title: "Plan físico", body: "Una o varias sesiones por día, con series, kilos y video. Copia semanas enteras.", icon: "dumbbell", slot: "lg:col-span-2" },
  { title: "Salud y lesiones", body: "Check-in diario y seguimiento.", icon: "heart", slot: "" },
  { title: "Formularios", body: "Tus preguntas, los días que quieras.", icon: "form", slot: "" },
];

const SPORTS: { name: string; body: string; icon: Icon }[] = [
  { name: "Vela", body: "Agua, gimnasio y regatas en un mismo calendario.", icon: "sail" },
  { name: "Remo", body: "Bloques de agua, ergómetro y fuerza por bote.", icon: "oar" },
  { name: "Fútbol formativo", body: "Una sesión para todos y plan aparte para quien vuelve de una lesión.", icon: "ball" },
  { name: "Crossfit y fuerza", body: "Series, repeticiones y kilos, con historial.", icon: "dumbbell" },
  { name: "Natación, atletismo y triatlón", body: "La parte física, el descanso y la respuesta del grupo.", icon: "wave" },
  { name: "Clubes multideporte", body: "Un equipo por disciplina, desde una sola cuenta.", icon: "grid" },
];

const ICON_PATHS: Record<Icon, React.ReactNode> = {
  sail: <><path d="M12 2v14" /><path d="M12 4l7 9h-7z" /><path d="M6 16h12l-1.6 4H7.6z" /><path d="M3 20.5c2.2 1.2 4.4 1.2 6.5 0s4.3-1.2 6.5 0 4.3 1.2 6.5 0" /></>,
  pulse: <path d="M22 12h-4l-3 9-6-18-3 9H2" />,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  flag: <><path d="M6 3v18" /><path d="M6 4.5l10 3.5-10 3.5z" /></>,
  dumbbell: <path d="M7 6v12M17 6v12M3.5 9v6M20.5 9v6M7 12h10" />,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z" />,
  form: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8.5l1.2 1.2L11.5 7.5M8 15l1.2 1.2 2.3-2.2M14 9h2.5M14 15.5h2.5" /></>,
  oar: <><path d="M4 20L15 9" /><path d="M14 6.5c2-3 5-4 6.5-3s0 4.5-3 6.5z" /><path d="M2 21.5c2 .8 4 .8 6 0s4-.8 6 0 4 .8 6 0" /></>,
  ball: <><circle cx="12" cy="12" r="9.5" /><path d="M12 7.5l4.3 3.1-1.6 5h-5.400l-1.6-5zM12 7.5v-5M16.3 10.6l4.800-1.5M14.700 15.6l2.9 4M9.3 15.6l-2.9 4M7.700 10.6L2.9 9.100" /></>,
  wave: <path d="M2 8c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6-.8M2 13c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6-.8M2 18c2.5-2 4.5-2 7 0s4.5 2 7 0 4-2 6-.8" />,
  grid: <><rect x="3" y="3" width="7.5" height="7.5" rx="1" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1" /></>,
};

function IconBox({ icon, big = false }: { icon: Icon; big?: boolean }) {
  return (
    <span className={`flex shrink-0 items-center justify-center border border-[#FF5A36]/30 bg-[#FF5A36]/[0.08] ${big ? "h-14 w-14" : "h-11 w-11"}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={`text-[#FF5A36] ${big ? "h-7 w-7" : "h-6 w-6"}`} aria-hidden>
        {ICON_PATHS[icon]}
      </svg>
    </span>
  );
}

const BOX =
  "hud-frame cut-corner group relative flex h-full flex-col overflow-hidden border border-[#FF5A36]/25 bg-white/[0.04] p-5 text-[#FF5A36] transition duration-300 hover:-translate-y-1 hover:border-[#FF5A36]/60 hover:bg-white/[0.07]";

const cta =
  "cut-corner inline-flex items-center justify-center bg-[#FF5A36] font-semibold text-[#05080D] transition hover:bg-[#ff7154] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className={`${display.className} max-w-3xl text-3xl font-bold uppercase leading-none tracking-tight sm:text-5xl`}>{children}</h2>;
}

/** Vista del producto con datos inventados, rotulada como ejemplo. */
function Example() {
  const weeks = [
    { load: 52, sleep: 82 },
    { load: 60, sleep: 80 },
    { load: 66, sleep: 78 },
    { load: 48, sleep: 84 },
    { load: 70, sleep: 76 },
    { load: 92, sleep: 58 },
  ];
  const team = [
    { name: "Lucía M.", state: "Responde como se espera", tone: "bg-ok-soft text-ok-text" },
    { name: "Diego R.", state: "Conviene bajar la carga", tone: "bg-bad-soft text-bad-text" },
    { name: "Valeria P.", state: "Tiene margen para subir", tone: "bg-ok-soft text-ok-text" },
    { name: "Joaquín S.", state: "Para vigilar", tone: "bg-warn-soft text-warn-text" },
  ];
  return (
    <figure>
      <div className="grid gap-px overflow-hidden rounded-xl bg-line text-ink shadow-2xl shadow-black/50 md:grid-cols-[1fr_1.3fr]">
        <div className="bg-surface p-5 sm:p-6">
          <p className="text-sm font-semibold">Tu equipo hoy</p>
          <ul className="mt-4 space-y-3">
            {team.map((t) => (
              <li key={t.name} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">{t.name}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${t.tone}`}>{t.state}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-surface p-5 sm:p-6">
          <p className="text-sm font-semibold">Diego R. · últimas 6 semanas</p>
          <div className="mt-4 grid grid-cols-2 gap-6">
            {(["load", "sleep"] as const).map((k) => (
              <div key={k}>
                <p className="text-xs text-ink-2">{k === "load" ? "Carga de entrenamiento" : "Horas de sueño"}</p>
                <div className="mt-2 flex h-24 items-end gap-1.5 border-b border-line">
                  {weeks.map((w, i) => (
                    <span key={i} className={`flex-1 rounded-t-[3px] ${i === 5 ? "bg-[#d64520]" : "bg-[#ffb8a6]"}`} style={{ height: `${w[k]}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink-2">
            Subió la carga y bajó el sueño: <strong className="text-ink">conviene aflojar antes del fin de semana.</strong>
          </p>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-white/60">Ejemplo con datos ficticios.</figcaption>
    </figure>
  );
}

export default async function Home() {
  const supabase = await createClient();
  const { data: teams } = await supabase.rpc("public_teams_directory");

  return (
    <main className="flex flex-1 flex-col bg-[#05080D] text-[#EAF2F6]">
      <div className="relative flex min-h-[92vh] flex-col overflow-hidden">
        <HeroBackground />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,#05080D_0%,rgba(5,8,13,0.85)_35%,rgba(5,8,13,0.45)_60%,rgba(5,8,13,0.1)_80%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#05080D] via-transparent to-transparent" />

        <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-5 sm:px-12">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
            <span className={`${display.className} text-xl font-bold tracking-tight`}>KURKU</span>
          </div>
          <nav className="flex items-center gap-4 text-sm font-medium sm:gap-6">
            <a href="#como-funciona" className="hidden text-white/80 hover:text-white lg:inline">Cómo se empieza</a>
            <a href="#funciones" className="hidden text-white/80 hover:text-white lg:inline">Funciones</a>
            <a href="#deportes" className="hidden text-white/80 hover:text-white lg:inline">Deportes</a>
            <Link href="/login" className="whitespace-nowrap text-white/90 hover:text-white">Entrar</Link>
            <Link href={SIGNUP} className={`${cta} whitespace-nowrap px-4 py-2.5 text-sm sm:px-5`}>Crear cuenta</Link>
          </nav>
        </header>

        <section className="relative z-10 flex flex-1 flex-col justify-center px-5 py-14 sm:px-12">
          <h1 className={`${display.className} max-w-4xl text-[2.5rem] font-bold leading-[1.02] tracking-tight sm:text-7xl`}>
            Planifica a tu equipo y mira <span className="text-[#FF5A36]">cómo llega cada deportista</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/80">
            Calendario, plan físico, carga, sueño y mensajes en un solo lugar. Para preparadores, entrenadores y clubes. Funciona con reloj o sin él.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href={SIGNUP} className={`${cta} px-7 py-3.5 text-base`}>Crear mi equipo</Link>
            <a href="#ejemplo" className="text-sm font-medium text-white/90 underline underline-offset-4 hover:text-white">Ver un ejemplo</a>
          </div>
          <p className="mt-6 max-w-md text-sm text-white/70">
            ¿Eres deportista? Entra con la invitación que te manda tu preparador. No necesitas crear una cuenta aquí.
          </p>
        </section>
      </div>

      <section id="como-funciona" className="scroll-mt-6 px-5 pb-16 pt-6 sm:px-12 lg:pb-24">
        <div className="mx-auto max-w-6xl">
          <H2>Cómo se empieza</H2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className={BOX}>
                <span className={`${mono.className} text-5xl font-bold leading-none`}>{i + 1}</span>
                <h3 className={`${display.className} mt-5 text-2xl font-bold leading-tight text-[#EAF2F6]`}>{s.title}</h3>
                <p className="mt-2 text-white/70">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="funciones" className="radar-grid scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <H2>Todo tu equipo en un lugar</H2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:auto-rows-[minmax(150px,auto)] lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <li key={f.title} className={f.slot}>
                <div className={BOX}>
                  <IconBox icon={f.icon} big={i === 0} />
                  <h3 className={`${display.className} mt-4 font-bold leading-tight text-[#EAF2F6] ${i === 0 ? "text-3xl" : "text-xl"}`}>{f.title}</h3>
                  <p className={`mt-2 text-white/70 ${i === 0 ? "max-w-xs text-base" : "text-sm"}`}>{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="ejemplo" className="scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <H2>El plan, lo que hicieron y cómo respondieron</H2>
          <p className="mt-4 max-w-2xl text-white/70">
            Kurku cruza la carga de la semana con el sueño, el dolor, el ánimo y lo que contestan en tus formularios. Te dice a quién mirar primero; tú decides.
          </p>
          <Reveal className="mt-10">
            <Example />
          </Reveal>
        </div>
      </section>

      <section id="deportes" className="scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <H2>Nació en la vela. Sirve para cualquier grupo.</H2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SPORTS.map((s) => (
              <li key={s.name}>
                <div className={BOX}>
                  <IconBox icon={s.icon} />
                  <h3 className={`${display.className} mt-4 text-xl font-bold leading-tight text-[#EAF2F6]`}>{s.name}</h3>
                  <p className="mt-2 text-sm text-white/70">{s.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-3xl text-sm text-white/70">
            Relojes: Garmin, Polar, COROS, Suunto, Oura y WHOOP entran por Intervals.icu, que es gratis. Los datos de salud de cada deportista solo los ve el staff de su equipo, y el resumen con inteligencia artificial necesita su autorización.
          </p>
        </div>
      </section>

      {!!teams?.length && (
        <section className="border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
          <div className="mx-auto max-w-6xl">
            <H2>Equipos que ya están en Kurku</H2>
            <div className="mt-8 h-[420px] w-full sm:h-[520px]">
              <KurkuGlobe teams={teams} />
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-white/10 px-5 py-16 text-center sm:px-12 lg:py-24">
        <div className="flex flex-col items-center">
          <H2>Arma tu equipo esta semana</H2>
          <p className="mt-4 max-w-md text-white/70">Crea tu cuenta, agrega a tus deportistas y planifica la primera sesión.</p>
          <Link href={SIGNUP} className={`${cta} mt-8 px-7 py-3.5 text-base`}>Crear mi equipo</Link>
        </div>
      </section>

      <footer className="flex flex-col items-center gap-4 border-t border-white/10 px-5 py-8 text-xs text-white/60 sm:flex-row sm:justify-between sm:px-12">
        <span className={`${display.className} text-base font-bold tracking-tight text-white`}>KURKU</span>
        <p>
          <Link href="/privacidad" className="hover:underline">Privacidad</Link> · <Link href="/terminos" className="hover:underline">Términos</Link> · ©{" "}
          {new Date().getFullYear()} Kurku
        </p>
      </footer>
    </main>
  );
}
