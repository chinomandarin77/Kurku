"use server";

import { localNow } from "@/lib/date";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { denied, requireUser } from "@/lib/auth";
import { cleanQuestions, formAppliesTo, localYmd, parseAnswers, type Form } from "@/lib/forms";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MISSING = /forms|form_assignments|form_responses/;

function friendly(message: string) {
  return /does not exist|schema cache/i.test(message) && MISSING.test(message)
    ? "Falta correr la migración 0023_forms_groups_invites.sql en Supabase."
    : message;
}

async function staff() {
  const ctx = await requireUser();
  const no = denied(ctx.profile, "formularios");
  if (no || !ctx.profile?.team_id) throw new Error(no ?? "Sin equipo.");
  return { ...ctx, teamId: ctx.profile.team_id };
}

/** Crear o editar un formulario (con sus preguntas, días y a quién va). */
export async function saveForm(_prev: string | null, fd: FormData): Promise<string | null> {
  const { supabase, teamId } = await staff();
  const id = String(fd.get("id") || "");
  const title = String(fd.get("title") || "").trim().slice(0, 120);
  if (!title) return "Ponle un nombre al formulario.";

  let questions;
  try {
    questions = cleanQuestions(JSON.parse(String(fd.get("questions") || "[]")));
  } catch {
    return "No se pudieron leer las preguntas.";
  }
  if (!questions.length) return "Agrega al menos una pregunta (con su texto).";

  const weekdays = fd
    .getAll("weekdays")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  if (!weekdays.length) return "Elige al menos un día de la semana.";

  const assignAll = fd.get("assign") !== "some";
  const athleteIds = fd.getAll("athlete_ids").map(String).filter((x) => UUID_RE.test(x));
  if (!assignAll && !athleteIds.length) return "Elige al menos un deportista (o asígnalo a todo el equipo).";

  const row = {
    team_id: teamId,
    title,
    description: String(fd.get("description") || "").trim().slice(0, 500) || null,
    questions,
    weekdays: [...new Set(weekdays)].sort(),
    assign_all: assignAll,
    active: fd.get("active") === "on",
    updated_at: new Date().toISOString(),
  };

  let formId = id;
  if (UUID_RE.test(id)) {
    const { error } = await supabase.from("forms").update(row).eq("id", id).eq("team_id", teamId);
    if (error) return friendly(error.message);
  } else {
    const { data, error } = await supabase.from("forms").insert(row).select("id").single();
    if (error) return friendly(error.message);
    formId = data.id;
  }

  // asignaciones: se reemplazan enteras
  const del = await supabase.from("form_assignments").delete().eq("form_id", formId);
  if (del.error) return friendly(del.error.message);
  if (!assignAll) {
    const { error } = await supabase
      .from("form_assignments")
      .insert(athleteIds.map((athlete_id) => ({ form_id: formId, athlete_id })));
    if (error) return friendly(error.message);
  }

  revalidatePath("/formularios");
  revalidatePath("/equipos", "layout");
  revalidatePath("/rutina", "layout");
  // si se creó desde el plan físico de un deportista, vuelve ahí
  const back = String(fd.get("volver") || "");
  redirect(UUID_RE.test(back) ? `/equipos/${teamId}/${back}/rutina` : `/formularios?guardado=${formId}`);
}

/** Añade o quita un formulario a un deportista (desde su plan físico). */
export async function assignForm(formId: string, athleteId: string, on: boolean): Promise<{ error?: string }> {
  const { supabase, profile } = await requireUser();
  const no = denied(profile, "formularios");
  if (no) return { error: no };
  if (!UUID_RE.test(formId) || !UUID_RE.test(athleteId)) return { error: "Formulario inválido." };
  const { error } = on
    ? await supabase.from("form_assignments").upsert({ form_id: formId, athlete_id: athleteId }, { onConflict: "form_id,athlete_id", ignoreDuplicates: true })
    : await supabase.from("form_assignments").delete().eq("form_id", formId).eq("athlete_id", athleteId);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/formularios");
  revalidatePath("/rutina", "layout");
  revalidatePath("/equipos", "layout");
  return {};
}

export async function setFormActive(fd: FormData) {
  const { supabase, teamId } = await staff();
  const id = String(fd.get("id") || "");
  if (!UUID_RE.test(id)) return;
  await supabase.from("forms").update({ active: fd.get("active") === "1" }).eq("id", id).eq("team_id", teamId);
  revalidatePath("/formularios");
}

export async function deleteForm(fd: FormData) {
  const { supabase, teamId } = await staff();
  const id = String(fd.get("id") || "");
  if (!UUID_RE.test(id)) return;
  const { error } = await supabase.from("forms").delete().eq("id", id).eq("team_id", teamId);
  if (error) throw new Error(friendly(error.message));
  revalidatePath("/formularios");
  redirect("/formularios");
}

/** El deportista responde un formulario hoy (si vuelve a enviarlo, se actualiza). */
export async function submitResponse(formId: string, raw: Record<string, unknown>): Promise<{ error?: string }> {
  if (!UUID_RE.test(formId)) return { error: "Formulario inválido." };
  const { supabase, user, profile } = await requireUser();
  if (!profile?.team_id) return { error: "No perteneces a un equipo." };

  const { data: me } = await supabase
    .from("athletes")
    .select("id")
    .eq("profile_id", user.id)
    .eq("team_id", profile.team_id)
    .maybeSingle();
  if (!me) return { error: "Tu cuenta no está vinculada a un deportista del equipo." };

  const [{ data: form, error: fErr }, { data: assigned }] = await Promise.all([
    supabase.from("forms").select("*").eq("id", formId).maybeSingle<Form>(),
    supabase.from("form_assignments").select("form_id, athlete_id").eq("form_id", formId).eq("athlete_id", me.id),
  ]);
  if (fErr) return { error: friendly(fErr.message) };
  if (!form) return { error: "Este formulario ya no existe." };

  const now = localNow();
  const set = new Set((assigned ?? []).map((a) => `${a.form_id}:${a.athlete_id}`));
  if (!formAppliesTo(form, me.id, now.getDay(), set)) return { error: "Este formulario no te toca hoy." };

  const { answers, error } = parseAnswers(form.questions, raw);
  if (error) return { error };

  const { error: upErr } = await supabase.from("form_responses").upsert(
    {
      form_id: form.id,
      team_id: profile.team_id,
      athlete_id: me.id,
      response_date: localYmd(now),
      answers,
      updated_at: now.toISOString(),
    },
    { onConflict: "form_id,athlete_id,response_date" },
  );
  if (upErr) return { error: friendly(upErr.message) };

  revalidatePath("/formularios");
  revalidatePath("/dashboard");
  revalidatePath("/rutina");
  return {};
}
