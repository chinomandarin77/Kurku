import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { display as rajdhani, mono } from "../../fonts";
import ClaimButton from "./ClaimButton";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Info = { athlete_name: string; team_name: string; team_logo: string | null; claimed: boolean; mine: boolean };

// Link personal que el coach le manda a cada deportista (ver AccessCard).
export default async function AccesoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID_RE.test(token)) notFound();
  const supabase = await createClient();

  const { data: info } = await supabase.rpc("athlete_invite_info", { p_token: token }).maybeSingle<Info>();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const mine = !!info?.mine;

  const first = info?.athlete_name.split(" ")[0] ?? "";
  const next = encodeURIComponent(`/acceso/${token}`);
  const btn =
    "cut-corner inline-block w-full bg-[#FF5A36] px-4 py-3 text-sm font-semibold uppercase tracking-wide text-[#05080D] transition-all hover:scale-[1.03] hover:bg-[#ff7154] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-[#05080D] px-6 py-16 text-[#EAF2F6]">
      <div className="radar-grid pointer-events-none absolute inset-0 opacity-40" />

      <Link href="/" className={`${rajdhani.className} relative z-10 mb-10 flex items-center gap-2 text-xl font-bold tracking-wide`}>
        <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
        KURKU
      </Link>

      <div className="cut-corner relative z-10 w-full max-w-sm border border-[#FF5A36]/20 bg-[#0D141E]/80 p-8 text-center backdrop-blur">
        {!info ? (
          <>
            <h1 className={`${rajdhani.className} mb-3 text-2xl font-bold uppercase`}>Link no válido</h1>
            <p className="text-sm text-white/60">Puede que tu coach haya creado uno nuevo. Pídele que te lo vuelva a mandar.</p>
          </>
        ) : (
          <>
            <span className={`${mono.className} mb-2 block text-[11px] uppercase tracking-widest text-[#FF5A36]`}>Tu acceso</span>
            {info.team_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={info.team_logo} alt="" className="mx-auto mb-4 h-16 w-16 rounded-full border border-white/15 object-cover" />
            ) : (
              <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-[#FF5A36]/40 bg-[#FF5A36]/10 text-2xl font-bold text-[#FF5A36]">
                {info.team_name.charAt(0).toUpperCase()}
              </span>
            )}
            <h1 className={`${rajdhani.className} mb-1 text-3xl font-bold uppercase leading-none`}>Hola {first}</h1>
            <p className="mb-6 text-sm text-white/60">
              Tu coach te creó una cuenta en <strong className="text-white">{info.team_name}</strong>.
            </p>

            {info.claimed ? (
              mine ? (
                <Link href="/dashboard" className={btn}>
                  Ir a Kurku
                </Link>
              ) : (
                <p className="text-sm text-white/60">Este link ya fue usado. Si no fuiste tú, pídele a tu coach uno nuevo.</p>
              )
            ) : !user ? (
              <div className="space-y-3">
                <Link href={`/login?next=${next}&modo=registro`} className={btn}>
                  Crear mi contraseña
                </Link>
                <Link href={`/login?next=${next}`} className="block text-sm text-white/60 hover:text-white">
                  Ya tengo cuenta en Kurku
                </Link>
              </div>
            ) : (
              <ClaimButton token={token} name={first} />
            )}
          </>
        )}
      </div>
    </main>
  );
}
