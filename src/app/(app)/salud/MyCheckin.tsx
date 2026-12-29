import Link from "next/link";
import { todayYmd } from "@/lib/date";
import type { requireUser } from "@/lib/auth";
import AutoSync from "../AutoSync";
import CheckinForm from "./CheckinForm";

/** Check-in de hoy de un deportista (sueño, ánimo y dolor), con lo que trajo su reloj. */
export default async function MyCheckin({
  supabase,
  athleteId,
}: {
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"];
  athleteId: string;
}) {
  const today = todayYmd();
  const [{ data: existing }, { data: recs }] = await Promise.all([
    supabase
      .from("health_checkins")
      .select("sleep_hours, sleep_quality, mood, soreness_overall, notes, muscle_pain")
      .eq("athlete_id", athleteId)
      .eq("checkin_date", today)
      .maybeSingle(),
    supabase.from("recovery_daily").select("source, sleep_hours, hrv, resting_hr, recovery").eq("athlete_id", athleteId).eq("day", today),
  ]);
  const of = (source: string) => recs?.find((r) => r.source === source) ?? null;
  const device = of("whoop") ?? of("intervals");
  return (
    <>
      <AutoSync />
      <CheckinForm key={device ? "reloj" : "manual"} athleteId={athleteId} existing={existing} device={device} manual={of("manual")} />
      {!device && (
        <p className="text-sm text-ink-2">
          ¿Usas reloj?{" "}
          <Link href="/cuenta#reloj" className="text-brand-text underline">
            Conéctalo
          </Link>{" "}
          y tu sueño llega solo.
        </p>
      )}
    </>
  );
}
