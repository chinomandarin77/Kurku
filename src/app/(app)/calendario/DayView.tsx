import Link from "next/link";
import type { EventLite } from "./EventDialog";
import { PLAN_LABEL } from "./planTypes";
import { chipClass } from "./eventColors";
import { isRangeKind } from "@/lib/events";

/** Vista de un solo día: lista ordenada por hora. */
export default function DayView({ dayKey, events, plan }: { dayKey: string; events: EventLite[]; plan?: { label: string; href: string } }) {
  const todays = events
    .filter((e) => {
      const start = e.starts_at.slice(0, 10);
      const end = (isRangeKind(e.kind) ? (e.ends_at ?? e.starts_at) : e.starts_at).slice(0, 10);
      return dayKey >= start && dayKey <= end;
    })
    .sort((a, b) => Number(!!a.all_day) - Number(!!b.all_day) || a.starts_at.localeCompare(b.starts_at));

  if (todays.length === 0 && !plan) {
    return (
      <div className="rounded-xl border border-line bg-surface p-8 text-center text-sm text-ink-3">
        No hay nada programado este día.
      </div>
    );
  }
  return (
    <ul className="space-y-2 rounded-xl border border-line bg-surface p-4">
      {todays.map((e) => (
        <li key={e.id}>
          <Link
            href={e.href ?? `/calendario/${e.id}`}
            className={`flex items-center gap-3 rounded-lg px-4 py-3 transition hover:brightness-95 ${chipClass(e.color, e.kind)}`}
          >
            <span className="w-14 shrink-0 text-sm font-semibold tabular-nums">
              {e.all_day || isRangeKind(e.kind) ? "Todo el día" : e.starts_at.slice(11, 16)}
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {e.done && <span title="Sesión registrada" className="mr-1 font-bold text-ok-text">✓</span>}
              {e.title}
              {e.who && <span className="ml-1 opacity-80">· {e.who}</span>}
              {e.plan_type && <span className="ml-1 opacity-70">· {PLAN_LABEL[e.plan_type]}</span>}
            </span>
          </Link>
        </li>
      ))}
      {plan && (
        <li>
          <Link href={plan.href} className="flex items-center gap-3 rounded-lg border border-dashed border-line-strong px-4 py-3 text-sm transition hover:border-brand">
            <span className="w-14 shrink-0 font-semibold text-ink-3">Físico</span>
            {plan.label}
          </Link>
        </li>
      )}
    </ul>
  );
}
