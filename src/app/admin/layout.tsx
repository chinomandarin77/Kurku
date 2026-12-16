import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/admin";
import { display as rajdhani } from "../fonts";

// Back-office interno de Kurku. Solo para los de platform_admins.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requirePlatformAdmin();
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-canvas text-ink">
      <header className="flex items-center gap-4 bg-nav px-6 py-3 text-nav-ink sm:px-10">
        <Link href="/admin" className={`${rajdhani.className} flex items-center gap-2 text-lg font-bold`}>
          <span className="h-2.5 w-2.5 bg-brand" />
          KURKU · Admin
        </Link>
        <nav className="flex gap-1 text-sm">
          <Link href="/admin" className="rounded-lg px-3 py-1.5 hover:bg-nav-2">Clientes</Link>
          <Link href="/admin/vistas" className="rounded-lg px-3 py-1.5 hover:bg-nav-2">Las 4 vistas</Link>
          <Link href="/admin/registro" className="rounded-lg px-3 py-1.5 hover:bg-nav-2">Registro de cambios</Link>
        </nav>
        <span className="ml-auto hidden text-xs text-nav-ink-2 sm:block">{profile?.full_name}</span>
        <Link href="/dashboard" className="text-sm text-nav-ink-2 hover:text-nav-ink">
          Volver a la app →
        </Link>
      </header>
      <main className="flex-1 px-6 py-6 sm:px-10">{children}</main>
    </div>
  );
}
