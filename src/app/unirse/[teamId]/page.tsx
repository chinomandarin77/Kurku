import Link from "next/link";
import { display } from "../../fonts";

export const metadata = { title: "Entra con tu invitación · Kurku" };

// El link general del equipo ya no da acceso (migración 0031). Esta página
// queda para quien todavía tenga uno guardado.
export default function UnirsePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-canvas px-6 py-16 text-ink">
      <Link href="/" className={`${display.className} mb-10 flex items-center gap-2 text-xl font-bold`}>
        <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
        KURKU
      </Link>
      <div className="w-full max-w-sm rounded-card border border-line bg-surface p-8 text-center shadow-card">
        <h1 className={`${display.className} text-2xl font-bold`}>Ahora se entra con invitación</h1>
        <p className="mt-3 text-sm text-ink-2">
          Tu preparador crea tu ficha y te manda un enlace personal por correo o WhatsApp. Pídeselo: con ese enlace solo eliges tu contraseña.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-brand-text hover:underline">
          Ya tengo cuenta
        </Link>
      </div>
    </main>
  );
}
