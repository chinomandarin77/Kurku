import { createClient } from "@/lib/supabase/server";

// Feed iCal de Kurku para Google Calendar / Apple Calendar / Outlook.
// La URL lleva un token personal (ver calendar_feeds en la migración 0025).

type Row = {
  id: string; kind: string; title: string; starts_at: string; ends_at: string | null;
  all_day: boolean | null; location: string | null; description: string | null; team_name: string;
};

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
const day = (iso: string) => iso.slice(0, 10).replace(/-/g, "");
const stamp = (iso: string) => `${day(iso)}T${iso.slice(11, 19).replace(/:/g, "")}`;
const nextDay = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
};
/** Líneas de más de 75 bytes se cortan (RFC 5545). */
const fold = (line: string) => line.replace(/(.{1,72})(?=.)/g, "$1\r\n ").replace(/\r\n $/, "");

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const raw = (await params).token.replace(/\.ics$/i, "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw)) {
    return new Response("Not found", { status: 404 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_feed_events", { p_token: raw });
  if (error) return new Response("Not found", { status: 404 });
  const rows = (data ?? []) as Row[];
  const now = stamp(new Date().toISOString());
  const name = rows[0]?.team_name ?? "Kurku";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kurku//Calendario//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Kurku · ${name}`)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const e of rows) {
    lines.push("BEGIN:VEVENT", `UID:${e.id}@kurku`, `DTSTAMP:${now}Z`);
    if (e.all_day || e.ends_at) {
      lines.push(`DTSTART;VALUE=DATE:${day(e.starts_at)}`, `DTEND;VALUE=DATE:${day(nextDay(e.ends_at ?? e.starts_at))}`);
    } else {
      // las horas se guardan "tal cual se escribieron": van como hora local flotante
      const end = new Date(Date.parse(e.starts_at) + 60 * 60000).toISOString();
      lines.push(`DTSTART:${stamp(e.starts_at)}`, `DTEND:${stamp(end)}`);
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");

  return new Response(lines.map(fold).join("\r\n") + "\r\n", {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, max-age=900",
      "content-disposition": 'inline; filename="kurku.ics"',
    },
  });
}
