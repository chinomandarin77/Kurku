import { TeamsColumn } from "./Columns";
import { myTeams } from "./data";

// Columna 1 (Equipos). Las siguientes columnas las agregan los layouts hijos.
// Ocupa todo el alto de la pantalla y cada columna scrollea por su cuenta.
export default async function EquiposLayout({ children }: { children: React.ReactNode }) {
  const teams = await myTeams();
  return (
    <div className="-mx-6 -mb-24 -mt-6 flex flex-col sm:-mx-10 lg:-mb-10 lg:h-dvh lg:flex-row">
      <TeamsColumn teams={teams} />
      {children}
    </div>
  );
}
