import { AthletesColumn } from "../Columns";
import { getTeam, myTeams, teamAthletes } from "../data";

// Columna 2 (Deportistas del equipo elegido).
export default async function TeamLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const [team, athletes, teams] = await Promise.all([getTeam(teamId), teamAthletes(teamId), myTeams()]);
  return (
    <>
      <AthletesColumn team={team} athletes={athletes} showBack={teams.length > 1} />
      {children}
    </>
  );
}
