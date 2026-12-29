# Kurku: índice del contexto (léelo primero)

Resumen consolidado de todos los documentos de esta carpeta. Actualizado el 14 dic 2026.
Si dos documentos se contradicen, manda el más reciente: `01-estado-actual-dic-2026.md`.

| Archivo | Qué trae | Fecha |
|---|---|---|
| `01-estado-actual-dic-2026.md` | Estado completo: lo hecho, cómo publicar, decisiones abiertas y backlog | 14 dic 2026 |
| `02-decisiones-y-pendientes.md` | Equipo, modelo de negocio y lista acordada con Vicente | 14 dic 2026 |
| `03-chat-oct-2026-colaboracion-y-wearables.md` | Forma de trabajar entre los dos, Intervals.icu y marcas de relojes | 15–16 oct 2026 |
| `04-accesos-y-seguridad-supabase.md` | Accesos, reglas para la base compartida y pendientes de seguridad | 20 oct 2026 |
| `05-prototipo-bitacora.md` | Prototipo anterior "Bitácora", solo como referencia de ideas | antes de Kurku |

## Reglas para trabajar con Renzo

- Español neutro, sin voseo. Renzo no es programador: explicar en simple y hacer los pasos por él.
- **Pedir confirmación antes de algo irreversible:** aplicar migraciones en la base real, fusionar a `main` o borrar datos.
- La base de Supabase (`bbbwftihgeeiqmdcyxsr`) es **de Vicente y compartida**. Ningún cambio de estructura sin confirmar.
  Cambios de estructura siempre como migración en `supabase/migrations/`, con el número siguiente y nunca desde el Table Editor.
- Vercel es de Vicente; Renzo no tiene acceso. Publicar = que el código llegue al `main` del repo de Vicente.

## Dónde está el trabajo (14 dic 2026)

- Repo original: `vicenteguzmanarias116-dev/Kurku`. Fork de Renzo (público): `chinomandarin77/Kurku`.
- `main` de ambos: `453fa94`.
- Los 11 commits de Cowork ("navegación por equipos" y correcciones) más esta documentación están en la rama
  **`claude/kurku-github-repos-yb15cv`** del fork. Los documentos hablan de `feat/navegacion-equipos`; es el mismo trabajo con otro nombre de rama.
- `npm run build` pasa sin errores (comprobado el 14 dic 2026). Aún no se ha probado en el navegador.
- **Migraciones 0022–0025 APLICADAS el 14 dic 2026** en la base real (proyecto `bbbwftihgeeiqmdcyxsr`), en orden y sin errores.
  Se verificó: las 15 tablas nuevas existen, todas las tablas tienen RLS, y no se perdió ningún dato (15 eventos, 3 perfiles, 3 atletas).
  - Respaldo previo: esquema `respaldo_20261214` (events, injuries, profiles, athletes, teams). Se puede borrar cuando todo esté probado.
  - `platform_admins`: r.sanguinetivelasco@gmail.com y vicenteguzmanarias@gmail.com (dueña de "Los AVENGERS").
  - El historial de migraciones de Supabase ahora sí registra 0022–0025 (aplicadas con `apply_migration`).
  - **Falta publicar el código:** hasta que el PR llegue a `main` del repo de Vicente, la web publicada sigue con el código viejo (que sigue funcionando con la base nueva).
  - Pull Request: la app de Claude no tiene acceso al repo de Vicente, así que se abre a mano:
    https://github.com/vicenteguzmanarias116-dev/Kurku/compare/main...chinomandarin77:Kurku:claude/kurku-github-repos-yb15cv?expand=1
- Plan acordado: Vicente está ocupado ~3 semanas desde mediados de noviembre. Cuando vuelva, PR del fork a su repo,
  respaldo, migraciones 0022→0025 y fusión. Si no se puede subir, el trabajo queda en pausa hasta entonces.

## Pendientes técnicos acumulados (todos los documentos)

1. **Publicar lo hecho** (ver pasos en `01`, sección 5).
2. **Seguridad Supabase:** 27 funciones `SECURITY DEFINER` son ejecutables por `anon` (14 dic 2026, tras las migraciones). Las de uso interno validan `auth.uid()` y fallan sin sesión, pero conviene cerrarlas. Seguras de revocar: las de trigger (`handle_new_user`, `rls_auto_enable`, `sync_team_membership`, `drop_invite_on_unlink`, `create_team_subscription`). Deben seguir públicas: `team_public_info`, `public_teams_directory`, `athlete_invite_info`, `calendar_feed_events`. Las auxiliares de RLS (`is_staff`, `my_team_id`...) mejor no tocarlas sin probar.
   Hacer una migración que quite `EXECUTE` a `anon` donde no haga falta (ver `04`). Revisarlo con Vicente.
3. Activar la protección contra contraseñas filtradas en Supabase Auth (ajuste del panel, decidir con Vicente).
4. Números de migración duplicados (`0009_*` y `0010_*`): documentar su orden.
5. El README solo menciona `0001_init.sql`: actualizar las instrucciones de puesta en marcha.
6. El historial de migraciones de Supabase está vacío (todo se aplicó a mano).
7. Decisiones de producto abiertas (zona horaria, agudo:crónico en novatos, `/unirse` público, etc.): ver `01`, sección 6. No cambiarlas sin hablar con Renzo.

## Producto en una línea

Plataforma en español para el coach o club que planifica a un grupo (vela primero, luego remo y otros).
El coach paga, crea las fichas y manda un link a cada deportista. Carga sin sensores con RPE × min (Foster).
Competidor directo: XPS Network. No competir con TrainingPeaks o Nolio en resistencia.

## Próximo desarrollo (orden propuesto)

Publicar lo hecho → resumen semanal con IA (API de Claude, con consentimiento del atleta) →
WHOOP directo → más marcas (Terra u Open Wearables; Polar AccessLink es la más fácil).
Hoy los relojes entran vía Intervals.icu (`src/app/(app)/cuenta/intervals-actions.ts`, migración 0015).
Garmin tiene pausadas las solicitudes nuevas y Apple Watch requiere app móvil.

## Actualización 16 dic 2026

- Vicente instaló la app de Claude en su repo: se publica con push directo a `main` (Vercel despliega solo).
- **Migración 0026 aplicada:** consentimiento de IA del deportista, resúmenes semanales y correo en `athlete_invites`.
- Nuevo: resumen semanal con IA (ficha del deportista → Resumen). Requiere `ANTHROPIC_API_KEY` en Vercel y que el deportista lo autorice en Mi cuenta.
- Nuevo: al crear un deportista con correo (o desde su ficha → Acceso) se le envía un correo de invitación. Usa flujo implícito + `/auth/confirmar`: NO hace falta editar la plantilla de Supabase (el enlace debe estar permitido en Auth → URL Configuration: `/auth/callback`).
- Nuevo: calendario con vista Día; página `/admin/vistas` con los accesos a las 4 vistas.

## Actualización 27 dic 2026

- El código al día está en el `main` de `vicenteguzmanarias116-dev/Kurku`. El `main` del fork `chinomandarin77/Kurku` estaba atrasado: partir siempre del de Vicente.
- Después del 16 dic se publicó: botón "Continuar con Google", arreglos de seguridad, hora de Perú, páginas legales e invitación de staff por correo (`0029_team_invites.sql`, registrada en Supabase como `0027_team_invites`).
- Pendiente según la sesión del 26 dic: la clave `ANTHROPIC_API_KEY` en Vercel (la pone Vicente) y confirmar que Google esté activado en Supabase.
- El análisis de negocio (consejo, competidores, panel de compradores) está en `founder/`, en la rama `claude/dazzling-turing-k69bkv` del fork.

## Actualización 28 dic 2026

- **Plan físico por semana** (publicado en el `main` de Vicente el 28 dic): cada semana puede tener su propio plan; `routines` queda como "semana tipo".
  Ejercicios con series, repeticiones, por lado, kg, descanso, nota, video y archivos. Copiar día o semana (también a otros deportistas, con subida de peso en %), pegar listas y gráfico de carga planificada.
- **Migración 0030 APLICADA** en la base real el 28 dic 2026 (registrada como `0030_routine_weeks`).
- Ya resueltos en el código (la sección 6 de `01` los da por abiertos): hora de Perú, agudo:crónico en deportistas nuevos y código secreto para unirse.
- Pedido de Renzo para lo que sigue, en este orden propuesto:
  1. Calendario más simple y arrastrable.
  2. Accesos: el deportista solo entra con la invitación de su preparador (quitar el registro por `/unirse`); revisar que el correo llegue. `/admin` solo para Renzo y Vicente.
  3. Cruzar carga planificada con sueño, formularios y RPE, con lectura de la IA. Zonas de frecuencia cardíaca cuando haya datos de reloj.
  4. Recuperación y sueño desde varias fuentes (WHOOP no puede ser la única; siempre con registro manual).
  5. Página pública con más detalle de deportes, equipos y situaciones.

## Actualización 29 dic 2026

Hecha y publicada en el `main` de Vicente la lista del 28 dic (calendario, accesos, cruce de carga, recuperación y portada).
**Migración 0031 APLICADA** en la base real el 29 dic 2026 (`0031_invite_only_recovery`).

- **Calendario:** arrastrar eventos y días del plan físico, con "Deshacer"; barra más simple; vista propia de celular.
- **Accesos:** el deportista solo entra con su invitación personal (correo o link). `/unirse` ya no da acceso, ni en la web ni en la base. En la ficha se ve a qué correo y cuándo salió la invitación. Cualquiera puede registrarse en `/login`, pero sin invitación solo puede crear un equipo propio.
- **Recuperación:** tabla `recovery_daily`, una fila por día y fuente (`manual`, `intervals`, `whoop`). Lo que escribe el deportista en su check-in manda sobre el reloj en horas de sueño. Los relojes se sincronizan al abrir la app (máximo cada 3 horas) o con el botón de Mi cuenta: no hay tarea programada.
- **¿Cómo responde a la carga?** (`src/lib/response.ts`): reglas fijas que comparan 7 días con las 3 semanas anteriores del mismo deportista. Los límites son orientativos; revisarlos con el preparador físico. Se ve en el Panel, en Resumen y en Carga, y alimenta el resumen con IA.
- Antes, la sincronización con Intervals.icu no guardaba nada (la base solo dejaba escribir al staff): corregido en la 0031.
- La letra del texto salía con serifas por un error en `globals.css`: corregido.

Depende de Vicente:
1. Correos: poner un SMTP propio en Supabase → Authentication → SMTP. Sin eso, Supabase limita los envíos y puede no entregar a deportistas.
2. `ANTHROPIC_API_KEY` en Vercel, para el resumen con IA.
3. WHOOP directo (opcional): crear la app en developer.whoop.com con la URL de retorno `https://<dominio>/api/whoop/callback` y poner `WHOOP_CLIENT_ID` y `WHOOP_CLIENT_SECRET` en Vercel. Mientras no estén, el botón no aparece y WHOOP entra por Intervals.icu.

## Permisos del staff (29 dic 2026)

**Migración 0032 APLICADA** en la base real el 29 dic 2026 (`0032_staff_access`) y código publicado en el `main` de Vicente.

- En Miembros, el administrador añade co-coaches, coach de agua, preparador físico, nutricionista, fisioterapeuta, supervisor u otro perfil, y elige por área: no ve, solo ve o puede editar. Se cambia cuando quiera.
- Áreas: calendario y carga, plan físico, salud y lesiones, formularios, fichas y grupos, página del equipo.
- `team_members.access` en null = acceso completo: el staff que ya estaba sigue igual. Los permisos se cumplen en la base (políticas `sa_*`, restrictivas), no solo en pantalla.
- Una tabla nueva con datos del equipo necesita su política `sa_*` y su área en `src/lib/staff-access.ts`.
- Las lesiones son del área de salud aunque estén en el calendario. El resumen con IA pide ver calendario y salud.
- No incluido: limitar a alguien a ciertos deportistas o grupos. Nombre, peso, fecha de nacimiento y notas de la ficha los puede leer todo el equipo (viene de antes).

## Sesiones por día y formularios en el plan (29 dic 2026)

- Un día del plan físico puede tener hasta 6 sesiones. Sin migración: la primera es el propio día y las demás van en `more` (usar siempre `daySessions` / `toDay` de `src/lib/plan.ts`). Los ejercicios marcados de la sesión 2 se guardan como 100, 101…; los de la 3, como 200… (`checkIndex`).
- Los formularios se añaden abajo en el editor del plan (`PlanForms.tsx`): usa `form_assignments`, así que las respuestas salen en Formularios y en la ficha. El deportista los responde al final de su plan.
- Portada: Renzo prefiere el formato de recuadros con íconos y textos cortos. No volver a rehacerla entera sin preguntarle.
- **Estado y siguientes pasos: `docs/ESTADO.md`.** Lo lee su recordatorio mensual; mantenerlo al día.

## Qué ve el deportista (29 dic 2026)

- Pedido de Renzo: solo **plan físico, formularios, calendario y mensajes**, más Mi cuenta desde su foto. No añadirle secciones sin preguntarle.
- Las demás páginas usan `staffOnly` (`src/lib/auth.ts`) y lo devuelven a `/rutina`, que es su inicio. Una página nueva del staff también debe llevarlo.
- El check-in de sueño y dolor, "¿Cómo te fue?" y la sesión libre pasaron a su página de Formularios, porque alimentan la carga y las alertas.
- Es un cierre de pantallas: en la base, un deportista todavía puede leer nombre, peso, nacimiento y notas de sus compañeros (pendiente en `docs/ESTADO.md`).
- Staff: "También puede añadir a otros entrenadores y decidir sus accesos" lo invita como administrador con su título (Preparador físico, etc.).
- Al invitar staff se marca primero el equipo: eso cambia el equipo activo (`chooseTeam`), y la invitación se rechaza si el equipo activo cambió en otra pestaña. El nombre es opcional y viaja en los datos de la cuenta nueva; no hay columna de nombre en `team_invites`.
