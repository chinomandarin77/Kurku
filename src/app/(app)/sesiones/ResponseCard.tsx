import type { ReactNode } from "react";
import { fmtMinutes } from "@/lib/load";
import { Card, CardHeader } from "../ui";
import { rajdhani } from "../fonts";
import WeekBars from "../WeekBars";
import type { ResponseData } from "./response-data";

const TONE = {
  ok: { box: "bg-ok-soft text-ok-text", mark: "✓" },
  warn: { box: "bg-warn-soft text-warn-text", mark: "!" },
  bad: { box: "bg-bad-soft text-bad-text", mark: "▲" },
  none: { box: "bg-sunken text-ink-2", mark: "–" },
} as const;

const num = (v: number | null, digits = 0, unit = "") => (v == null ? "—" : `${v.toFixed(digits)}${unit}`);

/** Veredicto y señales de los últimos 7 días. */
export function ResponseSummary({ data, action }: { data: ResponseData; action?: ReactNode }) {
  const { verdict, signals } = data;
  return (
    <Card>
      <CardHeader title="¿Cómo responde a la carga?" hint="Últimos 7 días contra sus 3 semanas anteriores" action={action} />
      <div className={`rounded-xl px-4 py-3 ${TONE[verdict.tone].box}`}>
        <p className={`${rajdhani.className} text-xl font-bold`}>{verdict.label}</p>
        <p className="text-sm">{verdict.text}</p>
      </div>
      {signals.length > 0 && (
        <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {signals.map((s) => (
            <li key={s.key} className="flex items-start gap-3 text-sm">
              <span
                aria-label={s.tone === "ok" ? "Bien" : s.tone === "warn" ? "Atención" : "Alerta"}
                role="img"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${TONE[s.tone].box}`}
              >
                {TONE[s.tone].mark}
              </span>
              <span>
                <span className="text-ink-2">{s.label}: </span>
                <strong className="text-ink">{s.value}</strong>
                <span className="block text-xs text-ink-3">{s.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-ink-3">Son reglas orientativas para ayudarte a decidir. No reemplazan tu criterio ni una evaluación médica.</p>
    </Card>
  );
}

const ZONE_COLORS = ["#ffe1d9", "#ffc2b3", "#ff9a80", "#f56f4c", "#d64520", "#a83212", "#742008"];

/** Plan, trabajo hecho y respuesta, semana a semana. */
export function ResponseWeeks({ data }: { data: ResponseData }) {
  const { rows, zones } = data;
  const at = rows.length - 1;
  const cur = rows[at];
  const panel = (title: string, hint: string, value: string, pick: (r: (typeof rows)[number]) => number | null, fmt: (v: number) => string, max?: number) => (
    <div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-ink-3">{hint}</p>
      <p className={`${rajdhani.className} mt-1 text-2xl font-bold tabular-nums text-ink`}>{value}</p>
      <WeekBars
        title={title}
        current={at}
        max={max}
        weeks={rows.map((r) => {
          const v = pick(r);
          return { key: r.ws, label: r.label, value: v, tip: `Semana del ${r.label}: ${v == null ? "sin datos" : fmt(v)}` };
        })}
      />
    </div>
  );
  const zoneWeeks = rows.filter((r) => zones.has(r.ws)).slice(-4);
  const zoneCount = Math.max(0, ...zoneWeeks.map((r) => zones.get(r.ws)!.length));

  return (
    <Card>
      <CardHeader title="Plan, trabajo y recuperación" hint="Últimas 8 semanas. La resaltada es la actual, todavía incompleta." />
      <div className="grid gap-6 sm:grid-cols-2">
        {panel("Plan físico", "Series planificadas", cur.sets ? `${cur.sets} series` : "—", (r) => r.sets, (v) => `${v} series`)}
        {panel("Carga registrada", "RPE × minutos", num(cur.load), (r) => r.load, (v) => String(v))}
        {panel("Sueño", "Horas por noche", num(cur.sleep, 1, " h"), (r) => r.sleep, (v) => `${v.toFixed(1)} h`, 10)}
        {panel("Fatiga y dolor", "De 1 (nada) a 7 (muchísimo)", num(cur.soreness, 1), (r) => r.soreness, (v) => v.toFixed(1), 7)}
      </div>

      {zoneWeeks.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="text-sm font-semibold text-ink">Zonas de frecuencia cardíaca</p>
          <p className="text-xs text-ink-3">Tiempo en cada zona, según su reloj</p>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-ink-2">
            {ZONE_COLORS.slice(0, zoneCount).map((c, i) => (
              <span key={c} className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm" style={{ background: c }} /> Z{i + 1}
              </span>
            ))}
          </div>
          <ul className="mt-3 space-y-2">
            {zoneWeeks.map((r) => {
              const z = zones.get(r.ws)!;
              const total = z.reduce((a, b) => a + b, 0);
              return (
                <li key={r.ws} className="flex items-center gap-3 text-xs text-ink-2">
                  <span className="w-14 shrink-0">{r.label}</span>
                  <span className="flex h-5 flex-1 gap-0.5 overflow-hidden rounded">
                    {z.map((s, i) =>
                      s ? (
                        <span
                          key={i}
                          title={`Z${i + 1}: ${fmtMinutes(Math.round(s / 60))} (${Math.round((s / total) * 100)} %)`}
                          style={{ width: `${(s / total) * 100}%`, background: ZONE_COLORS[i] }}
                        />
                      ) : null,
                    )}
                  </span>
                  <span className="w-16 shrink-0 text-right tabular-nums">{fmtMinutes(Math.round(total / 60))}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-ink-2 hover:text-ink">Ver como tabla</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[760px] tabular-nums">
            <thead className="text-left text-xs text-ink-3">
              <tr>
                {["Semana", "Series", "Plan hecho", "Min. plan.", "Min. hechos", "Carga", "Sueño", "Dolor", "Ánimo", "VFC", "Pulso", "Recup."].map((h) => (
                  <th key={h} className="py-1 pr-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.ws} className="border-t border-line">
                  {[
                    r.label,
                    num(r.sets),
                    num(r.done, 0, " %"),
                    num(r.plannedMin),
                    num(r.minutes),
                    num(r.load),
                    num(r.sleep, 1, " h"),
                    num(r.soreness, 1),
                    num(r.mood, 1),
                    num(r.hrv),
                    num(r.rhr),
                    num(r.recovery, 0, " %"),
                  ].map((c, i) => (
                    <td key={i} className="py-1.5 pr-3">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
