const barW = 300;
const H = 92;

/** Barras por semana: la actual resaltada, las demás en tono claro. */
export default function WeekBars({
  title,
  weeks,
  current,
  max: fixedMax,
}: {
  title: string;
  weeks: { key: string; label: string; value: number | null; tip: string }[];
  /** índice de la semana resaltada */
  current: number;
  /** tope de la escala (por defecto, el mayor valor) */
  max?: number;
}) {
  const max = fixedMax ?? Math.max(1, ...weeks.map((w) => w.value ?? 0));
  const bar = barW / weeks.length;
  const last = weeks.length - 1;
  return (
    <svg viewBox={`0 0 ${barW} ${H + 16}`} role="img" aria-label={`${title} por semana`} className="mt-2 w-full">
      {weeks.map((w, i) => {
        const h = w.value ? Math.max(3, Math.min(1, w.value / max) * H) : 0;
        return (
          <g key={w.key}>
            <title>{w.tip}</title>
            <rect x={i * bar} y={0} width={bar} height={H + 16} fill="transparent" />
            {h ? <rect x={i * bar + 3} y={H - h} width={bar - 6} height={h} rx={3} fill={i === current ? "#d64520" : "#ffb8a6"} /> : null}
            {(i === 0 || i === current || i === last) && (
              <text
                x={i === 0 ? 0 : i === last ? barW : i * bar + bar / 2}
                y={H + 13}
                textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}
                fontSize="10"
                fill="#64748b"
                fontWeight={i === current ? 700 : 400}
              >
                {w.label}
              </text>
            )}
          </g>
        );
      })}
      <line x1="0" x2={barW} y1={H} y2={H} stroke="#e4e7eb" />
    </svg>
  );
}
