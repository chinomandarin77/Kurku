import { redirect } from "next/navigation";
import { rajdhani } from "../fonts";
import { myTeams } from "./data";

export default async function EquiposPage() {
  const teams = await myTeams();
  // con un solo equipo no hay nada que elegir: directo a sus deportistas
  if (teams.length === 1) redirect(`/equipos/${teams[0].id}`);

  return (
    <section className="hidden flex-1 items-center justify-center p-10 text-center lg:flex">
      <div>
        <p className={`${rajdhani.className} text-xl font-bold text-ink`}>Elige un equipo</p>
        <p className="mt-1 text-sm text-ink-3">Vas a ver sus deportistas en la columna de al lado.</p>
      </div>
    </section>
  );
}
