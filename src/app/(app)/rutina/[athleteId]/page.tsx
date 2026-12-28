import { notFound, redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";
import { parseWeek } from "@/lib/plan";
import { weekStart } from "@/lib/week";
import { loadPlanEditor } from "../../rutina-lib/data";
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

  const { data: athlete } = await supabase
    .from("athletes")
    .select("id, full_name")
    .eq("id", athleteId)
    .eq("team_id", profile.team_id)
    .maybeSingle();
  if (!athlete) notFound();

  const week = semana === "tipo" ? null : (parseWeek(semana) ?? weekStart());
  const data = await loadPlanEditor(supabase, { athleteId, teamId: profile.team_id, week });
  return <RoutineEditor key={`${athleteId}-${week}`} data={data} athleteName={athlete.full_name} path={`/rutina/${athleteId}`} />;
}
