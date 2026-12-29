import { changeVsPrevious, fmtDay, weekLabel, type WeekStats } from "@/lib/plan";
import { Card, CardHeader } from "../ui";
import { rajdhani } from "../fonts";
import WeekBars from "../WeekBars";
import type { HistoryWeek } from "./data";

const fmt = (n: number) => Math.round(n).toLocaleString("es-PE");

/** Volumen e intensidad planificados, semana a semana. `stats` es lo que hay en pantalla, aunque no esté guardado. */
export default function PlanChart({ history, week, stats, live = true }: { history: HistoryWeek[]; week: string; stats: WeekStats; /** dentro del editor */ live?: boolean }) {
  const weeks = history.map((h) => (h.ws === week ? { ...h, stats: stats.exercises ? stats : null } : h));
  const at = weeks.findIndex((h) => h.ws === week);

  const metrics: { key: string; title: string; hint: string; unit: string; value: (s: WeekStats) => number | null }[] = [
    { key: "sets", title: "Volumen", hint: "Series de la semana", unit: "series", value: (s) => s.sets },
    { key: "ton", title: "Peso total", hint: "Series × reps × kg", unit: "kg", value: (s) => s.tonnage || null },
    { key: "int", title: "Intensidad", hint: "Peso medio por repetición", unit: "kg", value: (s) => s.avgKg },
  ];

  return (
    <Card className="mt-5">
      <CardHeader title="Carga planificada" hint={`${live ? "Se actualiza mientras editas. " : ""}Compara con el promedio de hasta 4 semanas anteriores con plan.`} />
      <div className="grid gap-6 md:grid-cols-3">
        {metrics.map((m) => {
          const vals = weeks.map((h) => (h.stats ? m.value(h.stats) : null));
          const cur = vals[at] ?? null;
          const change = changeVsPrevious(cur, vals.slice(0, at));
          return (
            <div key={m.key}>
              <p className="text-sm font-semibold text-ink">{m.title}</p>
              <p className="text-xs text-ink-3">{m.hint}</p>
              <p className={`${rajdhani.className} mt-1 text-2xl font-bold tabular-nums text-ink`}>
                {cur != null ? `${fmt(cur)} ${m.unit}` : "—"}
              </p>
              <p className="text-xs text-ink-2">
                {change == null ? "Sin semanas anteriores para comparar" : change === 0 ? "Igual que antes" : `${change > 0 ? "▲ +" : "▼ "}${change} % vs. antes`}
              </p>
              <WeekBars
                title={m.title}
                current={at}
                weeks={weeks.map((h, i) => ({
                  key: h.ws,
                  label: fmtDay(h.ws),
                  value: vals[i],
                  tip: `${weekLabel(h.ws)}: ${vals[i] != null ? `${fmt(vals[i])} ${m.unit}` : "sin plan"}`,
                }))}
              />
            </div>
          );
        })}
      </div>
      {stats.incomplete > 0 && (
        <p className="mt-3 text-xs text-warn-text">
          {stats.incomplete === 1 ? "Falta el peso o las repeticiones de 1 ejercicio" : `Falta el peso o las repeticiones de ${stats.incomplete} ejercicios`}: el
          peso total y la intensidad están incompletos.
        </p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-ink-2 hover:text-ink">Ver como tabla</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[480px] text-sm tabular-nums">
            <thead className="text-left text-xs text-ink-3">
              <tr>
                <th className="py-1 pr-3 font-medium">Semana</th>
                <th className="pr-3 text-right font-medium">Series</th>
                <th className="pr-3 text-right font-medium">Reps</th>
                <th className="pr-3 text-right font-medium">Peso total</th>
                <th className="pr-3 text-right font-medium">Kg por rep</th>
                <th className="text-right font-medium">Cumplido</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((h) => (
                <tr key={h.ws} className={`border-t border-line ${h.ws === week ? "font-semibold" : ""}`}>
                  <td className="py-1.5 pr-3 text-ink-2">{weekLabel(h.ws)}</td>
                  <td className="pr-3 text-right">{h.stats?.sets ?? "—"}</td>
                  <td className="pr-3 text-right">{h.stats ? fmt(h.stats.reps) : "—"}</td>
                  <td className="pr-3 text-right">{h.stats?.tonnage ? `${fmt(h.stats.tonnage)} kg` : "—"}</td>
                  <td className="pr-3 text-right">{h.stats?.avgKg ? fmt(h.stats.avgKg) : "—"}</td>
                  <td className="text-right">{h.done != null ? `${h.done} %` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}
