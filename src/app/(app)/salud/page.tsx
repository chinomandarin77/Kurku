import { todayYmd } from "@/lib/date";
import { requireArea, requireUser, isStaff } from "@/lib/auth";
import Link from "next/link";
import AutoSync from "../AutoSync";
import PageHead from "../PageHead";
import CheckinForm from "./CheckinForm";
import DemoCheckinForm from "./DemoCheckinForm";
import ExportButton from "../ExportButton";
import { Card, CardHeader, Empty } from "../ui";
import { SLEEP, MOOD, SORE, scaleWord } from "./scale";

type CheckinRow = {
  athlete_id: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  soreness_overall: number | null;
  notes: string | null;
  muscle_pain: Record<string, number> | null;
  athletes: { full_name: string } | null;
};

export default async function SaludPage() {
  const { supabase, user, profile, previewRole } = await requireUser();
  requireArea(profile, "salud");
  const staff = isStaff(profile);
  const today = todayYmd();

  const { data: myAthlete } = await supabase
    .from("athletes")
    .select("id, full_name")
    .eq("profile_id", user.id)
    .maybeSingle();

  const { data: myCheckin } = myAthlete
    ? await supabase
        .from("health_checkins")
        .select("sleep_hours, sleep_quality, mood, soreness_overall, notes, muscle_pain")
        .eq("athlete_id", myAthlete.id)
        .eq("checkin_date", today)
        .maybeSingle()
    : { data: null };

  type Rec = { athlete_id: string; source: string; sleep_hours: number | null; hrv: number | null; resting_hr: number | null; recovery: number | null };
  // reloj: lo de hoy, del deportista (o de todo el equipo para el staff)
  const { data: recRows } = await supabase
    .from("recovery_daily")
    .select("athlete_id, source, sleep_hours, hrv, resting_hr, recovery")
    .eq("day", today);
  const recs = (recRows ?? []) as Rec[];
  const recOf = (id: string, manual = false) =>
    manual
      ? recs.find((r) => r.athlete_id === id && r.source === "manual")
      : (recs.find((r) => r.athlete_id === id && r.source === "whoop") ?? recs.find((r) => r.athlete_id === id && r.source === "intervals"));

  const { data: teamToday } = staff
    ? await supabase
        .from("health_checkins")
        .select(
          "athlete_id, sleep_hours, sleep_quality, mood, soreness_overall, notes, muscle_pain, athletes(full_name)",
        )
        .eq("checkin_date", today)
    : { data: null };

  return (
    <div className="space-y-8">
      <PageHead
        eyebrow="Bienestar"
        title="Salud"
        subtitle="Check-in diario: sueño, ánimo y mapa de dolor muscular."
      />

      {myAthlete && (
        <>
          <AutoSync />
          <CheckinForm
            key={recOf(myAthlete.id) ? "reloj" : "manual"}
            athleteId={myAthlete.id}
            existing={myCheckin as CheckinRow | null}
            device={recOf(myAthlete.id) ?? null}
            manual={recOf(myAthlete.id, true) ?? null}
          />
          {!recOf(myAthlete.id) && (
            <p className="text-sm text-ink-2">
              ¿Usas reloj?{" "}
              <Link href="/cuenta#reloj" className="text-brand-text underline">
                Conéctalo
              </Link>{" "}
              y tu sueño llega solo.
            </p>
          )}
        </>
      )}

      {!myAthlete && previewRole === "athlete" && <DemoCheckinForm />}

      {!myAthlete && !staff && !previewRole && (
        <p className="text-sm text-ink-3">
          Tu cuenta no está vinculada a un atleta todavía.
        </p>
      )}

      {staff && (
        <Card>
          <CardHeader title="Equipo hoy" action={<ExportButton type="salud" label="Exportar historial CSV" />} />
          {!teamToday?.length ? (
            <Empty title="Nadie llenó el check-in todavía." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-ink-3">
                  <tr>
                    <th className="py-1 font-medium">Atleta</th>
                    <th className="font-medium">Sueño</th>
                    <th className="font-medium">Ánimo</th>
                    <th className="font-medium">Dolor gral.</th>
                    <th className="font-medium">Zonas con dolor</th>
                    <th className="font-medium">Reloj</th>
                  </tr>
                </thead>
                <tbody>
                  {(teamToday as unknown as CheckinRow[]).map((c) => {
                    const painCount = Object.values(c.muscle_pain ?? {}).length;
                    return (
                      <tr key={c.athlete_id} className="border-t border-line">
                        <td className="py-2">{c.athletes?.full_name ?? "—"}</td>
                        <td className="text-ink-2">
                          {c.sleep_hours ?? "—"}h · {scaleWord(SLEEP, c.sleep_quality)}
                        </td>
                        <td className="text-ink-2">{scaleWord(MOOD, c.mood)}</td>
                        <td className="text-ink-2">{scaleWord(SORE, c.soreness_overall)}</td>
                        <td className={painCount ? "text-brand-text" : "text-ink-3"}>
                          {painCount || "—"}
                        </td>
                        <td className="text-ink-2">
                          {(() => {
                            const r = recOf(c.athlete_id) ?? recOf(c.athlete_id, true);
                            if (!r) return "—";
                            return (
                              [
                                r.recovery != null && `Recup. ${r.recovery} %`,
                                r.hrv != null && `VFC ${Math.round(r.hrv)}`,
                                r.resting_hr != null && `Pulso ${r.resting_hr}`,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
