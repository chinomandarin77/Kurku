import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isMissingFunction } from "@/lib/teams";
import { display as rajdhani, mono } from "../../fonts";
import JoinButton from "./JoinButton";

export default async function JoinTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ codigo?: string }>;
}) {
  const { teamId } = await params;
  const { codigo = "" } = await searchParams;
  const here = `/unirse/${teamId}${codigo ? `?codigo=${encodeURIComponent(codigo)}` : ""}`;
  const supabase = await createClient();

  const { data: team } = await supabase
    .rpc("team_public_info", { p_team_id: teamId })
    .maybeSingle<{ name: string; logo_url: string | null }>();
  if (!team) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // alreadyOnTeam: ya es miembro de ESTE equipo · blocked: base sin la 0022,
  // donde todavía se puede estar en un solo equipo
  let alreadyOnTeam = false;
  let hasOtherTeam = false;
  let blocked = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("team_id")
      .eq("id", user.id)
      .maybeSingle();
    const { data: mine, error } = await supabase.rpc("my_teams");
    if (error && isMissingFunction(error)) {
      blocked = !!profile?.team_id;
    } else {
      const ids = ((mine ?? []) as { id: string }[]).map((t) => t.id);
      alreadyOnTeam = ids.includes(teamId);
      hasOtherTeam = !alreadyOnTeam && ids.length > 0;
    }
  }

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-canvas px-6 py-16 text-ink">

      <Link
        href="/"
        className={`${rajdhani.className} relative z-10 mb-10 flex items-center gap-2 text-xl font-bold tracking-wide`}
      >
        <span className="h-2.5 w-2.5 bg-[#FF5A36]" />
        KURKU
      </Link>

      <div className="relative z-10 w-full max-w-sm rounded-card border border-line bg-surface shadow-card p-8 text-center">
        <span
          className={`${mono.className} mb-2 block text-[11px] uppercase tracking-widest text-brand-text`}
        >
          Invitación
        </span>

        {team.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logo_url}
            alt=""
            className="mx-auto mb-4 h-16 w-16 rounded-full border border-line-strong object-cover"
          />
        ) : (
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center border border-[#FF5A36]/40 bg-[#FF5A36]/10 text-2xl font-bold text-brand-text">
            {team.name.charAt(0).toUpperCase()}
          </span>
        )}

        <h1
          className={`${rajdhani.className} mb-4 text-3xl font-bold uppercase leading-none`}
        >
          {team.name}
        </h1>

        {!user ? (
          <>
            <p className="mb-6 text-sm text-ink-2">
              Necesitas una cuenta para unirte como atleta.
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(here)}`}
              className="rounded-lg inline-block w-full bg-brand-strong px-4 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-all hover:scale-[1.03] hover:bg-brand-text hover:shadow-lg hover:shadow-[#FF5A36]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-strong focus-visible:outline-offset-2"
            >
              Entrar o crear cuenta
            </Link>
          </>
        ) : alreadyOnTeam ? (
          <>
            <p className="mb-6 text-sm text-ink-2">Ya perteneces a este equipo.</p>
            <Link href="/dashboard" className="text-sm text-brand-text hover:underline">
              Ir a Kurku →
            </Link>
          </>
        ) : blocked ? (
          <p className="text-sm text-ink-2">
            Ya perteneces a un equipo. No puedes unirte a otro.
          </p>
        ) : (
          <>
            {hasOtherTeam && (
              <p className="mb-3 text-xs text-ink-2">
                Vas a quedar en tus dos equipos; cambias entre ellos desde el menú.
              </p>
            )}
            <JoinButton teamId={teamId} code={codigo} />
          </>
        )}
      </div>
    </main>
  );
}
