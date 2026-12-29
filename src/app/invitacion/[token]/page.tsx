import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { accessSummary, cleanAccess } from "@/lib/staff-access";
import AcceptForm from "./AcceptForm";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLE: Record<string, string> = {
  admin: "administrador",
  coach: "coach",
  fisico: "preparador físico",
  nutricionista: "nutricionista",
};

// Destino del correo de invitación para staff (ver StaffInvite).
export default async function InvitacionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const info = UUID_RE.test(token)
    ? (await supabase.rpc("team_invite_info", { p_token: token }).maybeSingle<{ team_name: string; role: string; title?: string | null; access?: unknown }>()).data
    : null;
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: me } = user ? await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle() : { data: null };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#05080D] px-6 py-16 text-[#EAF2F6]">
      <div className="w-full max-w-sm border border-[#FF5A36]/20 bg-[#0D141E]/80 p-8 text-center">
        {!info ? (
          <>
            <h1 className="text-lg font-bold">Invitación no válida</h1>
            <p className="mt-2 text-sm text-white/60">El enlace ya se usó o no existe. Pídele a tu administrador uno nuevo.</p>
          </>
        ) : !user ? (
          <>
            <h1 className="text-lg font-bold">Te invitaron a {info.team_name}</h1>
            <p className="mt-2 text-sm text-white/60">Entra con el correo al que llegó la invitación para aceptarla.</p>
            <Link
              href={`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`}
              className="mt-5 inline-block w-full bg-[#FF5A36] px-4 py-3 text-sm font-semibold uppercase tracking-wide text-[#05080D]"
            >
              Iniciar sesión
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold">Te invitaron a {info.team_name}</h1>
            <p className="mb-5 mt-2 text-sm text-white/60">
              Entrarás como {info.title || (ROLE[info.role] ?? info.role)}. Cuenta: {user.email}
            </p>
            {!!info.access && <p className="-mt-3 mb-5 text-xs text-white/50">{accessSummary(cleanAccess(info.access))}.</p>}
            <AcceptForm token={token} name={me?.full_name ?? ""} />
          </>
        )}
      </div>
    </main>
  );
}
