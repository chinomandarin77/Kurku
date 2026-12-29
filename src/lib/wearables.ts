import type { SupabaseClient } from "@supabase/supabase-js";
import { daysAgo, todayYmd } from "./date";

// Trae sueño, recuperación y entrenamientos de los servicios que conectó el
// deportista. Corre siempre con su propia sesión: nadie más puede leer sus claves.

export const WHOOP_AUTH = "https://api.prod.whoop.com/oauth/oauth2/auth";
const WHOOP_TOKEN = "https://api.prod.whoop.com/oauth/oauth2/token";
const WHOOP_API = "https://api.prod.whoop.com/developer/v2";
export const WHOOP_SCOPES = "offline read:recovery read:sleep";
export const whoopReady = () => !!(process.env.WHOOP_CLIENT_ID && process.env.WHOOP_CLIENT_SECRET);

type Me = { id: string; team_id: string };
type Row = Record<string, unknown>;

const between = (v: unknown, min: number, max: number, round = true) => {
  const x = v == null ? NaN : Number(v);
  if (!Number.isFinite(x) || x < min || x > max) return null;
  return round ? Math.round(x) : Math.round(x * 100) / 100;
};
const saveDays = async (supabase: SupabaseClient, rows: Row[]) => {
  const useful = rows.filter((r) => ["sleep_hours", "sleep_score", "hrv", "resting_hr", "recovery"].some((k) => r[k] != null));
  if (!useful.length) return 0;
  const { error } = await supabase.from("recovery_daily").upsert(useful, { onConflict: "athlete_id,day,source" });
  if (error) throw new Error(error.message);
  return useful.length;
};
const get = async (url: string, authorization: string, name: string) => {
  const res = await fetch(url, { headers: { Authorization: authorization }, cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (res.status === 401 || res.status === 403) throw new Error(`${name} rechazó el acceso. Revisa tus datos o vuelve a conectar.`);
  if (!res.ok) throw new Error(`${name} respondió ${res.status}. Intenta más tarde.`);
  return res.json();
};

// ─── Intervals.icu (Garmin, Polar, COROS, Suunto, Oura…) ─────────────────

export async function syncIntervals(supabase: SupabaseClient, me: Me, cred: { id: string; key: string }) {
  const auth = `Basic ${Buffer.from(`API_KEY:${cred.key}`).toString("base64")}`;
  const base = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(cred.id)}`;
  const oldest = daysAgo(60);
  const [activities, wellness] = (await Promise.all([
    get(`${base}/activities?oldest=${oldest}&newest=${todayYmd()}T23:59:59`, auth, "Intervals.icu"),
    get(`${base}/wellness?oldest=${oldest}&newest=${todayYmd()}`, auth, "Intervals.icu"),
  ])) as [Row[], Row[]];

  const { data: existing, error: readError } = await supabase
    .from("training_sessions")
    .select("id, metrics")
    .eq("athlete_id", me.id)
    .eq("source", "intervals.icu")
    .limit(2000);
  if (readError) throw new Error(readError.message);
  const known = new Map((existing ?? []).map((e) => [(e.metrics as Row | null)?.intervals_activity_id, e] as const));
  const fresh: Row[] = [];
  for (const a of activities) {
    if (!a.id || typeof a.start_date_local !== "string") continue;
    const old = known.get(a.id);
    const metrics = {
      intervals_activity_id: a.id,
      type: a.type ?? null,
      name: a.name ?? null,
      avg_hr: between(a.average_heartrate, 30, 240),
      max_hr: between(a.max_heartrate, 30, 260),
      hr_zones: Array.isArray(a.icu_hr_zone_times) ? a.icu_hr_zone_times.slice(0, 7).map((s) => Number(s) || 0) : null,
    };
    if (!old) {
      fresh.push({
        team_id: me.team_id,
        athlete_id: me.id,
        session_date: a.start_date_local.slice(0, 10),
        source: "intervals.icu",
        duration_s: between(a.moving_time, 0, 1e6),
        distance_m: between(a.distance, 0, 1e8),
        rpe: between(a.icu_rpe, 1, 10),
        metrics,
      });
    } else if (metrics.hr_zones && !(old.metrics as Row).hr_zones) {
      // se importó antes de que Intervals calculara las zonas
      await supabase.from("training_sessions").update({ metrics }).eq("id", old.id);
    }
  }
  if (fresh.length) {
    const { error } = await supabase.from("training_sessions").insert(fresh);
    if (error) throw new Error(error.message);
  }

  const nights = await saveDays(
    supabase,
    wellness
      .filter((w) => /^\d{4}-\d{2}-\d{2}$/.test(String(w.id)))
      .map((w) => ({
        athlete_id: me.id,
        team_id: me.team_id,
        day: w.id,
        source: "intervals",
        sleep_hours: w.sleepSecs ? between(Number(w.sleepSecs) / 3600, 0.5, 24, false) : null,
        sleep_score: between(w.sleepScore, 0, 100),
        hrv: between(w.hrv, 1, 400, false),
        resting_hr: between(w.restingHR, 20, 200),
        recovery: between(w.readiness, 0, 100),
        updated_at: new Date().toISOString(),
      })),
  );
  return { activities: fresh.length, nights };
}

// ─── WHOOP directo ───────────────────────────────────────────────────────

export async function whoopToken(params: Record<string, string>) {
  const res = await fetch(WHOOP_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.WHOOP_CLIENT_ID!, client_secret: process.env.WHOOP_CLIENT_SECRET!, ...params }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error("WHOOP rechazó la conexión. Vuelve a conectar tu cuenta.");
  const t = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number };
  return {
    whoop_access_token: t.access_token,
    ...(t.refresh_token ? { whoop_refresh_token: t.refresh_token } : {}),
    whoop_expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(),
  };
}

type WhoopSleep = { id: string; end: string; timezone_offset: string; nap: boolean; score?: { stage_summary: Record<string, number>; sleep_performance_percentage?: number } };
type WhoopRecovery = { sleep_id: string; score?: { recovery_score: number; resting_heart_rate: number; hrv_rmssd_milli: number } };

/** Día local en que se despertó. */
function wakeDay(s: WhoopSleep) {
  const m = s.timezone_offset?.match(/^([+-])(\d{2}):?(\d{2})$/);
  const min = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(Date.parse(s.end) + min * 60000).toISOString().slice(0, 10);
}

export async function syncWhoop(
  supabase: SupabaseClient,
  me: Me,
  profileId: string,
  cred: { access: string; refresh: string | null; expires: string | null },
) {
  let access = cred.access;
  if (!cred.expires || Date.parse(cred.expires) < Date.now()) {
    if (!cred.refresh) throw new Error("La conexión con WHOOP venció. Vuelve a conectar tu cuenta.");
    const t = await whoopToken({ grant_type: "refresh_token", refresh_token: cred.refresh, scope: "offline" });
    access = t.whoop_access_token;
    // WHOOP invalida el token anterior: si no se guarda el nuevo, se pierde la conexión
    const { error } = await supabase.from("integrations").update(t).eq("profile_id", profileId);
    if (error) throw new Error(error.message);
  }
  const auth = `Bearer ${access}`;
  const [sleeps, recoveries] = (await Promise.all([
    get(`${WHOOP_API}/activity/sleep?limit=25`, auth, "WHOOP"),
    get(`${WHOOP_API}/recovery?limit=25`, auth, "WHOOP"),
  ])) as [{ records: WhoopSleep[] }, { records: WhoopRecovery[] }];

  const byDay = new Map<string, Row>();
  const recBySleep = new Map(recoveries.records.map((r) => [r.sleep_id, r.score]));
  for (const s of sleeps.records) {
    if (s.nap || !s.score) continue;
    const day = wakeDay(s);
    if (byDay.has(day)) continue; // vienen de la más reciente a la más antigua
    const st = s.score.stage_summary;
    const ms = (st.total_light_sleep_time_milli ?? 0) + (st.total_slow_wave_sleep_time_milli ?? 0) + (st.total_rem_sleep_time_milli ?? 0);
    const r = recBySleep.get(s.id);
    byDay.set(day, {
      athlete_id: me.id,
      team_id: me.team_id,
      day,
      source: "whoop",
      sleep_hours: ms ? between(ms / 36e5, 0.5, 24, false) : null,
      sleep_score: between(s.score.sleep_performance_percentage, 0, 100),
      hrv: between(r?.hrv_rmssd_milli, 1, 400, false),
      resting_hr: between(r?.resting_heart_rate, 20, 200),
      recovery: between(r?.recovery_score, 0, 100),
      updated_at: new Date().toISOString(),
    });
  }
  return { nights: await saveDays(supabase, [...byDay.values()]) };
}
