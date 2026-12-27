import Link from "next/link";

export const metadata = { title: "Términos de uso · Kurku" };

const SECTIONS: [string, string][] = [
  [
    "Qué es Kurku",
    "Una herramienta para que equipos deportivos planifiquen entrenamientos y registren información de sus deportistas."
  ],
  [
    "Tu cuenta",
    "Es personal. Cuida tu contraseña y no compartas tu link de acceso."
  ],
  [
    "Responsabilidad del equipo",
    "Quien administra el equipo debe tener permiso para registrar los datos de sus deportistas y, en el caso de menores, la autorización de sus padres o tutores."
  ],
  [
    "No es consejo médico",
    "Los indicadores de carga y los resúmenes son orientativos. Ante dolor o lesión, consulta a un profesional de la salud."
  ],
  [
    "Disponibilidad",
    "El servicio está en desarrollo y puede cambiar o interrumpirse."
  ]
];

export default function Terminos() {
  return (
    <main className="min-h-screen bg-canvas px-6 py-12 text-ink">
      <article className="mx-auto max-w-2xl space-y-6">
        <Link href="/" className="text-sm text-brand-text hover:underline">← Kurku</Link>
        <h1 className="text-3xl font-bold">Términos de uso</h1>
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
