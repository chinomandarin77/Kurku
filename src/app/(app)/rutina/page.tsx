import { todayYmd } from "@/lib/date";
import { nameKey, parseWeek } from "@/lib/plan";
import { weekStart } from "@/lib/week";
import { requireArea, requireUser, isStaff } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import AutoSync from "../AutoSync";
import PageHead from "../PageHead";
import { Card, Empty, LinkButton } from "../ui";
import AthleteRoutineView from "../rutina-lib/AthleteRoutineView";
import { loadWeeks } from "../rutina-lib/data";
import type { LogEntry } from "../rutina-lib/types";
import { loadTodayForms } from "../today";

export default async function RutinaPage({ searchParams }: { searchParams: Promise<{ semana?: string; dia?: string }> }) {
  const { supabase, user, profile } = await requireUser();
  const staff = isStaff(profile);

  requireArea(profile, "plan");
  if (staff) {
    const { data: athletes } = await supabase
      .from("athletes")
      .select("id, full_name, boat_class")
      .order("full_name");

    return (
      <div className="space-y-6">
        <PageHead eyebrow="Físico" title="Plan físico" subtitle={can(profile, "plan", "edit") ? "Elige un deportista para armar su semana." : "Elige un deportista para ver su semana."} />
        <Card>
          {!athletes?.length ? (
            <Empty title="Todavía no hay atletas en el equipo." />
          ) : (
            <ul className="divide-y divide-line">
              {athletes.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium text-ink">{a.full_name}</p>
                    {a.boat_class && <p className="text-xs text-ink-3">{a.boat_class}</p>}
                  </div>
                  <LinkButton href={`/rutina/${a.id}`} size="sm">
                    Abrir plan
                  </LinkButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    );
  }

  const { data: athlete } = await supabase
    .from("athletes")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();

  if (!athlete) {
    return (
      <div className="space-y-6">
        <PageHead eyebrow="Físico" title="Plan físico" />
        <Card>
          <Empty title="Tu cuenta no está vinculada a un atleta todavía." />
        </Card>
      </div>
    );
  }

  const thisWeek = weekStart();
  const { semana, dia } = await searchParams;
  const ws = parseWeek(semana) ?? thisWeek;
  const [plan, { data: checkRows }, { data: logRows }, todayForms] = await Promise.all([
    loadWeeks(supabase, athlete.id, [ws]),
    supabase.from("routine_checks").select("weekday, done_indexes").eq("athlete_id", athlete.id).eq("week_start", ws),
    supabase
      .from("exercise_logs")
      .select("id, exercise_name, kg, reps, logged_at")
      .eq("athlete_id", athlete.id)
      .order("logged_at", { ascending: false })
      .limit(500),
    loadTodayForms(supabase, athlete.id),
  ]);

  const initialChecks: Record<number, number[]> = {};
  (checkRows ?? []).forEach((r) => {
    initialChecks[r.weekday] = r.done_indexes ?? [];
  });

  const initialLogs: Record<string, LogEntry[]> = {};
  (logRows ?? []).forEach((r) => {
    if (!r.exercise_name) return;
    (initialLogs[nameKey(r.exercise_name)] ??= []).push({ id: r.id, kg: r.kg, reps: r.reps, logged_at: r.logged_at });
  });

  return (
    <>
    <AutoSync />
    <AthleteRoutineView
      key={`${ws}-${dia ?? ""}`}
      initialDay={dia && /^[0-6]$/.test(dia) ? Number(dia) : undefined}
      week={ws}
      thisWeek={thisWeek}
      today={todayYmd()}
      todayForms={todayForms}
      title={plan.base?.title ?? "Plan físico"}
      subtitle={plan.base?.subtitle ?? null}
      days={plan.daysFor(ws)}
      info={plan.base?.info ?? []}
      initialChecks={initialChecks}
      initialLogs={initialLogs}
    />
    </>
  );
}
