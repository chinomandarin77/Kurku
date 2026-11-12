import Link from "next/link";
import { requireUser, isStaff } from "@/lib/auth";
import { rajdhani } from "../fonts";
import PageHead from "../PageHead";
import WelcomeModal from "../WelcomeModal";
import { Card } from "../ui";
import { getTodayCheckinStatus } from "../today";
import ViewAllToggle from "./ViewAllToggle";
import StaffPanel from "./StaffPanel";
import { daysUntil, hasDebrief } from "@/lib/events";
import { formAppliesTo, localYmd, type Form } from "@/lib/forms";

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { supabase, user, profile } = await requireUser();
  const { welcome } = await searchParams;

  if (!isStaff(profile)) {
    return <AthleteHome supabase={supabase} user={user} profile={profile!} welcome={welcome === "1"} />;
  }

  return <StaffPanel supabase={supabase} user={user} profile={profile!} welcome={welcome === "1"} />;
}

async function AthleteHome({
  supabase,
  user,
  profile,
  welcome,
}: {
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"];
  user: Awaited<ReturnType<typeof requireUser>>["user"];
  profile: NonNullable<Awaited<ReturnType<typeof requireUser>>["profile"]>;
  welcome: boolean;
}) {
  const { data: myAthlete } = await supabase
    .from("athletes")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle();
  const myAthleteId = myAthlete?.id;

  const weekday = new Date().getDay();
  const dow = (new Date().getDay() + 6) % 7;
  const monday = new Date();
  monday.setDate(monday.getDate() - dow);
  const weekStart = monday.toISOString().slice(0, 10);

  const [checkin, { data: routine }, { data: checkRow }, { data: nextEvents }, { data: myGroupRows }] = await Promise.all([
    getTodayCheckinStatus(supabase, profile),
    myAthleteId
      ? supabase.from("routines").select("title, days").eq("athlete_id", myAthleteId).maybeSingle()
      : Promise.resolve({ data: null }),
    myAthleteId
      ? supabase
          .from("routine_checks")
          .select("done_indexes")
          .eq("athlete_id", myAthleteId)
          .eq("week_start", weekStart)
          .eq("weekday", weekday)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("events")
      .select("*")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(30),
    myAthleteId
      ? supabase.from("athlete_group_members").select("group_id").eq("athlete_id", myAthleteId)
      : Promise.resolve({ data: null }),
  ]);
  const myGroups = new Set((myGroupRows ?? []).map((g) => g.group_id as string));

  type RoutineDay = {
    kind: "gym" | "other" | "rest";
    title: string;
    focus?: string;
    notes?: string;
    exercises?: unknown[];
  };
  const todayPlan = (routine?.days as Record<string, RoutineDay> | undefined)?.[String(weekday)];
  // formularios del coach que le tocan hoy y todavía no respondió
  let pendingForms = 0;
  if (myAthleteId) {
    const [{ data: forms }, { data: asg }, { data: resp }] = await Promise.all([
      supabase.from("forms").select("*").eq("active", true),
      supabase.from("form_assignments").select("form_id, athlete_id").eq("athlete_id", myAthleteId),
      supabase.from("form_responses").select("form_id").eq("athlete_id", myAthleteId).eq("response_date", localYmd()),
    ]);
    const set = new Set((asg ?? []).map((a) => `${a.form_id}:${a.athlete_id}`));
    const done = new Set((resp ?? []).map((r) => r.form_id as string));
    pendingForms = ((forms ?? []) as Form[]).filter((f) => formAppliesTo(f, myAthleteId, weekday, set) && !done.has(f.id)).length;
  }
  // sesiones de hoy y ayer que le tocaban y todavía no registró ("¿Cómo te fue?")
  type Ev = { id: string; title: string; kind: string; starts_at: string; athlete_id: string | null; group_id?: string | null };
  const isMine = (e: Ev) =>
    (!e.athlete_id && !e.group_id) || e.athlete_id === myAthleteId || (!!e.group_id && myGroups.has(e.group_id));
  let pendingDebriefs: Ev[] = [];
  if (myAthleteId) {
    const since = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
    const [{ data: recent }, { data: myLogs }] = await Promise.all([
      supabase.from("events").select("*").gte("starts_at", `${since}T00:00:00Z`).lte("starts_at", new Date().toISOString()).order("starts_at", { ascending: false }),
      supabase.from("session_logs").select("event_id").eq("athlete_id", myAthleteId).gte("log_date", since),
    ]);
    const logged = new Set((myLogs ?? []).map((l) => l.event_id as string | null));
    pendingDebriefs = ((recent ?? []) as Ev[]).filter((e) => hasDebrief(e.kind) && isMine(e) && !logged.has(e.id)).slice(0, 3);
  }
  const nextComp = ((nextEvents ?? []) as Ev[]).find((e) => e.kind === "regatta" && isMine(e));
  const doneCount = checkRow?.done_indexes?.length ?? 0;
  const totalEx = todayPlan?.exercises?.length ?? 0;

  const nextEvent = (
    (nextEvents as { id: string; title: string; kind: string; starts_at: string; athlete_id: string | null; group_id?: string | null }[] | null) ?? []
  ).find(
    (e) => (!e.athlete_id && !e.group_id) || e.athlete_id === myAthleteId || (!!e.group_id && myGroups.has(e.group_id)),
  );

  const rutinaSub = !todayPlan
    ? "Sin plan para hoy"
    : todayPlan.kind === "gym"
      ? totalEx
        ? `${doneCount} de ${totalEx} hecho`
        : todayPlan.title
      : todayPlan.title;

  const calSub = nextEvent
    ? `${nextEvent.kind === "regatta" ? "Regata" : "Entreno"} · ${new Date(nextEvent.starts_at).toLocaleDateString("es-PE", { day: "numeric", month: "short" })} · ${nextEvent.title}`
    : "Nada próximo";

  const saludSub = myAthleteId
    ? checkin.done
      ? "Hoy: listo ✓"
      : "Falta llenar hoy"
    : "No vinculado a atleta";

  return (
    <div className="space-y-6">
      <WelcomeModal show={welcome} />
      <PageHead eyebrow={new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })} title="Hoy" />

      {nextComp && (
        <Link
          href={`/calendario/${nextComp.id}`}
          className="flex items-center gap-4 rounded-[14px] border border-line bg-surface px-5 py-4 transition hover:border-brand"
        >
          <span className={`${rajdhani.className} text-4xl font-bold tabular-nums text-brand-text`}>{daysUntil(nextComp.starts_at)}</span>
          <span>
            <span className="block text-sm text-ink-3">días para</span>
            <span className="font-semibold text-ink">{nextComp.title}</span>
          </span>
        </Link>
      )}

      {pendingDebriefs.map((e) => (
        <Link
          key={e.id}
          href={`/calendario/${e.id}`}
          className="flex items-center justify-between gap-3 rounded-[14px] border border-brand/40 bg-brand-soft px-5 py-4 transition hover:border-brand"
        >
          <span>
            <span className="block font-semibold text-ink">¿Cómo te fue en “{e.title}”?</span>
            <span className="text-sm text-ink-2">Registra minutos y esfuerzo: toma 20 segundos.</span>
          </span>
          <span className="shrink-0 text-brand-text">Registrar →</span>
        </Link>
      ))}

      {pendingForms > 0 && (
        <Link
          href="/formularios"
          className="flex items-center justify-between gap-3 rounded-[14px] border border-brand/40 bg-brand-soft px-5 py-4 transition hover:border-brand"
        >
          <span>
            <span className="block font-semibold text-ink">
              📝 Tienes {pendingForms} formulario{pendingForms === 1 ? "" : "s"} por responder hoy
            </span>
            <span className="text-sm text-ink-2">Te toma menos de un minuto.</span>
          </span>
          <span className="text-brand-text">Responder →</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <BigTile href="/rutina" emoji="🏋️" title="Mi rutina" subtitle={rutinaSub} />
        <BigTile href="/calendario" emoji="📅" title="Mi calendario" subtitle={calSub} />
        <BigTile href="/salud" emoji="❤️" title="Mi salud" subtitle={saludSub} highlight={myAthleteId ? !checkin.done : false} />
      </div>

      <ViewAllToggle />
    </div>
  );
}

function BigTile({
  href,
  emoji,
  title,
  subtitle,
  highlight,
}: {
  href: string;
  emoji: string;
  title: string;
  subtitle: string;
  highlight?: boolean;
}) {
  return (
    <Link href={href} className="block">
      <Card
        className={`h-full text-center transition hover:border-brand/50 ${
          highlight ? "border-brand/40 bg-brand-soft" : ""
        }`}
      >
        <span className="text-4xl" aria-hidden>
          {emoji}
        </span>
        <p className={`${rajdhani.className} mt-2 text-xl font-bold text-ink`}>{title}</p>
        <p className="mt-1 text-sm text-ink-2">{subtitle}</p>
      </Card>
    </Link>
  );
}
