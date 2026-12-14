"use client";

import { useEffect, useRef, useState } from "react";
import type { MyTeam } from "@/lib/teams";
import { switchTeam } from "./equipos/actions";

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  coach: "Coach",
  fisico: "Prep. físico",
  nutricionista: "Nutricionista",
  athlete: "Atleta",
};

/** Cambiar de equipo activo. Solo aparece si la persona está en 2+ equipos. */
export default function TeamSwitcher({ teams, dark = false }: { teams: MyTeam[]; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (teams.length < 2) return null;

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Cambiar de equipo"
        title="Cambiar de equipo"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition focus-visible:outline-2 focus-visible:outline-brand-strong ${
          dark ? "text-nav-ink-2 hover:bg-nav-2 hover:text-nav-ink" : "text-ink-3 hover:bg-sunken hover:text-ink"
        }`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
          <path d="m7 15 5 5 5-5M7 9l5-5 5 5" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-surface py-1.5 text-ink shadow-lg">
          <p className="px-4 py-2 text-xs text-ink-3">Tus equipos</p>
          {teams.map((t) =>
            t.is_active ? (
              <div key={t.id} className="flex items-center gap-2 bg-brand-soft px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                <span className="text-xs text-ink-3">{ROLE_LABEL[t.role] ?? t.role}</span>
                <span aria-label="equipo actual" className="text-brand-text">✓</span>
              </div>
            ) : (
              <form key={t.id} action={switchTeam}>
                <input type="hidden" name="team_id" value={t.id} />
                <button type="submit" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-ink-2 hover:bg-sunken hover:text-ink">
                  <span className="min-w-0 flex-1 truncate">{t.name}</span>
                  <span className="text-xs text-ink-3">{ROLE_LABEL[t.role] ?? t.role}</span>
                </button>
              </form>
            ),
          )}
        </div>
      )}
    </div>
  );
}
