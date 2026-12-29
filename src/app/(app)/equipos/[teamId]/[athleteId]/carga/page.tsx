import { daysAgo } from "@/lib/date";
import { Card, Empty } from "../../../../ui";
import LoadView, { type SessionLog } from "../../../../sesiones/LoadView";
import { loadResponse } from "../../../../sesiones/response-data";
import { ResponseSummary, ResponseWeeks } from "../../../../sesiones/ResponseCard";
import { athleteHref, eventIsFor, getAthlete, staffContext, teamGroups } from "../../../data";
import SectionHead from "../SectionHead";

// Carga de entrenamiento de un deportista (lo que registra en "¿Cómo te fue?").
export default async function AthleteLoadPage({ params }: { params: Promise<{ teamId: string; athleteId: string }> }) {
  const { teamId, athleteId } = await params;
  const [{ supabase }, athlete, groups] = await Promise.all([staffContext(), getAthlete(teamId, athleteId), teamGroups(teamId)]);
  const since = daysAgo(70);
  const response = await loadResponse(supabase, athleteId, teamId, eventIsFor(athleteId, groups));
  const { data, error } = await supabase
    .from("session_logs")
    .select("id, athlete_id, event_id, log_date, title, duration_min, rpe, feeling, notes, coach_seen_at")
    .eq("athlete_id", athleteId)
    .gte("log_date", since);

  return (
    <div className="max-w-5xl">
      <SectionHead
        title="Carga y sesiones"
        hint={`Lo que ${athlete.full_name.split(" ")[0]} registra después de cada sesión: minutos, esfuerzo (RPE) y sensaciones.`}
      />
      <div className="mb-4 space-y-4">
        <ResponseSummary data={response} />
        <ResponseWeeks data={response} />
      </div>
      {error ? (
        <Card>
          <Empty title="El registro de sesiones todavía no está activado." hint="Falta correr la migración 0025_sessions_load_panel.sql en Supabase." />
        </Card>
      ) : (
        <LoadView logs={(data ?? []) as SessionLog[]} staff eventBack={athleteHref(teamId, athleteId, "carga")} />
      )}
    </div>
  );
}
