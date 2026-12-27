# Kurku — Contexto para Claude Code

Resumen de lo decidido y lo pendiente sobre la colaboración en Kurku (Renzo + Vicente Guzmán).
Fuente: conversación de octubre de 2026 sobre el acceso a Supabase.

## Stack y equipo
- Kurku: plataforma de gestión de atletas. Stack: Next.js + Supabase + Vercel.
- Lo creó Vicente Guzmán. Renzo se suma para desarrollar en paralelo, cada uno desde su laptop.
- Se usa la infraestructura de Vicente (no hay base de datos aparte para Renzo).

## Accesos (estado)
- [x] Supabase: Renzo aceptó la invitación a la organización "Vic Proyectos".
- [x] GitHub: Renzo aceptó la invitación como colaborador del repo.
- [ ] Vercel: Vicente no lo invitó. No es necesario por ahora; Vicente se encarga de publicar.
- Proyecto Supabase: "Kurku", ref `bbbwftihgeeiqmdcyxsr`, región us-east-2, Postgres 17.

## Configuración local
- Variables en `.env.local` en la raíz del repo (las pasó Vicente):
  - `NEXT_PUBLIC_SUPABASE_URL=https://bbbwftihgeeiqmdcyxsr.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=...` (ver `.env.local`; no copiarla en otros archivos)
- `.env.local` debe estar en `.gitignore`. Nunca subirlo a GitHub.
- Nunca pedir ni compartir la `service_role` key por chat.
- Arranque: `npm install` y `npm run dev` → http://localhost:3000

## Base de datos (al 20-oct-2026)
- 13 tablas en `public`, todas con RLS activado:
  teams, profiles, athletes, training_sessions, events, announcements,
  health_checkins, direct_messages, injuries, integrations, routines,
  exercise_logs, routine_checks.
- Solo datos de prueba (2 equipos, 3 perfiles, 14 eventos…). Varias tablas vacías.

## Reglas para trabajar los dos a la vez
- Ambos se conectan a la MISMA base de datos: un cambio de estructura afecta al otro al instante.
- Cambios de estructura (tablas, columnas, políticas RLS, funciones) → siempre como migración SQL en el repo (`supabase/migrations/`), versionada en Git.
- No cambiar la estructura desde el Table Editor del panel.
- Avisar a Vicente antes de tocar la base de datos.
- A futuro: valorar una base de datos de pruebas separada o branches de Supabase (requiere plan Pro).

## Pendiente
1. **Empezar a usar migraciones.** El proyecto no tiene ninguna migración registrada: todo se hizo desde el panel. Primer paso: generar una migración base del esquema actual y acordar el flujo con Vicente.
2. **Revisar 13 funciones SECURITY DEFINER** que pueden ejecutar usuarios sin sesión (`anon`) y con sesión (`authenticated`):
   complete_training_session, create_team_for_me, handle_new_user, is_admin, is_staff,
   join_team_for_me, my_athlete_ids, my_team_id, public_teams_directory, rls_auto_enable,
   set_team_gallery, set_team_modules, team_public_info.
   - Algunas pueden ser intencionadas (p. ej. `public_teams_directory`, `team_public_info`).
   - Prioridad: quitar `EXECUTE` a `anon` en `rls_auto_enable`, `handle_new_user`, `set_team_modules`, `set_team_gallery` y en las que modifican datos.
   - Las funciones auxiliares de RLS (`is_admin`, `is_staff`, `my_team_id`, `my_athlete_ids`) pueden necesitar seguir disponibles para `authenticated`; comprobarlo antes de revocar.
   - Hacerlo como migración y revisarlo con Vicente antes de aplicar.
   - Doc: https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
3. **Activar la protección contra contraseñas filtradas** en Supabase Auth (ajuste del panel; decidirlo con Vicente).
   - Doc: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

## Nota
No se ha modificado nada en el proyecto de Supabase: es de Vicente y los cambios se deciden entre los dos.
