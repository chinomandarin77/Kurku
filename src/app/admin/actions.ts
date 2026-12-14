"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@/lib/admin";
import { isPlan, isStatus } from "@/lib/plans";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T23:59:59Z`).toISOString() : null;
};
const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return String(v ?? "").trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Cambiar plan / estado / fechas de un equipo (queda en el registro). */
export async function setSubscription(_prev: string | null, fd: FormData): Promise<string | null> {
  const { supabase } = await requirePlatformAdmin();
  const teamId = String(fd.get("team_id") || "");
  const plan = String(fd.get("plan") || "");
  const status = String(fd.get("status") || "");
  if (!UUID_RE.test(teamId)) return "Equipo inválido.";
  if (!isPlan(plan) || !isStatus(status)) return "Plan o estado inválido.";

  const { error } = await supabase.rpc("admin_set_subscription", {
    p_team_id: teamId,
    p_plan: plan,
    p_status: status,
    p_trial_ends_at: date(fd.get("trial_ends_at")),
    p_current_period_end: date(fd.get("current_period_end")),
    p_athlete_limit: num(fd.get("athlete_limit")),
    p_price_monthly: num(fd.get("price_monthly")),
    p_currency: String(fd.get("currency") || "USD").toUpperCase().slice(0, 3),
    p_notes: String(fd.get("notes") || "").trim().slice(0, 1000) || null,
  });
  if (error) return error.message;
  revalidatePath("/admin", "layout");
  return "ok";
}
