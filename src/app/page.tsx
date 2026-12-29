import Image from "next/image";
import Link from "next/link";
import HeroBackground from "./HeroBackground";
import KurkuGlobe from "./KurkuGlobe";
import Reveal from "./Reveal";
import { display, mono } from "./fonts";
import { createClient } from "@/lib/supabase/server";

const SIGNUP = "/login?modo=registro";

const SITUATIONS = [
  {
    when: "Lunes, 7:00. Tienes 14 deportistas y no sabes cómo llegan.",
    what: "Abres el panel y ves quién durmió mal, a quién le duele algo y quién viene con más carga de lo habitual. Ajustas antes de entrenar.",
  },
  {
    when: "Cambió el viento, el campo o el horario.",
    what: "Arrastras la sesión a otro día en el calendario. Todo el grupo la ve en su celular, y el que usa Google Calendar también.",
  },
  {
    when: "Cada uno tiene su plan físico y repetirlo te toma horas.",
    what: "Copias la semana a los demás, le subes un 5 % de peso y corriges solo lo distinto. Cada ejercicio lleva su nota y su video.",
  },
  {
    when: "Faltan dos semanas para el campeonato.",
    what: "Comparas la carga planificada con lo que hicieron y con cómo respondieron. Decides a quién bajarle y quién tiene margen.",
  },
  {
    when: "Un deportista entrena fuera, en otra ciudad.",
    what: "Marca lo que hizo, con minutos y esfuerzo del 1 al 10. Le comentas la sesión ahí mismo, sin perderlo en el chat.",
  },
  {
    when: "El fisio y el coach manejan información distinta.",
    what: "Los dos entran al mismo equipo: lesiones, sesiones, plan físico y salud están en la misma ficha.",
  },
];

const SPORTS = [
  { name: "Vela", who: "Optimist, ILCA, 420, Snipe, equipos de regata", detail: "Días de agua y de gimnasio en un mismo calendario, regatas con prioridad y ciclos de preparación." },
  { name: "Remo", who: "Clubes, botes y selecciones", detail: "Bloques de agua, ergómetro y fuerza, con grupos por bote o por categoría." },
  { name: "Fútbol formativo", who: "Academias y categorías menores", detail: "Una sesión para toda la categoría, plan aparte para quien vuelve de una lesión y control de quién llega cansado." },
  { name: "Crossfit y fuerza", who: "Boxes y grupos de competencia", detail: "Series, repeticiones y kilos por semana, con historial de peso y video de cada ejercicio." },
  { name: "Natación, atletismo y triatlón", who: "Grupos con entrenador", detail: "La parte física, el descanso y la respuesta del grupo. El reloj suma, pero no es obligatorio." },
  { name: "Clubes con varios deportes", who: "Coordinadores y jefes de equipo", detail: "Un equipo por disciplina, y el mismo preparador puede llevar varios desde una sola cuenta." },
];

const STEPS = [
  { title: "Creas tu cuenta y tu equipo", body: "Pones el nombre, el lugar y el logo. Si trabajas con más gente, invitas a tu staff por correo." },
  { title: "Agregas a tus deportistas", body: "Escribes su nombre y su correo. Les llega una invitación personal: eligen su contraseña y ya están en tu equipo." },
  { title: "Planificas y ves cómo responden", body: "Armas el calendario y el plan físico. Ellos registran lo que hacen y cómo se sienten; tú ves quién necesita un ajuste." },
];

const ROLES = [
  {
    title: "Preparador o jefe de equipo",
    points: ["Calendario del equipo, por grupos o por persona", "Plan físico con videos, copiar semanas y carga planificada", "Lectura de cómo responde cada deportista", "Formularios propios, lesiones y mensajes"],
  },
  {
    title: "Deportista",
    points: ["Ve qué le toca hoy desde el celular", "Marca sus ejercicios y anota los kilos", "Registra sueño, ánimo y dolor en un minuto", "Conecta su reloj, si tiene"],
  },
];

const cta =
  "cut-corner inline-flex items-center justify-center bg-[#FF5A36] font-semibold text-[#05080D] transition hover:bg-[#ff7154] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className={`${display.className} max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl`}>{children}</h2>;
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
            <a href="#situaciones" className="hidden text-white/80 hover:text-white lg:inline">Situaciones</a>
            <a href="#deportes" className="hidden text-white/80 hover:text-white lg:inline">Deportes</a>
            <a href="#como-funciona" className="hidden text-white/80 hover:text-white lg:inline">Cómo funciona</a>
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

      <section id="ejemplo" className="scroll-mt-6 px-5 py-16 sm:px-12 lg:py-24">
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

      <section id="situaciones" className="scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <H2>Situaciones que seguro conoces</H2>
          <dl className="mt-10 divide-y divide-white/10 border-y border-white/10">
            {SITUATIONS.map((s) => (
              <div key={s.when} className="grid gap-2 py-6 md:grid-cols-2 md:gap-12">
                <dt className={`${display.className} text-xl font-semibold leading-snug`}>{s.when}</dt>
                <dd className="text-white/70">{s.what}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="deportes" className="scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <H2>Nació en la vela. Sirve para cualquier grupo.</H2>
            <p className="mt-4 text-white/70">
              La carga se mide con esfuerzo por minutos, así que funciona en el agua, en la cancha o en el gimnasio, aunque nadie use reloj.
            </p>
            <div className="relative mt-8 aspect-[4/3] overflow-hidden">
              <Image src="/hero/fleet-start.jpg" alt="Salida de una regata ILCA con varios países" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
            </div>
          </div>
          <ul className="divide-y divide-white/10 border-y border-white/10">
            {SPORTS.map((s) => (
              <li key={s.name} className="py-5">
                <h3 className={`${display.className} text-xl font-semibold`}>{s.name}</h3>
                <p className="mt-0.5 text-sm text-[#ff8a6e]">{s.who}</p>
                <p className="mt-2 text-white/70">{s.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="como-funciona" className="scroll-mt-6 border-t border-white/10 px-5 py-16 sm:px-12 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <H2>Cómo se empieza</H2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className={`${mono.className} text-sm text-[#ff8a6e]`}>Paso {i + 1}</span>
                <h3 className={`${display.className} mt-2 text-xl font-semibold`}>{s.title}</h3>
                <p className="mt-2 text-white/70">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-16 grid gap-10 border-t border-white/10 pt-12 md:grid-cols-2">
            {ROLES.map((r) => (
              <div key={r.title}>
                <h3 className={`${display.className} text-2xl font-semibold`}>{r.title}</h3>
                <ul className="mt-4 space-y-2.5 text-white/75">
                  {r.points.map((p) => (
                    <li key={p} className="flex gap-3">
                      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 bg-[#FF5A36]" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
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
