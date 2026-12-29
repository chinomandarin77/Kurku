import { parseWeek } from "@/lib/plan";
import { weekStart } from "@/lib/week";
import { loadPlanEditor } from "../../../../rutina-lib/data";
import { requireArea } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import PlanReadOnly from "../../../../rutina-lib/PlanReadOnly";
import RoutineEditor from "../../../../rutina-lib/RoutineEditor";
import { athleteHref, getAthlete, staffContext } from "../../../data";

// Mismo editor que /rutina/[athleteId], dentro de la vista en columnas.
export default async function AthleteRoutinePage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
  searchParams: Promise<{ dia?: string; semana?: string }>;
}) {
  const { teamId, athleteId } = await params;
  // ?semana y ?dia=0..6 llegan desde el calendario (click en el día de rutina)
  const { dia, semana } = await searchParams;
  const initialDay = dia && /^[0-6]$/.test(dia) ? Number(dia) : undefined;
  const [{ supabase, profile }, athlete] = await Promise.all([staffContext(), getAthlete(teamId, athleteId)]);
  requireArea(profile, "plan");
  const week = semana === "tipo" ? null : (parseWeek(semana) ?? weekStart());
  const data = await loadPlanEditor(supabase, { athleteId, teamId, week, profile });

  if (!can(profile, "plan", "edit")) {
    return <PlanReadOnly data={data} athleteName={athlete.full_name} path={athleteHref(teamId, athleteId, "rutina")} />;
  }

  return (
    <div className="max-w-5xl">
      <RoutineEditor
        key={`${athleteId}-${week}-${initialDay ?? ""}`}
        data={data}
        athleteName={athlete.full_name}
        path={athleteHref(teamId, athleteId, "rutina")}
        initialDay={initialDay}
        backHref={null}
      />
    </div>
  );
}
