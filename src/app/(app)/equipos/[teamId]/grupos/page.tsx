import { rajdhani } from "../../../fonts";
import { Button, Card, Empty } from "../../../ui";
import { requireArea } from "@/lib/auth";
import { getTeam, staffContext, teamAthletes, teamGroups } from "../../data";
import { deleteGroup, saveGroup } from "../../actions";
import NewGroupForm from "./NewGroupForm";

// Grupos dentro del equipo (ej. "ILCA 6", "Juveniles"): sirven para planificar
// en el calendario y asignar formularios a varios deportistas de una vez.
export default async function GruposPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const { profile } = await staffContext();
  requireArea(profile, "deportistas", "edit");
  const [team, athletes, groups] = await Promise.all([getTeam(teamId), teamAthletes(teamId), teamGroups(teamId)]);
  const active = athletes.filter((a) => a.active);

  return (
    <section className="min-w-0 flex-1 overflow-y-auto bg-canvas px-5 pb-28 pt-5 sm:px-8 lg:py-6">
      <div className="max-w-4xl space-y-5">
        <div>
          <p className="text-sm text-ink-3">{team.name}</p>
          <h1 className={`${rajdhani.className} text-3xl font-bold tracking-tight`}>Grupos</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-2">
            Arma grupos dentro del equipo para planificarles en el calendario o asignarles formularios de una vez.
          </p>
        </div>

        <NewGroupForm />

        {!groups.length ? (
          <Card>
            <Empty title="Todavía no hay grupos." hint="Ej: ILCA 6, ILCA 7, Juveniles, Selección." />
          </Card>
        ) : (
          groups.map((g) => (
            <Card key={g.id}>
              <form action={saveGroup}>
                <input type="hidden" name="id" value={g.id} />
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <input
                    name="name"
                    defaultValue={g.name}
                    aria-label="Nombre del grupo"
                    className={`${rajdhani.className} min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-lg font-bold outline-none hover:border-line focus:border-brand`}
                  />
                  <span className="text-sm text-ink-3">{g.athlete_ids.length} deportista{g.athlete_ids.length === 1 ? "" : "s"}</span>
                </div>
                <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                  {active.map((a) => (
                    <label key={a.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-sunken">
                      <input type="checkbox" name="athlete_ids" value={a.id} defaultChecked={g.athlete_ids.includes(a.id)} />
                      {a.full_name}
                    </label>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3 border-t border-line pt-3">
                  <Button type="submit" size="sm" variant="primary">
                    Guardar
                  </Button>
                  <button formAction={deleteGroup} className="text-sm text-bad-text hover:underline">
                    Eliminar grupo
                  </button>
                </div>
              </form>
            </Card>
          ))
        )}
      </div>
    </section>
  );
}
