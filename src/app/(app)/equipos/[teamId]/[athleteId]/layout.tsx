import { AthleteSectionsColumn } from "../../Columns";
import { getAthlete, staffContext } from "../../data";
import { ATHLETE_SECTIONS, canSee } from "../../sections";

// Columna 3 (secciones del deportista) + el contenido de la sección.
export default async function AthleteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ teamId: string; athleteId: string }>;
}) {
  const { teamId, athleteId } = await params;
  const [{ profile }, athlete] = await Promise.all([staffContext(), getAthlete(teamId, athleteId)]);
  const allowed = ATHLETE_SECTIONS.filter((s) => canSee(profile, s.seg)).map((s) => s.seg);
  return (
    <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:flex-row">
      <AthleteSectionsColumn teamId={teamId} athlete={athlete} allowed={allowed} />
      <section className="min-w-0 flex-1 overflow-y-auto bg-canvas px-5 pb-28 pt-5 sm:px-8 lg:py-6">
        {children}
      </section>
    </div>
  );
}
