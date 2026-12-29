import { requireUser } from "@/lib/auth";
import { accessSummary } from "@/lib/staff-access";
import { signOut } from "../actions";
import { rajdhani } from "../fonts";
import ProfileForm from "./ProfileForm";
import PasswordForm from "./PasswordForm";
import Wearables from "./Wearables";
import { whoopReady } from "@/lib/wearables";
import CalendarFeed from "./CalendarFeed";
import AiConsent from "./AiConsent";
import { Card, SectionTitle } from "../ui";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  coach: "Coach",
  fisico: "Preparador físico",
  nutricionista: "Nutricionista",
  athlete: "Atleta",
};

export default async function CuentaPage({ searchParams }: { searchParams: Promise<{ whoop?: string }> }) {
  const { whoop } = await searchParams;
  const { supabase, user, profile } = await requireUser();

  const { data: integ } = await supabase
    .from("integrations")
    .select("*")
    .eq("profile_id", user.id)
    .maybeSingle();

  const { data: feed } = profile?.team_id
    ? await supabase.from("calendar_feeds").select("token").eq("profile_id", user.id).eq("team_id", profile.team_id).maybeSingle()
    : { data: null };

  let aiGranted = false;
  if (profile?.role === "athlete") {
    const { data: me } = await supabase.from("athletes").select("id").eq("profile_id", user.id).maybeSingle();
    if (me?.id) {
      const { data: c } = await supabase.from("athlete_ai_consent").select("granted").eq("athlete_id", me.id).maybeSingle();
      aiGranted = !!c?.granted;
    }
  }

  return (
    <div className="max-w-md space-y-6">
      <div>
        <h2 className={`${rajdhani.className} text-2xl font-bold`}>Mi cuenta</h2>
        <p className="mt-1 text-sm text-brand-text">{profile?.title || (ROLE_LABEL[profile?.role ?? ""] ?? "")}</p>
        {profile?.access && <p className="mt-1 text-xs text-ink-3">Tus permisos en este equipo: {accessSummary(profile.access)}.</p>}
      </div>

      <Card className="space-y-4">
        <span className="block text-xs font-medium text-ink-2">Correo</span>
        <p className="text-sm text-ink">{user.email}</p>
        <ProfileForm
          fullName={profile?.full_name ?? ""}
          avatarUrl={profile?.avatar_url ?? null}
          bio={profile?.bio ?? ""}
        />
      </Card>

      <Card className="space-y-4">
        <SectionTitle>Contraseña</SectionTitle>
        <PasswordForm email={user.email!} />
      </Card>

      <Card className="space-y-4">
        <SectionTitle hint="Mira tus entrenamientos y competencias de Kurku en Google Calendar, Apple Calendar u Outlook.">
          Sincronizar con mi calendario
        </SectionTitle>
        <CalendarFeed initialToken={(feed?.token as string | undefined) ?? null} />
      </Card>

      {profile?.role === "athlete" && (
        <Card className="space-y-4">
          <SectionTitle>Inteligencia artificial</SectionTitle>
          <AiConsent initial={aiGranted} />
        </Card>
      )}

      {profile?.role === "athlete" && (
        <Card className="space-y-4">
          <span id="reloj" className="block scroll-mt-20" />
          <SectionTitle hint="Tu sueño, tu pulso y tus entrenamientos llegan solos a tu preparador.">Sueño y reloj</SectionTitle>
          <Wearables
            intervalsId={integ?.intervals_athlete_id ?? ""}
            hasIntervalsKey={!!integ?.intervals_api_key}
            whoopConnected={!!integ?.whoop_access_token}
            whoopReady={whoopReady()}
            whoopResult={whoop === "ok" || whoop === "error" ? whoop : null}
            lastSyncedAt={integ?.last_synced_at ?? null}
            lastError={integ?.last_error ?? null}
          />
        </Card>
      )}

      <form action={signOut}>
        <button className="text-sm text-ink-3 hover:text-bad-text hover:underline">
          Cerrar sesión
        </button>
      </form>
    </div>
  );
}
