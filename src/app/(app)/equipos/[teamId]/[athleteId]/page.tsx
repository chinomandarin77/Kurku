import { todayYmd } from "@/lib/date";
import Link from "next/link";
import { Card, CardHeader, Empty } from "../../../ui";
import TrendChart from "../../../atletas/[id]/TrendChart";
import { MOOD, SLEEP, SORE, scaleWord } from "../../../salud/scale";
import { ageFrom, athleteHref, eventIsFor, getAthlete, staffContext, teamGroups } from "../../data";
import SectionHead from "./SectionHead";
import WeeklySummaryCard from "./WeeklySummaryCard";
import { can } from "@/lib/staff-access";
import { canSee } from "../../sections";
import { weekStart } from "@/lib/week";
import { loadResponse } from "../../../sesiones/response-data";
import { ResponseSummary } from "../../../sesiones/ResponseCard";

type Checkin = {
  checkin_date: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  mood: number | null;
  soreness_overall: number | null;
  muscle_pain: Record<string, number> | null;
  notes: string | null;
};

// Resumen del deportista: lo más importante de cada sección en una pantalla.
export default async function AthleteSummaryPage({
  params,
}: {
  params: Promise<{ teamId: string; athleteId: string }>;
}) {
  const { teamId, athleteId } = await params;
  const [{ supabase, profile }, a, groups] = await Promise.all([staffContext(), getAthlete(teamId, athleteId), teamGroups(teamId)]);
  const today = todayYmd();
  const calendar = can(profile, "calendario");
  const health = can(profile, "salud");
  const cross = calendar && health; // cruce de carga y descanso, y resumen con IA

  const [{ data: summaryRow }, { data: consentRow }] = await Promise.all([
    supabase.from("weekly_summaries").select("summary").eq("athlete_id", athleteId).eq("week_start", weekStart()).maybeSingle(),
    supabase.from("athlete_ai_consent").select("granted").eq("athlete_id", athleteId).maybeSingle(),
  ]);
  const [{ data: checkins }, { data: events }, { data: routine }] = await Promise.all([
    supabase
      .from("health_checkins")
      .select("checkin_date, sleep_hours, sleep_quality, mood, soreness_overall, muscle_pain, notes")
      .eq("athlete_id", athleteId)
      .order("checkin_date", { ascending: false })
      .limit(30),
    supabase
      .from("events")
      .select("*")
      .eq("team_id", teamId)
      .gte("starts_at", `${today}T00:00:00Z`)
      .order("starts_at")
      .limit(60),
    supabase.from("routines").select("title, updated_at").eq("athlete_id", athleteId).maybeSingle(),
  ]);

  const response = cross ? await loadResponse(supabase, athleteId, teamId, eventIsFor(athleteId, groups)) : null;
  const rows = (checkins ?? []) as Checkin[];
  const myGroups = groups.filter((g) => g.athlete_ids.includes(athleteId));
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const upcoming = (events ?? []).filter(eventIsFor(athleteId, groups)).slice(0, 5);
  const last = rows[0];
  const age = ageFrom(a.birthdate);
  const href = (s?: string) => athleteHref(teamId, athleteId, s);
  const fmtDay = (iso: string) =>
    new Date(iso).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const more = (to: string, label: string) => (
    <Link href={to} className="text-sm text-brand-text hover:underline">
      {label} →
    </Link>
  );

  const facts: [string, string][] = [
    ["Clase", a.boat_class ?? "—"],
    ["Edad", age != null ? `${age} años` : "—"],
    ["Peso", a.weight_kg ? `${a.weight_kg} kg` : "—"],
    ["Cuenta", a.profile_id ? "Vinculada ✓" : "Sin cuenta · mandar link"],
    ["Grupos", myGroups.map((g) => g.name).join(", ") || "—"],
  ];

  return (
    <div className="max-w-5xl">
      <SectionHead title="Resumen" />

      <div className="grid gap-4 xl:grid-cols-2">
        {response && <>
        <div className="xl:col-span-2">
          <ResponseSummary data={response} action={more(href("carga"), "Ver semanas")} />
        </div>
        <Card className="xl:col-span-2">
          <CardHeader title="Resumen semanal con IA" hint="Solo con la autorización del deportista" />
          <WeeklySummaryCard
            teamId={teamId}
            athleteId={athleteId}
            initial={(summaryRow?.summary as string | undefined) ?? null}
            consent={!!consentRow?.granted}
          />
        </Card>
        </>}

        <Card>
          <CardHeader title="Datos" action={canSee(profile, "datos") && more(href("datos"), "Editar")} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4 xl:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-3">{k}</dt>
                <dd className="font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          {a.notes && <p className="mt-4 whitespace-pre-line border-t border-line pt-3 text-sm text-ink-2">{a.notes}</p>}
        </Card>

        {health && <Card>
          <CardHeader
            title="Último check-in"
            hint={last ? (last.checkin_date === today ? "Hoy" : fmtDay(`${last.checkin_date}T12:00:00Z`)) : undefined}
            action={more(href("salud"), "Historial")}
          />
          {!last ? (
            <Empty title="Todavía no llenó ningún check-in." />
          ) : (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4 xl:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-3">Sueño</dt>
                <dd className="font-medium">
                  {scaleWord(SLEEP, last.sleep_quality)}
                  {last.sleep_hours != null && <span className="text-ink-3"> · {last.sleep_hours} h</span>}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-3">Ánimo</dt>
                <dd className="font-medium">{scaleWord(MOOD, last.mood)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-3">Dolor general</dt>
                <dd className="font-medium">{scaleWord(SORE, last.soreness_overall)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-3">Zonas con dolor</dt>
                <dd className="font-medium">{Object.keys(last.muscle_pain ?? {}).length || "—"}</dd>
              </div>
            </dl>
          )}
        </Card>}

        {canSee(profile, "calendario") && <Card>
          <CardHeader title="Próximos eventos" action={more(href("calendario"), "Calendario")} />
          {!upcoming.length ? (
            <Empty title="Nada planificado." />
          ) : (
            <ul className="space-y-2 text-sm">
              {upcoming.map((e) => (
                <li key={e.id} className="flex items-baseline gap-3">
                  <span className="w-24 shrink-0 text-xs capitalize text-ink-3">{fmtDay(e.starts_at)}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{e.title}</span>
                  {e.group_id ? (
                    <span className="shrink-0 text-xs text-ink-3">{groupName.get(e.group_id) ?? "grupo"}</span>
                  ) : (
                    !e.athlete_id && <span className="shrink-0 text-xs text-ink-3">equipo</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>}

        {can(profile, "plan") && <Card>
          <CardHeader title="Plan físico" action={more(href("rutina"), !can(profile, "plan", "edit") ? "Ver" : routine ? "Editar" : "Crear")} />
          {routine ? (
            <p className="text-sm text-ink-2">
              <span className="font-medium text-ink">{routine.title}</span>
              <br />
              <span className="text-xs text-ink-3">
                Actualizada el {new Date(routine.updated_at).toLocaleDateString("es-PE", { day: "numeric", month: "long" })}
              </span>
            </p>
          ) : (
            <Empty title="Todavía no tiene plan físico." />
          )}
        </Card>}

        {health && <Card className="xl:col-span-2">
          <CardHeader title="Sueño, ánimo y dolor" hint="Últimos check-ins" />
          <TrendChart rows={[...rows].reverse()} />
        </Card>}
      </div>
    </div>
  );
}
