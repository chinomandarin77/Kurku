import { notFound, redirect } from "next/navigation";
import { can } from "@/lib/staff-access";
import { requireUser } from "@/lib/auth";
import { FORM_TEMPLATE, type Form } from "@/lib/forms";
import PageHead from "../../PageHead";
import FormBuilder from "../FormBuilder";
import { deleteForm } from "../actions";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ plantilla?: string; atleta?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();
  if (!can(profile, "formularios", "edit")) redirect("/formularios");
  const isNew = id === "nuevo";
  if (!isNew && !UUID_RE.test(id)) notFound();

  const [formRes, asgRes, { data: athletes }, groupsRes, membersRes] = await Promise.all([
    isNew ? Promise.resolve({ data: null }) : supabase.from("forms").select("*").eq("id", id).maybeSingle<Form>(),
    isNew ? Promise.resolve({ data: [] }) : supabase.from("form_assignments").select("athlete_id").eq("form_id", id),
    supabase.from("athletes").select("id, full_name").eq("team_id", profile!.team_id!).eq("active", true).order("full_name"),
    supabase.from("athlete_groups").select("id, name").order("name"),
    supabase.from("athlete_group_members").select("group_id, athlete_id"),
  ]);
  if (!isNew && !formRes.data) notFound();

  const groups = (groupsRes.data ?? []).map((g) => ({
    id: g.id as string,
    name: g.name as string,
    athlete_ids: (membersRes.data ?? []).filter((m) => m.group_id === g.id).map((m) => m.athlete_id as string),
  }));

  // llega desde el plan físico: queda asignado a ese deportista
  const target = isNew ? (athletes ?? []).find((a) => a.id === sp.atleta) : undefined;

  const base = formRes.data ?? {
    ...(sp.plantilla ? FORM_TEMPLATE : { title: "", description: null, questions: [{ id: "q1", type: "scale" as const, label: "", min: 1, max: 5, required: true }] }),
    assign_all: !target,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    active: true,
  };

  return (
    <div className="max-w-3xl">
      <PageHead eyebrow="Formularios" title={isNew ? "Nuevo formulario" : "Editar formulario"} />
      <FormBuilder
        form={{ ...base, id: isNew ? null : id }}
        assignedIds={target ? [target.id] : (asgRes.data ?? []).map((a) => a.athlete_id as string)}
        backTo={target?.id}
        athletes={athletes ?? []}
        groups={groups}
      />
      {!isNew && (
        <form action={deleteForm} className="mt-8 border-t border-line pt-4">
          <input type="hidden" name="id" value={id} />
          <button className="text-sm text-bad-text hover:underline">Eliminar formulario y todas sus respuestas</button>
        </form>
      )}
    </div>
  );
}
