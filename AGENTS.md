<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Mapa de Kurku: dónde buscar

Abrí primero solo la zona de la tarea y ampliá la búsqueda únicamente si no alcanza.
Las rutas de la primera tabla son carpetas dentro de `src/app/(app)/`; los números son archivos de `supabase/migrations/`.

| Tema | Carpeta | Tablas / buckets | Migraciones |
|---|---|---|---|
| Panel / Hoy | `dashboard/` | `v_athlete_load`, `panel_prefs`, lee varias | 0001, 0025 |
| Equipos → Deportistas → secciones, grupos, resumen con IA | `equipos/` | `athlete_groups`, `weekly_summaries`, `athlete_ai_consent` | 0022, 0023, 0026 |
| Sesiones y carga (Foster); cruce con sueño, dolor y formularios | `sesiones/` (`response-data.ts`, `ResponseCard.tsx`), `src/lib/load.ts`, `src/lib/response.ts` | `session_logs`, `recovery_daily` | 0025, 0031 |
| Formularios | `formularios/`, `src/lib/forms.ts` | `forms`, `form_assignments`, `form_responses` | 0023 |
| Atletas | `atletas/` | `athletes`, `athlete-photos` | 0001, 0005 |
| Calendario, comentarios, plantillas, iCal | `calendario/`, `src/lib/events.ts`, `src/app/api/ical/` | `events`, `event_comments`, `event_templates`, `calendar_feeds` | 0001, 0010_training_plans, 0019, 0021, 0025 |
| Plan físico (rutina): semanas, sesiones por día, formularios del plan, copiar, carga planificada, video y archivos | `rutina/`, `rutina-lib/`, `src/lib/plan.ts` | `routines` (semana tipo), `routine_weeks`, `routine_checks`, `exercise_logs`, `exercise-files` | 0020, 0030 |
| Entrenamientos | `entrenamientos/` | `training_sessions` | 0001 |
| Salud | `salud/` | `health_checkins`, `recovery_daily` | 0011_health_checkins, 0018, 0031 |
| Lesiones | `lesiones/` | `injuries` | 0013 |
| Mensajes | `mensajes/` | `direct_messages` | 0012 |
| Noticias (RSS externo, sin base) | `noticias/` | — | — |
| Página del equipo, anuncios, galería, módulos | `pagina-equipo/` | `teams`, `announcements`, `announcement-files`, `team-gallery` | 0009_team_gallery, 0010_announcement_files, 0011_team_modules |
| Miembros, roles, invitar staff, permisos por área (`can`, `requireArea`, `denied`) | `equipo/`, `src/app/invitacion/`, `src/lib/invite-email.ts`, `src/lib/staff-access.ts`, `src/lib/auth.ts` | `profiles`, `team_members`, `team_invites` | 0007, 0016, 0022, 0029, 0032 |
| Mi cuenta, relojes (Intervals.icu, WHOOP), consentimiento IA | `cuenta/`, `AutoSync.tsx`, `src/lib/wearables.ts`, `src/app/api/whoop/` | `profiles`, `avatars`, `integrations`, `recovery_daily` | 0007, 0008, 0015, 0026, 0031 |

## Transversal (rutas desde la raíz)

| Tema | Archivos | Migraciones |
|---|---|---|
| Login, sesión, permisos (`isStaff`), vista previa de rol | `src/lib/auth.ts`, `src/lib/supabase/`, `src/proxy.ts`, `src/app/login/`, `src/app/auth/`, `src/app/api/preview-role/` | 0001, 0002, 0016 |
| Crear equipo y accesos del deportista (solo con invitación; `/unirse` quedó como aviso) | `src/app/equipo/nuevo/`, `src/app/acceso/`, `src/app/unirse/`, `src/app/(app)/equipos/AccessCard.tsx`, `src/lib/invite-email.ts` | 0003, 0004, 0006, 0023, 0027, 0028, 0031 |
| Back-office de Renzo y Vicente | `src/app/admin/`, `src/lib/admin.ts` | 0024 |
| Privacidad y términos | `src/app/privacidad/`, `src/app/terminos/` | — |
| Estado del proyecto y siguientes pasos (lo lee el recordatorio mensual) | `docs/ESTADO.md` | — |
| Pruebas de lógica | `tests/logic.test.mjs` | — |
| Navegación, qué ve el deportista (`staffOnly`) y módulos activables | `src/app/(app)/`: `modules.ts`, `layout.tsx`, `SideNav.tsx`, `BottomNav.tsx` | 0011_team_modules |
| Componentes y estilos | `src/app/(app)/ui.tsx`, `src/app/(app)/PageHead.tsx`, `src/app/globals.css`, `src/components/ui/` | — |
| Portada pública | `src/app/`: `page.tsx`, `HeroBackground.tsx`, `KurkuGlobe.tsx`, `Reveal.tsx` | 0009_public_teams_directory |
| Exportar datos | `src/app/api/export/[type]/`, `src/app/(app)/ExportButton.tsx` | — |

Si agregás, movés o borrás un módulo o una tabla, actualizá este mapa en el mismo commit.
