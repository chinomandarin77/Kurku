import { Card, CardHeader, Empty } from "../../../../ui";
import TrendChart from "../../../../atletas/[id]/TrendChart";
import { MOOD, SLEEP, SORE, scaleWord } from "../../../../salud/scale";
import { getAthlete, staffContext } from "../../../data";
import SectionHead from "../SectionHead";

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
  const [{ supabase }, athlete] = await Promise.all([staffContext(), getAthlete(teamId, athleteId)]);
  const { data } = await supabase
    .from("health_checkins")
    .select("checkin_date, sleep_hours, sleep_quality, mood, soreness_overall, muscle_pain, notes")
    .eq("athlete_id", athleteId)
    .order("checkin_date", { ascending: false })
    .limit(60);
  const rows = (data ?? []) as Checkin[];
  const fmt = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="max-w-5xl space-y-4">
      <SectionHead title="Salud y formularios" hint={`Check-in diario de ${athlete.full_name}: sueño, ánimo y dolor.`} />

      <Card>
        <CardHeader title="Tendencia" hint="Últimos 30 check-ins" />
        <TrendChart rows={rows.slice(0, 30).reverse()} />
      </Card>

      <Card className="overflow-x-auto">
        <CardHeader title="Historial" />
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
    </div>
  );
}
