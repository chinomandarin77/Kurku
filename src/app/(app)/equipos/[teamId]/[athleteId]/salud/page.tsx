import { localNow } from "@/lib/date";
import { Card, CardHeader, Empty } from "../../../../ui";
import TrendChart from "../../../../atletas/[id]/TrendChart";
import { MOOD, SLEEP, SORE, scaleWord } from "../../../../salud/scale";
import { redirect } from "next/navigation";
import { can } from "@/lib/staff-access";
import { getAthlete, staffContext } from "../../../data";
import SectionHead from "../SectionHead";
import { answerText, formAppliesTo, localYmd, weekdaysLabel, type Answers, type Form } from "@/lib/forms";
import { LinkButton } from "../../../../ui";

type Checkin = {
  checkin_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  soreness_overall: number | null;
  muscle_pain: Record<string, number> | null;
  notes: string | null;
};

// Historial de check-ins (formulario diario de salud) de un deportista.
export default async function AthleteHealthPage({
  params,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
}) {
  const { teamId, athleteId } = await params;
  const [{ supabase, profile }, athlete] = await Promise.all([staffContext(), getAthlete(teamId, athleteId)]);
  const health = can(profile, "salud");
  const canForms = can(profile, "formularios");
  if (!health && !canForms) redirect("/dashboard");
  const { data } = await supabase
    .from("health_checkins")
    .select("checkin_date, sleep_hours, sleep_quality, mood, soreness_overall, muscle_pain, notes")
    .eq("athlete_id", athleteId)
    .order("checkin_date", { ascending: false })
    .limit(60);
  const rows = (data ?? []) as Checkin[];

  // formularios del coach: los que le tocan + sus últimas respuestas
  const [formsRes, { data: asg }, { data: resp }] = await Promise.all([
    supabase.from("forms").select("*").order("created_at"),
    supabase.from("form_assignments").select("form_id, athlete_id").eq("athlete_id", athleteId),
    supabase
      .from("form_responses")
      .select("form_id, response_date, answers")
      .eq("athlete_id", athleteId)
      .order("response_date", { ascending: false })
      .limit(200),
  ]);
  const formsReady = !formsRes.error && canForms;
  const assigned = new Set((asg ?? []).map((a) => `${a.form_id}:${a.athlete_id}`));
  const myForms = ((formsRes.data ?? []) as Form[]).filter(
    (f) => f.assign_all || assigned.has(`${f.id}:${athleteId}`),
  );
  const respByForm = new Map<string, { response_date: string; answers: Answers }[]>();
  for (const r of (resp ?? []) as { form_id: string; response_date: string; answers: Answers }[]) {
    if (!respByForm.has(r.form_id)) respByForm.set(r.form_id, []);
    respByForm.get(r.form_id)!.push(r);
  }
  const todayKey = localYmd();
  const weekday = localNow().getDay();
  const fmt = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="max-w-5xl space-y-4">
      <SectionHead title="Salud y formularios" hint={`Check-in diario de ${athlete.full_name}: sueño, ánimo y dolor.`} />

      {formsReady && (
        <Card>
          <CardHeader
            title="Formularios"
            hint="Se piden los días elegidos."
            action={
              can(profile, "formularios", "edit") && <LinkButton href="/formularios" size="sm">
                Gestionar
              </LinkButton>
            }
          />
          {!myForms.length ? (
            <Empty title="No tiene formularios asignados." />
          ) : (
            <div className="space-y-5">
              {myForms.map((f) => {
                const list = (respByForm.get(f.id) ?? []).slice(0, 14);
                const dueToday = formAppliesTo(f, athleteId, weekday, assigned);
                const doneToday = list[0]?.response_date === todayKey;
                return (
                  <div key={f.id}>
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-ink">
                        {f.title} {!f.active && <span className="text-xs font-normal text-ink-3">(pausado)</span>}
                      </p>
                      <p className="text-xs text-ink-3">
                        {weekdaysLabel(f.weekdays)}
                        {dueToday && (doneToday ? " · hoy respondido ✓" : " · hoy pendiente")}
                      </p>
                    </div>
                    {!list.length ? (
                      <p className="text-sm text-ink-3">Todavía no lo respondió.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[480px] text-sm">
                          <thead className="text-left text-xs text-ink-3">
                            <tr>
                              <th className="py-1 pr-3 font-medium">Día</th>
                              {f.questions.map((q) => (
                                <th key={q.id} className="max-w-[140px] truncate py-1 pr-3 font-medium" title={q.label}>
                                  {q.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((r) => (
                              <tr key={r.response_date} className="border-t border-line align-top">
                                <td className="py-2 pr-3 capitalize text-ink-2">{fmt(r.response_date)}</td>
                                {f.questions.map((q) => (
                                  <td key={q.id} className="max-w-[220px] py-2 pr-3">
                                    {answerText(q, r.answers[q.id])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {health && <>
      <Card>
        <CardHeader title="Check-in de salud · tendencia" hint="Últimos 30 check-ins" />
        <TrendChart rows={rows.slice(0, 30).reverse()} />
      </Card>

      <Card className="overflow-x-auto">
        <CardHeader title="Check-in de salud · historial" />
        {!rows.length ? (
          <Empty title="Todavía no llenó ningún check-in." hint="Lo llena el deportista desde su cuenta, en Salud." />
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-ink-3">
              <tr>
                <th className="py-1 font-medium">Día</th>
                <th className="font-medium">Sueño</th>
                <th className="font-medium">Ánimo</th>
                <th className="font-medium">Dolor gral.</th>
                <th className="font-medium">Zonas</th>
                <th className="font-medium">Notas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const zones = Object.keys(c.muscle_pain ?? {}).length;
                return (
                  <tr key={c.checkin_date} className="border-t border-line align-top">
                    <td className="py-2 capitalize text-ink-2">{fmt(c.checkin_date)}</td>
                    <td className="py-2">
                      {scaleWord(SLEEP, c.sleep_quality)}
                      {c.sleep_hours != null && <span className="text-ink-3"> · {c.sleep_hours} h</span>}
                    </td>
                    <td className="py-2">{scaleWord(MOOD, c.mood)}</td>
                    <td className="py-2">{scaleWord(SORE, c.soreness_overall)}</td>
                    <td className={`py-2 ${zones ? "text-brand-text" : "text-ink-3"}`}>{zones || "—"}</td>
                    <td className="max-w-[260px] py-2 text-ink-2">{c.notes || <span className="text-ink-3">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      </>}
    </div>
  );
}
