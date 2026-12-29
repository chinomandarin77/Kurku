import { notFound, redirect } from "next/navigation";
import { requireArea, requireUser, isStaff } from "@/lib/auth";
import { parseWeek } from "@/lib/plan";
import { weekStart } from "@/lib/week";
import { loadPlanEditor } from "../../rutina-lib/data";
import { can } from "@/lib/staff-access";
import PlanReadOnly from "../../rutina-lib/PlanReadOnly";
import RoutineEditor from "../../rutina-lib/RoutineEditor";

export default async function EditRoutinePage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ semana?: string }>;
}) {
  const { athleteId } = await params;
  const { semana } = await searchParams;
  const { supabase, profile } = await requireUser();
  if (!isStaff(profile) || !profile?.team_id) redirect("/rutina");
  requireArea(profile, "plan");

  const { data: athlete } = await supabase
    .from("athletes")
    .select("id, full_name")
    .eq("id", athleteId)
    .eq("team_id", profile.team_id)
    .maybeSingle();
  if (!athlete) notFound();

  const week = semana === "tipo" ? null : (parseWeek(semana) ?? weekStart());
  const data = await loadPlanEditor(supabase, { athleteId, teamId: profile.team_id, week, profile });
  if (!can(profile, "plan", "edit")) return <PlanReadOnly data={data} athleteName={athlete.full_name} path={`/rutina/${athleteId}`} />;
  return <RoutineEditor key={`${athleteId}-${week}`} data={data} athleteName={athlete.full_name} path={`/rutina/${athleteId}`} />;
}
