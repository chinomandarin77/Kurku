import { redirect } from "next/navigation";
import { requireUser, isStaff } from "@/lib/auth";

// El deportista registra sus sesiones en Formularios; el staff las ve en cada ficha.
export default async function SesionesPage() {
  const { profile } = await requireUser();
  redirect(isStaff(profile) ? "/equipos" : "/formularios");
}
