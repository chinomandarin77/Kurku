import Link from "next/link";
import { requireUser, isStaff } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import { rajdhani } from "../fonts";
import PageHead from "../PageHead";
import Composer from "./Composer";

type Member = { id: string; full_name: string | null; role: string; avatar_url: string | null };
type Msg = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  coach: "Coach",
  fisico: "Preparador físico",
  nutricionista: "Nutricionista",
  athlete: "Atleta",
};

export default async function MensajesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string }>;
}) {
  const { supabase, user, profile, realProfile } = await requireUser();
  const sp = await searchParams;

  // comentarios de sesiones sin leer (hilos por evento y deportista)
  const { data: unreadComments } = await supabase
    .from("event_comments")
    .select("id, event_id, athlete_id, body, created_at, events(title), athletes(full_name)")
    // del otro lado: el staff ve los de los deportistas y al revés
    .eq("from_staff", !isStaff(realProfile ?? profile))
    .neq("author_id", user.id)
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(30);
  type Unread = { id: string; event_id: string; athlete_id: string; body: string; events: { title: string } | null; athletes: { full_name: string } | null };
  const answers = !isStaff(profile) || can(profile, "calendario", "edit");
  const sessionThreads = [
    ...new Map(((answers ? unreadComments ?? [] : []) as unknown as Unread[]).map((c) => [`${c.event_id}:${c.athlete_id}`, c])).values(),
  ];

  const [{ data: members }, { data: messages }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, avatar_url")
      .eq("team_id", profile!.team_id)
      .neq("id", user.id)
      .order("full_name"),
    supabase
      .from("direct_messages")
      .select("id, sender_id, recipient_id, body, created_at, read_at")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at"),
  ]);

  // títulos del staff ("Fisio", "Coach de agua"…); el deportista ve el rol
  const { data: titleRows } = isStaff(profile) ? await supabase.rpc("team_members_list") : { data: null };
  const titleOf = new Map(((titleRows ?? []) as { id: string; title?: string | null }[]).map((t) => [t.id, t.title]));
  const roleOf = (m: Member) => titleOf.get(m.id) || (ROLE_LABEL[m.role] ?? m.role);

  const byMember = new Map<string, Member>();
  for (const m of (members as Member[] | null) ?? []) byMember.set(m.id, m);

  // última fecha + no-leídos por contacto, a partir de los mensajes
  const lastAt = new Map<string, string>();
  const unread = new Map<string, number>();
  for (const m of (messages as Msg[] | null) ?? []) {
    const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
    lastAt.set(other, m.created_at);
    if (m.recipient_id === user.id && !m.read_at) {
      unread.set(other, (unread.get(other) ?? 0) + 1);
    }
  }

  const contacts = [...byMember.values()].sort((a, b) => {
    const la = lastAt.get(a.id) ?? "";
    const lb = lastAt.get(b.id) ?? "";
    return lb.localeCompare(la);
  });

  const activeId = sp.with && byMember.has(sp.with) ? sp.with : null;
  const active = activeId ? byMember.get(activeId)! : null;
  const thread = activeId
    ? ((messages as Msg[] | null) ?? []).filter(
        (m) => m.sender_id === activeId || m.recipient_id === activeId,
      )
    : [];

  return (
    <div className="space-y-6">
      <PageHead eyebrow="Privado" title="Mensajes" subtitle="Conversaciones 1 a 1 con cualquiera de tu equipo." />

      {sessionThreads.length > 0 && (
        <div className="rounded-xl border border-brand/40 bg-brand-soft p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-text">Comentarios nuevos en sesiones</p>
          <ul className="space-y-1.5 text-sm">
            {sessionThreads.map((c) => (
              <li key={c.id}>
                <Link href={`/calendario/${c.event_id}?atleta=${c.athlete_id}&volver=/mensajes`} className="hover:underline">
                  <span className="font-medium text-ink">{c.athletes?.full_name ?? "Deportista"}</span>
                  <span className="text-ink-2"> en “{c.events?.title ?? "sesión"}”: </span>
                  <span className="text-ink-3">{c.body.slice(0, 80)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-ink-3">
        Para hablar de un entrenamiento puntual, abre la sesión en el calendario y comenta ahí: queda todo junto con su registro.
      </p>

      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-[220px_1fr]">
        <div className="divide-y divide-line border-b border-line sm:border-b-0 sm:border-r">
          {contacts.map((c) => {
            const n = unread.get(c.id) ?? 0;
            return (
              <Link
                key={c.id}
                href={`/mensajes?with=${c.id}`}
                className={`flex items-center gap-2 px-4 py-3 text-sm transition hover:bg-sunken ${
                  activeId === c.id ? "bg-sunken" : ""
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
                  {(c.full_name || "?").charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-ink">{c.full_name || "—"}</span>
                  <span className="block text-xs text-ink-3">{roleOf(c)}</span>
                </span>
                {n > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-strong px-1 text-[10px] font-bold text-white">
                    {n}
                  </span>
                )}
              </Link>
            );
          })}
          {!contacts.length && (
            <p className="px-4 py-3 text-sm text-ink-3">Tu equipo no tiene más miembros.</p>
          )}
        </div>

        <div className="flex min-h-[420px] flex-col">
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-ink-3">
              Elige a alguien para empezar a escribirle.
            </div>
          ) : (
            <>
              <div className="border-b border-line px-4 py-3">
                <p className={`${rajdhani.className} text-base font-bold text-ink`}>{active.full_name}</p>
                <p className="text-xs text-ink-3">{roleOf(active)}</p>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {thread.map((m) => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div
                        className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${
                          mine ? "bg-brand-strong text-white" : "bg-sunken text-ink"
                        }`}
                      >
                        {m.body}
                        <div
                          className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-ink-3"}`}
                        >
                          {new Date(m.created_at).toLocaleTimeString("es-PE", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!thread.length && (
                  <p className="text-sm text-ink-3">Todavía no hay mensajes con {active.full_name}.</p>
                )}
              </div>

              <Composer recipientId={active.id} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
