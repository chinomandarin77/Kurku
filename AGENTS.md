<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Mapa de Kurku: dónde buscar

Abrí primero solo la zona de la tarea y ampliá la búsqueda únicamente si no alcanza.
Las rutas de la primera tabla son carpetas dentro de `src/app/(app)/`; los números son archivos de `supabase/migrations/`.

| Tema | Carpeta | Tablas / buckets | Migraciones |
|---|---|---|---|
| Panel / Hoy | `dashboard/` | `v_athlete_load`, lee varias | 0001 |
| Atletas | `atletas/` | `athletes`, `athlete-photos` | 0001, 0005 |
| Calendario | `calendario/` | `events` | 0001, 0010_training_plans, 0019, 0021 |
| Rutina | `rutina/`, `rutina-lib/` | `routines`, `routine_checks`, `exercise_logs` | 0020 |
| Entrenamientos | `entrenamientos/` | `training_sessions` | 0001 |
| Salud | `salud/` | `health_checkins` | 0011_health_checkins, 0018 |
| Lesiones | `lesiones/` | `injuries` | 0013 |
| Mensajes | `mensajes/` | `direct_messages` | 0012 |
| Noticias (RSS externo, sin base) | `noticias/` | — | — |
| Página del equipo, anuncios, galería, módulos | `pagina-equipo/` | `teams`, `announcements`, `announcement-files`, `team-gallery` | 0009_team_gallery, 0010_announcement_files, 0011_team_modules |
| Miembros y roles | `equipo/` | `profiles` | 0007, 0016 |
| Mi cuenta, intervals.icu | `cuenta/` | `profiles`, `avatars`, `integrations` | 0007, 0008, 0015 |

## Transversal (rutas desde la raíz)

| Tema | Archivos | Migraciones |
|---|---|---|
| Login, sesión, permisos (`isStaff`), vista previa de rol | `src/lib/auth.ts`, `src/lib/supabase/`, `src/proxy.ts`, `src/app/login/`, `src/app/auth/`, `src/app/api/preview-role/` | 0001, 0002, 0016 |
| Crear equipo y unirse por invitación | `src/app/equipo/nuevo/`, `src/app/unirse/[teamId]/` | 0003, 0004, 0006 |
| Navegación y módulos activables | `src/app/(app)/`: `modules.ts`, `layout.tsx`, `SideNav.tsx`, `BottomNav.tsx` | 0011_team_modules |
| Componentes y estilos | `src/app/(app)/ui.tsx`, `src/app/(app)/PageHead.tsx`, `src/app/globals.css`, `src/components/ui/` | — |
| Portada pública | `src/app/`: `page.tsx`, `HeroBackground.tsx`, `KurkuGlobe.tsx`, `Reveal.tsx` | 0009_public_teams_directory |
| Exportar datos | `src/app/api/export/[type]/`, `src/app/(app)/ExportButton.tsx` | — |

Si agregás, movés o borrás un módulo o una tabla, actualizá este mapa en el mismo commit.
