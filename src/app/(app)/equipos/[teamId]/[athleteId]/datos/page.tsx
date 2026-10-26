import AthleteFormClient from "../../../../atletas/AthleteFormClient";
import { deleteAthlete } from "../../../../atletas/actions";
import { athleteHref, getAthlete } from "../../../data";
import SectionHead from "../SectionHead";

export default async function AthleteDataPage({
  params,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
}) {
  const { teamId, athleteId } = await params;
  const athlete = await getAthlete(teamId, athleteId);

  return (
    <div className="max-w-md space-y-4">
      <SectionHead title="Datos personales" />
      <AthleteFormClient
        key={athleteId}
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
