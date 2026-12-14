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
- Migraciones **0022–0025 sin aplicar** en la base real (comprobado el 14 dic: faltan `team_members`, `platform_admins`, `session_logs` y `forms`).
- Plan acordado: Vicente está ocupado ~3 semanas desde mediados de noviembre. Cuando vuelva, PR del fork a su repo,
  respaldo, migraciones 0022→0025 y fusión. Si no se puede subir, el trabajo queda en pausa hasta entonces.

## Pendientes técnicos acumulados (todos los documentos)

1. **Publicar lo hecho** (ver pasos en `01`, sección 5).
2. **Seguridad Supabase:** las 13 funciones `SECURITY DEFINER` siguen ejecutables por `anon` (comprobado el 14 dic 2026).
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
