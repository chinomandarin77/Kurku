import { redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";
import PageHead from "../PageHead";
import { Card, CardHeader, Empty } from "../ui";
import DebriefForm from "../calendario/DebriefForm";
import LoadView, { type SessionLog } from "./LoadView";

// "Mis sesiones" del deportista: su carga, lo que registró y sesiones libres.
export default async function SesionesPage() {
  const { supabase, user, profile } = await requireUser();
  if (isStaff(profile)) redirect("/equipos");

  const { data: me } = await supabase.from("athletes").select("id").eq("profile_id", user.id).eq("team_id", profile!.team_id!).maybeSingle();
  if (!me) {
    return (
      <div className="space-y-6">
        <PageHead title="Mis sesiones" />
        <p className="text-sm text-ink-3">Tu cuenta no está vinculada a un deportista todavía. Pídele a tu coach tu link de acceso.</p>
      </div>
    );
  }
  const since = new Date(Date.now() - 70 * 86400000).toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("session_logs")
    .select("id, athlete_id, event_id, log_date, title, duration_min, rpe, feeling, notes, coach_seen_at")
    .eq("athlete_id", me.id)
    .gte("log_date", since);

  return (
    <div className="max-w-4xl space-y-5">
      <PageHead title="Mis sesiones" subtitle="Tu carga de entrenamiento y lo que fuiste registrando." />
      {error ? (
        <Card>
          <Empty title="El registro de sesiones todavía no está activado." hint="Tu coach lo está configurando." />
        </Card>
      ) : (
        <>
          <LoadView logs={(data ?? []) as SessionLog[]} staff={false} eventBack="/sesiones" />
          <Card>
            <CardHeader title="Registrar una sesión libre" hint="Algo que hiciste por tu cuenta y no estaba en el calendario." />
            <DebriefForm eventId={null} free />
          </Card>
        </>
      )}
    </div>
  );
}
