import Link from "next/link";
import { dateInWeek, daySessions, fmtDay, fmtRest, fmtSetsReps, normalizeDays, sessionLabel, shiftYmd, weekLabel, weekStats } from "@/lib/plan";
import { rajdhani } from "../fonts";
import { Card, Empty } from "../ui";
import ExerciseMedia from "./ExerciseMedia";
import PlanChart from "./PlanChart";
import type { PlanEditorData } from "./data";
import { WEEKDAY_LABEL, type DayPlan } from "./types";

const NAV = "inline-flex min-h-9 items-center rounded-lg border border-line bg-surface px-3 text-sm text-ink-2 transition hover:bg-sunken hover:text-ink";

/** Plan físico para el staff que solo puede verlo (sin editar). */
export default function PlanReadOnly({ data, athleteName, path }: { data: PlanEditorData; athleteName: string; path: string }) {
  const week = data.week ?? data.thisWeek;
  // sin plan guardado no se muestra la plantilla de ejemplo del editor
  const days = data.isNew ? {} : normalizeDays(data.initial.days);
  const planned = [1, 2, 3, 4, 5, 6, 0].filter((n) => days[String(n)] && days[String(n)]!.kind !== "rest");
  const url = (w: string) => `${path}?semana=${w}`;

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>Plan físico</h1>
        <p className="mt-1 text-sm text-ink-3">{athleteName} · tu perfil puede verlo, no cambiarlo.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={url(shiftYmd(week, -7))} aria-label="Semana anterior" className={NAV}>←</Link>
        <Link href={url(shiftYmd(week, 7))} aria-label="Semana siguiente" className={NAV}>→</Link>
        {week !== data.thisWeek && <Link href={url(data.thisWeek)} className={NAV}>Esta semana</Link>}
        <h2 className={`${rajdhani.className} mx-1 text-xl font-bold`}>
          {week === data.thisWeek ? "Esta semana · " : ""}{weekLabel(week)}
        </h2>
      </div>

      {!planned.length ? (
        <Card><Empty title="No hay plan físico para esta semana." /></Card>
      ) : (
        planned.map((n) => {
          const d = days[String(n)]!;
          return (
            <Card key={n}>
              <h3 className={`${rajdhani.className} text-lg font-bold`}>
                {WEEKDAY_LABEL[n]} {fmtDay(dateInWeek(week, n))}
              </h3>
              {daySessions(d).map((x, sn, all) => (
                <SessionText key={sn} session={x} number={all.length > 1 ? sn + 1 : null} />
              ))}
            </Card>
          );
        })
      )}
      {planned.length > 0 && <PlanChart history={data.history} week={week} stats={weekStats(days, data.lastKg)} live={false} />}
    </div>
  );
}

function SessionText({ session: d, number }: { session: DayPlan; number: number | null }) {
  const text = d.kind === "gym" ? d.focus : d.notes;
  return (
    <div className="mt-3">
      <p className="font-semibold text-ink">
        {number && <span className="font-normal text-ink-3">Sesión {number}: </span>}
        {sessionLabel(d)}
      </p>
      {text && <p className="mt-1 text-sm text-ink-2">{text}</p>}
      {d.kind === "gym" && (
        <ol className="mt-1 divide-y divide-line text-sm">
          {(d.exercises ?? []).filter((e) => e.name.trim()).map((e, i) => (
            <li key={i} className="py-2.5">
              <p className="font-medium text-ink">
                {e.name}
                <span className="font-normal text-ink-2">
                  {[fmtSetsReps(e), e.kg ? `${e.kg} kg` : "", e.rest_sec ? `descanso ${fmtRest(e.rest_sec)}` : ""].filter(Boolean).map((x) => ` · ${x}`)}
                </span>
              </p>
              {e.note && <p className="mt-0.5 text-ink-3">{e.note}</p>}
              <div className="mt-1"><ExerciseMedia name={e.name} videoUrl={e.video_url} files={e.files} /></div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
