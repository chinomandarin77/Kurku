"use client";

import Link from "next/link";
import { useSelectedLayoutSegments } from "next/navigation";
import { useMemo, useState } from "react";
import NavIcon from "../NavIcon";
import { rajdhani } from "../fonts";
import Avatar from "./Avatar";
import { ATHLETE_SECTIONS, isSection, type AthleteSection } from "./sections";
import { switchTeam } from "./actions";
import type { AthleteLite, GroupLite, TeamLite } from "./data";

// Navegación en columnas estilo XPS: cada columna vive en su propio layout,
// así al hacer click se abre la siguiente a la derecha sin perder las de antes.
//
// En móvil solo se ve la columna más profunda (con link de volver).

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  coach: "Coach",
  fisico: "Preparador físico",
  nutricionista: "Nutricionista",
  athlete: "Atleta",
};

const colBase = "flex shrink-0 flex-col border-r border-line bg-surface max-lg:min-h-[calc(100dvh-4rem)] max-lg:pb-20 lg:h-full";

function ColumnHeader({ icon, title, action }: { icon: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-4">
      <NavIcon name={icon} className="h-[18px] w-[18px] shrink-0 text-ink-3" />
      <h2 className={`${rajdhani.className} min-w-0 flex-1 truncate text-base font-bold text-ink`}>{title}</h2>
      {action}
    </div>
  );
}

function rowClass(active: boolean) {
  return `flex items-center gap-3 border-l-[3px] px-4 py-2.5 text-sm transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-strong ${
    active ? "border-brand-strong bg-brand-soft font-semibold text-ink" : "border-transparent text-ink-2 hover:bg-sunken hover:text-ink"
  }`;
}

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ml-auto h-4 w-4 shrink-0 text-ink-3" aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

// ─── 1. Equipos ────────────────────────────────────────────────────────────

export function TeamsColumn({ teams }: { teams: TeamLite[] }) {
  const segs = useSelectedLayoutSegments();
  const activeTeam = segs[0];
  // con un deportista abierto, la columna de equipos se achica a solo logos
  const compact = segs.length >= 2;

  return (
    <nav
      aria-label="Equipos"
      className={`${colBase} ${activeTeam ? "max-lg:hidden" : "w-full"} ${
        compact ? "lg:w-[76px]" : "lg:w-60"
      } transition-[width] duration-200`}
    >
      {compact ? (
        <div className="hidden h-14 shrink-0 items-center justify-center border-b border-line lg:flex" title="Equipos">
          <NavIcon name="equipos" className="h-5 w-5 text-ink-3" />
        </div>
      ) : (
        <ColumnHeader icon="equipos" title="Equipos" />
      )}
      <ul className="flex-1 overflow-y-auto py-2">
        {teams.map((t) => {
          const active = t.id === activeTeam;
          const body = (
            <>
              <Avatar url={t.logo_url} name={t.name} size={32} square />
              <span className={`min-w-0 flex-1 text-left ${compact ? "lg:hidden" : ""}`}>
                <span className="block truncate">{t.name}</span>
                {teams.length > 1 && (
                  <span className="block truncate text-xs font-normal text-ink-3">
                    {ROLE_LABEL[t.role] ?? t.role}
                  </span>
                )}
              </span>
              {!compact && <Chevron />}
            </>
          );
          const cls = `${rowClass(active)} w-full ${compact ? "lg:justify-center lg:px-0" : ""}`;
          return (
            <li key={t.id}>
              {t.is_active ? (
                <Link href={`/equipos/${t.id}`} title={compact ? t.name : undefined} aria-current={active ? "true" : undefined} className={cls}>
                  {body}
                </Link>
              ) : (
                // otro equipo: un click lo deja como equipo activo y lo abre
                <form action={switchTeam}>
                  <input type="hidden" name="team_id" value={t.id} />
                  <button type="submit" title={compact ? t.name : `Cambiar a ${t.name}`} className={cls}>
                    {body}
                  </button>
                </form>
              )}
            </li>
          );
        })}
        {!teams.length && <li className="px-4 py-6 text-sm text-ink-3">No tienes equipos todavía.</li>}
      </ul>
      <Link
        href="/equipo/nuevo"
        title="Crear otro equipo"
        className={`flex items-center gap-2 border-t border-line px-4 py-3 text-sm text-ink-3 transition hover:bg-sunken hover:text-brand-text ${
          compact ? "lg:justify-center lg:px-0" : ""
        }`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 shrink-0" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span className={compact ? "lg:sr-only" : ""}>Nuevo equipo</span>
      </Link>
    </nav>
  );
}

// ─── 2. Deportistas ────────────────────────────────────────────────────────

export function AthletesColumn({
  team,
  athletes,
  groups = [],
  showBack,
  canEdit,
}: {
  team: TeamLite;
  athletes: AthleteLite[];
  groups?: GroupLite[];
  showBack: boolean;
  /** puede crear deportistas y grupos */
  canEdit: boolean;
}) {
  const segs = useSelectedLayoutSegments();
  const groupsOpen = segs[0] === "grupos";
  const activeAthlete = groupsOpen ? undefined : segs[0];
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  // al cambiar de deportista se mantiene la sección abierta (p. ej. Calendario)
  const section = isSection(segs[1]) ? segs[1] : null;
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const needle = norm(q.trim());
    const inGroup = groupFilter ? new Set(groups.find((g) => g.id === groupFilter)?.athlete_ids ?? []) : null;
    const filtered = athletes.filter(
      (a) => (!needle || norm(a.full_name).includes(needle)) && (!inGroup || inGroup.has(a.id)),
    );
    // activos primero
    return [...filtered].sort((a, b) => Number(b.active) - Number(a.active));
  }, [athletes, q, groupFilter, groups]);

  const overviewActive = !activeAthlete && !groupsOpen;

  return (
    <nav
      aria-label="Deportistas"
      className={`${colBase} ${activeAthlete || groupsOpen ? "max-lg:hidden" : "w-full"} lg:w-64`}
    >
      {showBack && (
        <Link href="/equipos" className="flex items-center gap-1 border-b border-line px-4 py-2 text-sm text-ink-3 hover:text-brand-text lg:hidden">
          ← Equipos
        </Link>
      )}
      <ColumnHeader
        icon="atletas"
        title="Deportistas"
        action={
          canEdit && <Link
            href={`/atletas/nuevo?volver=/equipos/${team.id}`}
            title="Agregar deportista"
            aria-label="Agregar deportista"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-3 transition hover:bg-sunken hover:text-brand-text"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
        }
      />

      <div className="border-b border-line p-3">
        <label className="relative block">
          <span className="sr-only">Buscar deportista</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar…"
            className="w-full rounded-lg border border-line bg-sunken py-1.5 pl-8 pr-3 text-sm text-ink outline-none placeholder:text-ink-3 focus:border-brand focus:bg-surface focus:ring-1 focus:ring-brand"
          />
        </label>
        {groups.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Filtrar por grupo">
            {[{ id: null as string | null, name: "Todos" }, ...groups].map((g) => (
              <button
                key={g.id ?? "all"}
                type="button"
                aria-pressed={groupFilter === g.id}
                onClick={() => setGroupFilter(g.id)}
                className={`rounded-full px-2.5 py-0.5 text-xs transition ${
                  groupFilter === g.id ? "bg-brand-strong text-white" : "bg-sunken text-ink-2 hover:text-ink"
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className="flex-1 overflow-y-auto py-2">
        <li className="max-lg:hidden">
          <Link href={`/equipos/${team.id}`} aria-current={overviewActive ? "true" : undefined} className={rowClass(overviewActive)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-2">
              <NavIcon name="miembros" className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate">Todo el equipo</span>
            <span className="text-xs tabular-nums text-ink-3">{athletes.length}</span>
          </Link>
        </li>
        {canEdit && <li>
          <Link href={`/equipos/${team.id}/grupos`} aria-current={groupsOpen ? "true" : undefined} className={rowClass(groupsOpen)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-2">
              <NavIcon name="grupos" className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate">Grupos</span>
            <span className="text-xs tabular-nums text-ink-3">{groups.length || ""}</span>
          </Link>
        </li>}
        <li aria-hidden className="mx-4 my-1.5 border-t border-line" />
        {list.map((a) => {
          const active = a.id === activeAthlete;
          return (
            <li key={a.id}>
              <Link
                href={`/equipos/${team.id}/${a.id}${section ? `/${section}` : ""}`}
                aria-current={active ? "true" : undefined}
                className={`${rowClass(active)} ${a.active ? "" : "opacity-60"}`}
              >
                <Avatar url={a.photo_url} name={a.full_name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{a.full_name}</span>
                  {(a.boat_class || !a.active) && (
                    <span className="block truncate text-xs font-normal text-ink-3">
                      {[a.boat_class, a.active ? null : "inactivo"].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
                <Chevron />
              </Link>
            </li>
          );
        })}
        {!athletes.length && (
          <li className="px-4 py-6 text-sm text-ink-3">
            Este equipo no tiene deportistas.{" "}
            {canEdit && <Link href={`/atletas/nuevo?volver=/equipos/${team.id}`} className="text-brand-text underline-offset-2 hover:underline">
              Agregar el primero
            </Link>}
          </li>
        )}
        {athletes.length > 0 && !list.length && (
          <li className="px-4 py-6 text-sm text-ink-3">Nadie coincide con “{q}”.</li>
        )}
      </ul>
    </nav>
  );
}

// ─── 3. Secciones del deportista ───────────────────────────────────────────

export function AthleteSectionsColumn({
  teamId,
  athlete,
  allowed,
}: {
  teamId: string;
  athlete: AthleteLite;
  /** secciones que permite su perfil */
  allowed: AthleteSection[];
}) {
  const segs = useSelectedLayoutSegments();
  const current = isSection(segs[0]) ? segs[0] : null;
  const base = `/equipos/${teamId}/${athlete.id}`;

  return (
    <nav
      aria-label={`Secciones de ${athlete.full_name}`}
      className="flex shrink-0 flex-col border-b border-line bg-surface lg:h-full lg:w-56 lg:border-b-0 lg:border-r"
    >
      <Link href={`/equipos/${teamId}`} className="flex items-center gap-1 px-4 pt-3 text-sm text-ink-3 hover:text-brand-text lg:hidden">
        ← Deportistas
      </Link>

      <div className="flex items-center gap-3 px-4 py-3 lg:h-auto lg:flex-col lg:items-start lg:border-b lg:border-line lg:py-5">
        <Avatar url={athlete.photo_url} name={athlete.full_name} size={44} />
        <div className="min-w-0">
          <p className={`${rajdhani.className} truncate text-lg font-bold leading-tight text-ink lg:whitespace-normal`}>
            {athlete.full_name}
          </p>
          <p className="truncate text-xs text-ink-3">
            {[athlete.boat_class, athlete.active ? null : "inactivo"].filter(Boolean).join(" · ") || "Deportista"}
          </p>
        </div>
      </div>

      {/* móvil: pestañas horizontales · escritorio: lista vertical */}
      <ul className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-1 lg:flex-col lg:gap-0 lg:overflow-y-auto lg:px-0 lg:py-2">
        {ATHLETE_SECTIONS.filter((s) => allowed.includes(s.seg)).map((s) => {
          const active = s.seg === current;
          const href = s.seg ? `${base}/${s.seg}` : base;
          return (
            <li key={s.label} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 whitespace-nowrap text-sm transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-strong max-lg:rounded-full max-lg:px-3 max-lg:py-1.5 lg:border-l-[3px] lg:px-4 lg:py-2.5 ${
                  active
                    ? "font-semibold text-ink max-lg:bg-brand-strong max-lg:text-white lg:border-brand-strong lg:bg-brand-soft"
                    : "text-ink-2 hover:text-ink max-lg:bg-sunken lg:border-transparent lg:hover:bg-sunken"
                }`}
              >
                <NavIcon name={s.icon} className="h-[18px] w-[18px] shrink-0 max-lg:hidden" />
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
