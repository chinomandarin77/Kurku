import { localNow } from "@/lib/date";
import Link from "next/link";
import { requireArea, requireUser, isStaff } from "@/lib/auth";
import { can } from "@/lib/staff-access";
import { answerText, formAppliesTo, localYmd, weekdaysLabel, type Answers, type Form } from "@/lib/forms";
import PageHead from "../PageHead";
import { Badge, Card, Empty, LinkButton } from "../ui";
import { rajdhani } from "../fonts";
import FillForm from "./FillForm";
import DebriefForm from "../calendario/DebriefForm";
import DemoCheckinForm from "../salud/DemoCheckinForm";
import MyCheckin from "../salud/MyCheckin";
import { loadPendingDebriefs, loadTodayForms } from "../today";
import { setFormActive } from "./actions";

type Resp = { form_id: string; athlete_id: string; answers: Answers };

export default async function FormulariosPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { supabase, user, profile, previewRole } = await requireUser();
  requireArea(profile, "formularios");
  const canEdit = can(profile, "formularios", "edit");
  const sp = await searchParams;
  const today = localYmd();
  const weekday = localNow().getDay();

  const { data: formsData, error } = await supabase.from("forms").select("*").order("created_at");
  if (error) {
    return (
      <div className="space-y-6">
        <PageHead title="Formularios" />
        <Card>
          <Empty
            title="Los formularios todavía no están activados."
            hint={isStaff(profile) ? "Falta correr la migración 0023_forms_groups_invites.sql en Supabase." : "Tu coach todavía no los configuró."}
          />
        </Card>
      </div>
    );
  }
  const forms = (formsData ?? []) as Form[];

  // ── Deportista: lo que le toca hoy ──
  if (!isStaff(profile)) {
    const { data: me } = await supabase.from("athletes").select("id").eq("profile_id", user.id).eq("team_id", profile!.team_id!).maybeSingle();
    if (!me) {
      return (
        <div className="max-w-2xl space-y-6">
          <PageHead title="Formularios" />
          <p className="text-sm text-ink-3">Tu cuenta no está vinculada a un deportista todavía. Pídele a tu coach tu link de acceso.</p>
          {previewRole === "athlete" && <DemoCheckinForm />}
        </div>
      );
    }
    const [mine, debriefs] = await Promise.all([loadTodayForms(supabase, me.id), loadPendingDebriefs(supabase, me.id)]);

    return (
      <div className="max-w-2xl space-y-4">
        <PageHead
          eyebrow={localNow().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })}
          title="Formularios"
          subtitle="Lo que tu preparador necesita saber hoy."
        />
        {debriefs.map((e) => (
          <Link
            key={e.id}
            href={`/calendario/${e.id}?volver=/formularios`}
            className="flex items-center justify-between gap-3 rounded-[14px] border border-brand/40 bg-brand-soft px-5 py-4 transition hover:border-brand"
          >
            <span>
              <span className="block font-semibold text-ink">¿Cómo te fue en “{e.title}”?</span>
              <span className="text-sm text-ink-2">Registra minutos y esfuerzo.</span>
            </span>
            <span className="shrink-0 text-brand-text">Registrar →</span>
          </Link>
        ))}
        {mine.map((f) => (
          <FillForm key={f.form.id} form={f.form} existing={f.answers} />
        ))}
        <h2 className={`${rajdhani.className} pt-2 text-lg font-bold text-ink`}>Cómo llegas hoy</h2>
        <MyCheckin supabase={supabase} athleteId={me.id} />
        <Card>
          <details>
            <summary className="cursor-pointer font-semibold text-ink">Registrar una sesión que hiciste por tu cuenta</summary>
            <div className="mt-4">
              <DebriefForm eventId={null} free />
            </div>
          </details>
        </Card>
      </div>
    );
  }

  // ── Staff: lista de formularios + quién respondió hoy ──
  const [{ data: athletes }, { data: asg }, { data: resp }] = await Promise.all([
    supabase.from("athletes").select("id, full_name").eq("team_id", profile!.team_id!).eq("active", true).order("full_name"),
    supabase.from("form_assignments").select("form_id, athlete_id"),
    supabase.from("form_responses").select("form_id, athlete_id, answers").eq("response_date", today),
  ]);
  const assigned = new Set((asg ?? []).map((a) => `${a.form_id}:${a.athlete_id}`));
  const respByForm = new Map<string, Map<string, Answers>>();
  for (const r of (resp ?? []) as Resp[]) {
    if (!respByForm.has(r.form_id)) respByForm.set(r.form_id, new Map());
    respByForm.get(r.form_id)!.set(r.athlete_id, r.answers);
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHead
          eyebrow="Espacio de trabajo"
          title="Formularios"
          subtitle="Tus propias encuestas: eliges las preguntas, los días y quién las responde."
        />
        {canEdit && (
          <LinkButton href="/formularios/nuevo" variant="primary" size="sm" className="mb-6">
            Nuevo formulario
          </LinkButton>
        )}
      </div>

      {sp.guardado && <p className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok-text">Formulario guardado.</p>}

      {!forms.length ? (
        <Card>
          <Empty
            title="Todavía no tienes formularios."
            hint={canEdit ? "Empieza con la plantilla de wellness diario y ajústala a tu equipo." : undefined}
            action={
              canEdit && <LinkButton href="/formularios/nuevo?plantilla=1" variant="primary" size="sm">
                Usar plantilla
              </LinkButton>
            }
          />
        </Card>
      ) : (
        forms.map((f) => {
          const due = (athletes ?? []).filter((a) => formAppliesTo(f, a.id, weekday, assigned));
          const got = respByForm.get(f.id) ?? new Map<string, Answers>();
          const assignees = f.assign_all ? "Todo el equipo" : `${(athletes ?? []).filter((a) => assigned.has(`${f.id}:${a.id}`)).length} deportistas`;
          return (
            <Card key={f.id} className={f.active ? "" : "opacity-70"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className={`${rajdhani.className} text-lg font-bold`}>{f.title}</h2>
                  <p className="mt-0.5 text-sm text-ink-3">
                    {f.questions.length} pregunta{f.questions.length === 1 ? "" : "s"} · {weekdaysLabel(f.weekdays)} · {assignees}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!f.active && <Badge>Pausado</Badge>}
                  {canEdit && <form action={setFormActive}>
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="active" value={f.active ? "0" : "1"} />
                    <button className="rounded-lg px-2.5 py-1.5 text-sm text-ink-3 hover:bg-sunken hover:text-ink">{f.active ? "Pausar" : "Activar"}</button>
                  </form>}
                  {canEdit && <LinkButton href={`/formularios/${f.id}`} size="sm">
                    Editar
                  </LinkButton>}
                </div>
              </div>

              {f.active &&
                (due.length ? (
                  <details className="mt-4 border-t border-line pt-3">
                    <summary className="cursor-pointer text-sm">
                      <span className="font-medium text-ink">Hoy: {due.filter((a) => got.has(a.id)).length} de {due.length} respondieron</span>
                      <span className="text-ink-3"> · ver respuestas</span>
                    </summary>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full min-w-[480px] text-sm">
                        <thead className="text-left text-xs text-ink-3">
                          <tr>
                            <th className="py-1 pr-3 font-medium">Deportista</th>
                            {f.questions.map((q) => (
                              <th key={q.id} className="max-w-[140px] truncate py-1 pr-3 font-medium" title={q.label}>
                                {q.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {due.map((a) => {
                            const ans = got.get(a.id);
                            return (
                              <tr key={a.id} className="border-t border-line">
                                <td className="py-2 pr-3">{a.full_name}</td>
                                {ans ? (
                                  f.questions.map((q) => (
                                    <td key={q.id} className="max-w-[200px] py-2 pr-3 text-ink-2">
                                      {answerText(q, ans[q.id])}
                                    </td>
                                  ))
                                ) : (
                                  <td colSpan={f.questions.length} className="py-2 text-warn-text">
                                    Pendiente
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ) : (
                  <p className="mt-4 border-t border-line pt-3 text-sm text-ink-3">Hoy no le toca a nadie.</p>
                ))}
            </Card>
          );
        })
      )}

      <p className="text-xs text-ink-3">
        El historial de cada deportista está en <Link href="/equipos" className="text-brand-text hover:underline">Equipos</Link> → deportista → Salud y formularios.
      </p>
    </div>
  );
}
