import Link from "next/link";

export const metadata = { title: "Política de privacidad · Kurku" };

const SECTIONS: [string, string][] = [
  [
    "Qué datos guardamos",
    "Tu nombre, correo y foto; los datos de tu ficha deportiva (fecha de nacimiento, peso, clase, notas); y lo que registras o registra tu equipo: sueño, recuperación, pulso, ánimo, dolor muscular, lesiones, entrenamientos, rutinas, formularios y mensajes."
  ],
  [
    "Para qué",
    "Para que tú y el cuerpo técnico de tu equipo planifiquen el entrenamiento y sigan tu carga y tu salud. No vendemos tus datos ni los usamos para publicidad."
  ],
  [
    "Quién los ve",
    "Tú y el cuerpo técnico de tu equipo (administrador, coach, preparador físico y nutricionista). Las personas que administran Kurku pueden acceder para dar soporte."
  ],
  [
    "Proveedores",
    "Los datos se alojan en Supabase y la web en Vercel, con servidores que pueden estar fuera de tu país. Si conectas Intervals.icu o WHOOP, traemos desde allí tu sueño, tu recuperación, tu pulso y tus actividades; puedes desconectarlos en Mi cuenta. El staff de tu equipo ve esos datos, pero no tus claves."
  ],
  [
    "Inteligencia artificial",
    "Solo si lo autorizas en Mi cuenta, tu coach puede generar un resumen semanal enviando tus datos de entrenamiento, salud, formularios y reloj a Anthropic (Claude). Puedes retirar el permiso cuando quieras."
  ],
  [
    "Menores de edad",
    "Si eres menor, tu madre, padre o tutor debe autorizar el uso de Kurku antes de que registres datos de salud."
  ],
  [
    "Tus derechos",
    "Puedes pedir ver, corregir o borrar tus datos escribiendo al administrador de tu equipo, que trasladará el pedido a Kurku."
  ]
];

export default function Privacidad() {
  return (
    <main className="min-h-screen bg-canvas px-6 py-12 text-ink">
      <article className="mx-auto max-w-2xl space-y-6">
        <Link href="/" className="text-sm text-brand-text hover:underline">← Kurku</Link>
        <h1 className="text-3xl font-bold">Política de privacidad</h1>
        <p className="text-sm text-ink-3">Versión preliminar, diciembre de 2026.</p>
        {SECTIONS.map(([h, p]) => (
          <section key={h}>
            <h2 className="mb-1 font-bold">{h}</h2>
            <p className="text-sm leading-relaxed text-ink-2">{p}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
