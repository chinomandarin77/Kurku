import RoutineEditor from "../../../../rutina-lib/RoutineEditor";
import type { Days, InfoSection } from "../../../../rutina-lib/types";
import { ROUTINE_TEMPLATE } from "../../../../rutina-lib/template";
import { getAthlete, staffContext } from "../../../data";

// Mismo editor que /rutina/[athleteId], dentro de la vista en columnas.
export default async function AthleteRoutinePage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
  searchParams: Promise<{ dia?: string }>;
}) {
  const { teamId, athleteId } = await params;
  // ?dia=0..6 llega desde el calendario (click en el día de rutina)
  const { dia } = await searchParams;
  const initialDay = dia && /^[0-6]$/.test(dia) ? Number(dia) : undefined;
  const [{ supabase }, athlete] = await Promise.all([staffContext(), getAthlete(teamId, athleteId)]);

  const { data: routine } = await supabase
    .from("routines")
    .select("title, subtitle, days, info")
    .eq("athlete_id", athleteId)
    .maybeSingle<{ title: string; subtitle: string | null; days: Days; info: InfoSection[] }>();

  // sin rutina, o rutina vacía: se ofrece la plantilla
  const hasContent =
    !!routine &&
    (routine.info?.length > 0 ||
      Object.values(routine.days ?? {}).some((d) => d?.kind === "gym" && (d.exercises?.length ?? 0) > 0));

  return (
    <div className="max-w-5xl">
      <RoutineEditor
        key={`${athleteId}-${initialDay ?? ""}`}
        initialDay={initialDay}
        athleteId={athleteId}
        athleteName={athlete.full_name}
        isNew={!hasContent}
        backHref={null}
        initial={
          !hasContent
            ? { ...ROUTINE_TEMPLATE, title: routine?.title ?? ROUTINE_TEMPLATE.title }
            : {
                title: routine.title,
                subtitle: routine.subtitle ?? "",
                days: routine.days,
                info: routine.info ?? [],
              }
        }
      />
    </div>
  );
}
