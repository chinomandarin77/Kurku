import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { display as rajdhani, mono } from "../../fonts";
import ClaimButton from "./ClaimButton";
import ClaimSignup from "./ClaimSignup";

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
  // correo que el coach ya escribió (migración 0028; sin ella se pide)
  let knownEmail: string | null = null;
  if (info && !info.claimed && !user) {
    const { data } = await supabase.rpc("invite_email", { p_token: token });
    knownEmail = (data as string | null) || null;
  }

  const first = info?.athlete_name.split(" ")[0] ?? "";
  const btn =
    "rounded-lg inline-block w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-all hover:scale-[1.03] hover:bg-brand-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-strong";

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-canvas px-6 py-16 text-ink">

      <Link href="/" className={`${rajdhani.className} relative z-10 mb-10 flex items-center gap-2 text-xl font-bold tracking-wide`}>
        <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
        KURKU
      </Link>

      <div className="relative z-10 w-full max-w-sm rounded-card border border-line bg-surface shadow-card p-8 text-center">
        {!info ? (
          <>
            <h1 className={`${rajdhani.className} mb-3 text-2xl font-bold uppercase`}>Link no válido</h1>
            <p className="text-sm text-ink-2">Puede que tu coach haya creado uno nuevo. Pídele que te lo vuelva a mandar.</p>
          </>
        ) : (
          <>
            <span className={`${mono.className} mb-2 block text-[11px] uppercase tracking-widest text-brand-text`}>Tu acceso</span>
            {info.team_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={info.team_logo} alt="" className="mx-auto mb-4 h-16 w-16 rounded-full border border-line-strong object-cover" />
            ) : (
              <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-[#FF5A36]/40 bg-[#FF5A36]/10 text-2xl font-bold text-brand-text">
                {info.team_name.charAt(0).toUpperCase()}
              </span>
            )}
            <h1 className={`${rajdhani.className} mb-1 text-3xl font-bold uppercase leading-none`}>Hola {first}</h1>
            <p className="mb-6 text-sm text-ink-2">
              Tu coach te creó una cuenta en <strong className="text-ink">{info.team_name}</strong>.
            </p>

            {info.claimed ? (
              mine ? (
                <Link href="/dashboard" className={btn}>
                  Ir a Kurku
                </Link>
              ) : (
                <p className="text-sm text-ink-2">Este link ya fue usado. Si no fuiste tú, pídele a tu coach uno nuevo.</p>
              )
            ) : !user ? (
              <ClaimSignup token={token} name={info.athlete_name} knownEmail={knownEmail} />
            ) : (
              <ClaimButton token={token} name={first} />
            )}
          </>
        )}
      </div>
    </main>
  );
}
