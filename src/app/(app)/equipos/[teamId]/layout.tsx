import { AthletesColumn } from "../Columns";
import { switchTeam } from "../actions";
import { rajdhani } from "../../fonts";
import { can } from "@/lib/staff-access";
import { getTeam, myTeams, staffContext, teamAthletes, teamGroups } from "../data";

// Columna 2 (Deportistas del equipo elegido).
export default async function TeamLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const [{ profile }, team, athletes, teams, groups] = await Promise.all([
    staffContext(),
    getTeam(teamId),
    teamAthletes(teamId),
    myTeams(),
    teamGroups(teamId),
  ]);

  // solo el equipo activo tiene datos visibles: si llegan por link a otro, se ofrece cambiar
  if (!team.is_active) {
    return (
      <section className="flex flex-1 items-center justify-center p-10 text-center">
        <form action={switchTeam} className="max-w-sm">
          <input type="hidden" name="team_id" value={team.id} />
          <p className={`${rajdhani.className} text-xl font-bold text-ink`}>{team.name}</p>
          <p className="mt-1 text-sm text-ink-3">
            Ahora estás usando otro equipo. Al cambiar, el panel, el calendario y el resto de Kurku pasan a mostrar este.
          </p>
          <button className="mt-4 rounded-lg bg-brand-strong px-4 py-2 text-sm font-semibold text-white hover:brightness-110">
            Cambiar a {team.name}
          </button>
        </form>
      </section>
    );
  }

  return (
    <>
      <AthletesColumn team={team} athletes={athletes} groups={groups} showBack={teams.length > 1} canEdit={can(profile, "deportistas", "edit")} />
      {children}
    </>
  );
}
