"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { denied, requireUser, isStaff } from "@/lib/auth";
import { sendAthleteInvite } from "@/lib/invite-email";

/** Solo rutas internas de la vista de equipos; cualquier otra cosa vuelve a /atletas. */
function returnTo(formData: FormData) {
  const r = String(formData.get("return_to") || "");
  return r.startsWith("/equipos/") && !r.includes("//") ? r : null;
}

function num(v: FormDataEntryValue | null) {
  const n = parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : null;
}

export async function saveAthlete(_prevState: string | null, formData: FormData) {
  const { supabase, profile } = await requireUser();
  const id = String(formData.get("id") || "");
  // el deportista puede editar la suya (RLS); el staff necesita permiso
  if (isStaff(profile) || id === "nuevo") {
    const no = denied(profile, "deportistas");
    if (no) return no;
  }
  const birthdate = String(formData.get("birthdate") || "").trim();
  const row = {
    team_id: profile!.team_id,
    full_name: String(formData.get("full_name") || "").trim(),
    boat_class: String(formData.get("boat_class") || "") || null,
    birthdate: birthdate || null,
    weight_kg: num(formData.get("weight_kg")),
    photo_url: String(formData.get("photo_url") || "") || null,
    notes: String(formData.get("notes") || "") || null,
    active: formData.get("active") === "on",
  };
  if (!row.full_name) return "Falta el nombre.";

  const isNew = !id || id === "nuevo";
  const q = isNew
    ? supabase.from("athletes").insert(row).select("id").single()
    : supabase.from("athletes").update(row).eq("id", id).select("id").single();
  const { data: saved, error } = await q;
  if (error) return error.message;

  revalidatePath("/atletas");
  revalidatePath("/equipos", "layout");
  // atleta nuevo con correo: se le manda el correo de acceso de una vez
  const email = String(formData.get("email") || "").trim();
  let mailFlag = "";
  if (isNew && email && saved?.id) {
    const r = await sendAthleteInvite(supabase, saved.id, email);
    mailFlag = r.ok ? "&correo=ok" : "&correo=error";
  }
  const back = returnTo(formData);
  // creado desde Equipos: directo a su ficha, para mandarle el link de acceso
  if (isNew && back && saved?.id && row.team_id) {
    redirect(`/equipos/${row.team_id}/${saved.id}/datos?nuevo=1${mailFlag}`);
  }
  redirect(back ?? "/atletas");
}

export async function deleteAthlete(formData: FormData) {
  const { supabase, profile } = await requireUser();
  const no = denied(profile, "deportistas");
  if (no) throw new Error(no);
  const id = String(formData.get("id") || "");
  const { error } = await supabase.from("athletes").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/atletas");
  revalidatePath("/equipos", "layout");
  redirect(returnTo(formData) ?? "/atletas");
}
