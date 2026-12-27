import { redirect } from "next/navigation";

// Las lesiones se registran en el calendario (la migración 0025 copió las antiguas).
export default function LesionesPage() {
  redirect("/calendario");
}
