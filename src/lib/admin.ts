import { notFound } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "./auth";

/** ¿Es parte del equipo de Kurku? (migración 0024). Sin la migración: no. */
export async function isPlatformAdmin(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("is_platform_admin");
  return !error && data === true;
}

/** Para las páginas de /admin: si no es admin de Kurku, la página "no existe". */
export async function requirePlatformAdmin() {
  const ctx = await requireUser();
  if (!(await isPlatformAdmin(ctx.supabase))) notFound();
  return ctx;
}
