import AthleteFormClient from "../../../../atletas/AthleteFormClient";
import { deleteAthlete } from "../../../../atletas/actions";
import { requireArea } from "@/lib/auth";
import { athleteHref, getAthlete, getTeam, staffContext } from "../../../data";
import AccessCard from "../../../AccessCard";
import SectionHead from "../SectionHead";

export default async function AthleteDataPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
  searchParams: Promise<{ nuevo?: string; correo?: string }>;
}) {
  const { teamId, athleteId } = await params;
  const { nuevo, correo } = await searchParams;
  const [{ supabase, profile }, athlete, team] = await Promise.all([staffContext(), getAthlete(teamId, athleteId), getTeam(teamId)]);

  requireArea(profile, "deportistas", "edit");

  // link ya generado (si la migración 0023 está aplicada y existe)
  const { data: invite } = athlete.profile_id
    ? { data: null }
    : await supabase.from("athlete_invites").select("token, email, email_sent_at").eq("athlete_id", athleteId).maybeSingle();

  return (
    <div className="max-w-md space-y-4">
      <SectionHead title="Datos personales" />
      {nuevo && (
        <p className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok-text">
          {correo === "ok"
            ? "Deportista creado. Le enviamos un correo para que entre a Kurku."
            : correo === "error"
              ? "Deportista creado, pero no se pudo enviar el correo. Prueba de nuevo abajo o mándale su link por WhatsApp."
              : "Deportista creado. Ahora mándale su link para que entre a Kurku."}
        </p>
      )}
      <AccessCard
        key={athleteId}
        athleteId={athleteId}
        athleteName={athlete.full_name}
        teamName={team.name}
        linked={!!athlete.profile_id}
        initialToken={(invite?.token as string | undefined) ?? null}
        initialEmail={(invite?.email as string | undefined) ?? ""}
        sentAt={(invite?.email_sent_at as string | undefined) ?? null}
        highlight={!!nuevo}
      />
      <AthleteFormClient
        key={`f-${athleteId}`}
        id={athleteId}
        athlete={athlete}
        returnTo={athleteHref(teamId, athleteId)}
      />
      <form action={deleteAthlete}>
        <input type="hidden" name="id" value={athleteId} />
        <input type="hidden" name="return_to" value={`/equipos/${teamId}`} />
        <button className="text-sm text-bad-text hover:underline">Eliminar deportista</button>
      </form>
    </div>
  );
}
