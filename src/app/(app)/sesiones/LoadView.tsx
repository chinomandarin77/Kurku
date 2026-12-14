import Link from "next/link";
import { FEELING, acwrTone, fmtMinutes, loadStats, sessionLoad, weeklySeries, type LogLite } from "@/lib/load";
import { Card, CardHeader, Empty } from "../ui";
import { rajdhani } from "../fonts";
import { deleteLog, markSeen } from "../calendario/actions";

export type SessionLog = LogLite & {
  id: string;
  event_id: string | null;
  title: string | null;
  feeling: number | null;
  notes: string | null;
  coach_seen_at: string | null;
};

/** Carga de entrenamiento de un deportista: indicadores, 8 semanas y sesiones. */
export default function LoadView({
  logs,
  staff,
  eventBack,
}: {
  logs: SessionLog[];
  /** el coach puede marcar "vista"; el deportista puede borrar las suyas */
  staff: boolean;
  /** a dónde vuelve el link "← Volver" del evento */
  eventBack?: string;
}) {
  const s = loadStats(logs);
  const series = weeklySeries(logs, 8);
  const max = Math.max(1, ...series.map((w) => w.load));
  const tone = acwrTone(s.acwr);
  const W = 560, H = 150, bar = W / series.length;

  const stat = (label: string, value: string, hint?: string, cls = "") => (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <p className="text-xs text-ink-3">{label}</p>
      <p className={`${rajdhani.className} mt-1 text-2xl font-bold tabular-nums ${cls}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat("Carga 7 días", String(Math.round(s.week)), `${s.sessions} sesion${s.sessions === 1 ? "" : "es"} · ${fmtMinutes(s.minutes)}`)}
        {stat("Agudo : crónico", s.acwr != null ? s.acwr.toFixed(2) : "—", tone.label, tone.cls)}
        {stat(
          "Monotonía",
          s.monotony != null ? s.monotony.toFixed(1) : "—",
          s.monotony != null && s.monotony > 2 ? "Alta: días muy parecidos" : "Variedad entre días",
          s.monotony != null && s.monotony > 2 ? "text-warn-text" : "",
        )}
        {stat("Strain", s.strain != null ? String(Math.round(s.strain)) : "—", "Carga × monotonía")}
      </div>

      <Card>
        <CardHeader title="Carga por semana" hint="RPE × minutos de cada sesión, sumado por semana" />
        <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Carga de las últimas 8 semanas" className="w-full max-w-2xl">
          {series.map((w, i) => {
            const h = (w.load / max) * (H - 18);
            const last = i === series.length - 1;
            return (
              <g key={w.start}>
                <title>{`Semana del ${w.label}: carga ${w.load} · ${w.sessions} sesiones · ${fmtMinutes(w.minutes)}`}</title>
                <rect x={i * bar + 8} y={H - h} width={bar - 16} height={Math.max(h, 1)} rx={4} fill={last ? "#d64520" : "#ffb8a6"} />
                {w.load > 0 && (
                  <text x={i * bar + bar / 2} y={H - h - 5} textAnchor="middle" fontSize="11" fill="#475569">
                    {w.load}
                  </text>
                )}
                <text x={i * bar + bar / 2} y={H + 15} textAnchor="middle" fontSize="10" fill="#64748b">
                  {w.label}
                </text>
              </g>
            );
          })}
          <line x1="0" x2={W} y1={H} y2={H} stroke="#e4e7eb" />
        </svg>
        <p className="mt-2 text-xs text-ink-3">
          Agudo:crónico entre 0.8 y 1.3 es lo ideal; sobre 1.5 sube el riesgo de lesión. Monotonía sobre 2 indica poca variación entre días.
        </p>
      </Card>

      <Card className="overflow-x-auto">
        <CardHeader title="Sesiones registradas" />
        {!logs.length ? (
          <Empty title="Todavía no hay sesiones registradas." hint="Se registran al responder “¿Cómo te fue?” en cada entrenamiento." />
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-ink-3">
              <tr>
                <th className="py-1 pr-3 font-medium">Día</th>
                <th className="pr-3 font-medium">Sesión</th>
                <th className="pr-3 font-medium">Duración</th>
                <th className="pr-3 font-medium">RPE</th>
                <th className="pr-3 text-right font-medium">Carga</th>
                <th className="pr-3 font-medium">Sensación</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...logs]
                .sort((a, b) => (a.log_date < b.log_date ? 1 : -1))
                .slice(0, 40)
                .map((l) => (
                  <tr key={l.id} className="border-t border-line align-top">
                    <td className="py-2 pr-3 capitalize text-ink-2">
                      {new Date(`${l.log_date}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" })}
                    </td>
                    <td className="max-w-[240px] py-2 pr-3">
                      {l.event_id ? (
                        <Link
                          href={`/calendario/${l.event_id}${eventBack ? `?volver=${encodeURIComponent(eventBack)}` : ""}`}
                          className="font-medium hover:text-brand-text hover:underline"
                        >
                          {l.title ?? "Sesión"}
                        </Link>
                      ) : (
                        <span className="font-medium">{l.title ?? "Sesión libre"}</span>
                      )}
                      {l.notes && <p className="text-xs text-ink-3">“{l.notes}”</p>}
                    </td>
                    <td className="py-2 pr-3">{l.duration_min ? fmtMinutes(l.duration_min) : "—"}</td>
                    <td className="py-2 pr-3">{l.rpe ?? "—"}</td>
                    <td className="py-2 pr-3 text-right font-semibold tabular-nums">{sessionLoad(l)}</td>
                    <td className="py-2 pr-3 text-ink-2">{l.feeling ? FEELING[l.feeling] : "—"}</td>
                    <td className="py-2 text-right">
                      {staff ? (
                        l.coach_seen_at ? (
                          <span className="text-xs text-ok-text">Vista ✓</span>
                        ) : (
                          <form action={markSeen}>
                            <input type="hidden" name="id" value={l.id} />
                            <button className="text-xs font-semibold text-brand-text hover:underline">Marcar vista</button>
                          </form>
                        )
                      ) : (
                        <span className="flex items-center justify-end gap-3">
                          {l.coach_seen_at && <span className="text-xs text-ok-text">Vista por tu coach ✓</span>}
                          <form action={deleteLog}>
                            <input type="hidden" name="id" value={l.id} />
                            <button className="text-xs text-ink-3 hover:text-bad-text hover:underline">borrar</button>
                          </form>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
