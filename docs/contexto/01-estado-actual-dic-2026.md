# Kurku: contexto completo para Claude Code

Actualizado el 14 dic 2026. Este archivo reúne todo lo que se sabe de Kurku hasta ahora, para que una sesión de Claude Code continúe el trabajo sin el historial previo. Léelo entero antes de empezar.

## 1. Cómo trabajar con Renzo

- Habla en **español neutro**, sin voseo ni modismos argentinos.
- Renzo **no es programador**. Explícale lo técnico (repos, ramas, migraciones) en lenguaje sencillo, y haz tú los pasos en lugar de pedirle que escriba comandos.
- Antes de cualquier cosa irreversible (aplicar migraciones en la base real, fusionar a `main`, borrar datos), pídele confirmación.
- Renzo es regatista y entrenador de vela (Optimist, ILCA/Laser). Es peruano y vive en Barcelona. Kurku se pensó primero para su red de vela en Perú.

## 2. Qué es Kurku

Plataforma web de gestión de equipos deportivos: el coach planifica, ve cómo llega cada deportista y habla con ellos en un solo lugar.

- **Equipo:** Renzo y **Vicente Guzmán**, que creó el repositorio y es dueño de la infraestructura (Supabase y Vercel).
- **Stack:** Next.js 16 (App Router), Supabase (Postgres + Auth + RLS), Tailwind 4, Vercel. Next 16 cambia cosas respecto a versiones anteriores: lee `node_modules/next/dist/docs/` antes de escribir código, como pide `AGENTS.md`. Sigue también `AGENTS.md` y `CLAUDE.md` del repo.
- **Modelo de negocio:** paga el coach o el club. Crea las fichas de sus deportistas y les manda un link personal. Renzo y Vicente tienen un back-office `/admin` para ver clientes y pagos.
- **Nicho:** equipos y academias donde el entrenamiento no se mide solo con reloj. Vela primero; después remo, crossfit, fútbol formativo y clubes multideporte.
  - No competir con TrainingPeaks o Nolio en triatlón, ciclismo y running.
  - Competidor directo: **XPS Network**. Kurku debe ser más simple, en español, más barato y pensado para el coach que planifica a un grupo.
  - La carga se mide sin sensores: RPE × minutos (método de Foster).
  - Lema: "Planifica a tu equipo, mira cómo llega cada deportista y habla con ellos en un solo lugar."

## 3. Repositorios e infraestructura

- **Repo original:** `vicenteguzmanarias116-dev/Kurku`.
- **Fork de Renzo:** `chinomandarin77/Kurku`. Es público.
- Al 14 dic 2026, el `main` de ambos repos sigue en `453fa94` ("fix(rutina): mover componentes y acciones fuera de la carpeta de la ruta"). **Ninguno tiene aún la rama del trabajo nuevo.**
- **Supabase:** proyecto "Kurku", id `bbbwftihgeeiqmdcyxsr`, con datos de prueba (2 equipos y pocos atletas).
  - Las migraciones **0022–0025 están sin aplicar**. Comprobado el 14 dic: no existen `team_members` ni `platform_admins`.
  - El historial de migraciones de Supabase está vacío porque las migraciones anteriores (hasta la 0021) se aplicaron a mano.
- **Vercel:** lo gestiona Vicente. Renzo no tiene invitación al proyecto de Vercel.

## 4. El trabajo hecho: rama `feat/navegacion-equipos`

Son 11 commits sobre `453fa94`. Están todos en el archivo **`kurku-navegacion-equipos.patch`**, que va junto a este documento y aplica limpio con `git am`.

> Hay también un archivo `kurku-feat-navegacion-equipos.bundle` más antiguo que solo trae los 5 primeros commits. **No lo uses.**

### Funcionalidad (commits 1–5)

1. **Navegación:** menú lateral oscuro estilo XPS y navegación en columnas Equipos → Deportistas → secciones del deportista (`src/app/(app)/equipos/…`). Era la prioridad #1 de Vicente.
2. **Coach en varios equipos** (migración **0022**: `team_members`, `switch_team`). Esta migración también cierra un hueco que dejaba a un usuario cambiarse solo su `team_id` o su `role`. Incluye el calendario del equipo con vista Mes/Semana y filtro, y la rutina semanal visible en el calendario del deportista.
3. **Formularios y acceso** (migración **0023**): formularios del coach (`/formularios`), grupos de deportistas y link de acceso personal por deportista (`/acceso/[token]`).
4. **Back-office** `/admin` (migración **0024**: `platform_admins`, `team_subscriptions` y auditoría).
5. **Sesiones y carga** (migración **0025**):
   - Sesiones realizadas ("¿Cómo te fue?": minutos, RPE y sensación).
   - Carga Foster: RPE × min, agudo:crónico, monotonía y strain.
   - Comentarios por sesión, con contador de no leídos.
   - Tipos de evento: nota, lesión, ciclo y competencia con prioridad. Las lesiones antiguas se convierten en eventos.
   - Plantillas, copiar y repetir eventos, y la vista planificado vs. realizado.
   - Panel del coach editable y feed iCal.

### Correcciones (commits 6–11, revisión del 14 nov 2026)

1. **(Alta) Privacidad en la RLS de `events` (0025):** un deportista podía leer las lesiones y los planes individuales de sus compañeros. Ahora solo lee los eventos de todo el equipo, los suyos y los de sus grupos.
2. **(Alta) Compilación:** error de TypeScript (TS2352) en `calendario/EventDialog.tsx` al aplicar una plantilla.
3. **(Media-alta) Link personal (0023):** seguía funcionando después de sacar a alguien del equipo. Ahora un trigger borra la invitación.
4. **(Media) No leídos con varios coaches:** se añadió la columna `event_comments.from_staff`, que fija un trigger, y se ajustaron los 4 contadores.
5. **(Media) Feed iCal:** plegado a 75 bytes y escape de `;`.
6. **(Baja) Edición de eventos:** al pasar un evento de rango a otro tipo, ahora se borra `ends_at`.
7. **(Baja) Lesiones migradas:** se guardan a medianoche UTC.

### Qué está verificado y qué no

- **Migraciones:** 0022–0025 probadas en un Postgres 16 local con usuarios simulados. Se aplican bien, incluso dos veces seguidas, y el aislamiento entre equipos y entre deportistas funciona. **No se han probado en Supabase real.**
- **Compilación:** **la app nunca se ha compilado** (`npm run build`) **ni ejecutado.** Solo hubo una comprobación de tipos aproximada. Es lo primero que hay que hacer.
- **Sin probar:** la API REST real (relaciones embebidas como `events(title)` en Mensajes), la lectura de `auth.users` desde las funciones de `/admin` y el comportamiento en el navegador.

## 5. Pasos para publicar, en este orden

1. Clonar el fork, crear la rama y aplicar el parche:
   ```bash
   git checkout 453fa94 -b feat/navegacion-equipos
   git am kurku-navegacion-equipos.patch
   ```
2. `npm install` y `npm run build`. Corregir lo que falle.
3. **Probar en local sin tocar la base real.** Hay dos opciones:
   - **Rama de Supabase** (de pago por horas): `create_branch` en el proyecto `bbbwftihgeeiqmdcyxsr`. Se aplican ahí las migraciones 0022–0025 y `.env.local` apunta a esa rama.
   - **Supabase local:** `supabase start`, que necesita Docker.
4. Subir la rama al fork (`git push -u origin feat/navegacion-equipos`) y abrir un Pull Request. Si Vicente da acceso, al repo original. Vercel generará una vista previa.
5. Con el visto bueno de Vicente:
   1. Respaldar la base real, como mínimo `events`, `injuries`, `profiles` y `athletes`.
   2. Aplicar **0022 → 0023 → 0024 → 0025**, en orden.
6. Fusionar a `main` para publicar. **No fusionar antes del paso 5**: el código nuevo usa tablas que solo crean las migraciones.
7. Añadir a Renzo y Vicente en `platform_admins`. La instrucción está al inicio de la 0024. La cuenta de Vicente es la del dueño del equipo "Los AVENGERS".
8. Probar con 3 cuentas (coach, deportista A y deportista B):
   - A no ve en su calendario la lesión ni el plan individual de B.
   - Crear un evento con una plantilla.
   - Comentar una sesión desde ambos lados y revisar los contadores de no leídos.
   - Registrar una sesión ("¿Cómo te fue?") y verla en el panel del coach.
   - Generar el enlace iCal y suscribirse desde Google Calendar.
   - Sacar a un miembro y comprobar que su link personal ya no funciona.
   - Entrar a `/admin` con una cuenta normal: debe dar "no encontrado".

## 6. Decisiones de producto pendientes

No las cambies sin hablarlo con Renzo.

1. **Zona horaria:** "hoy" se calcula en UTC, así que en Perú el día cambia a las 19:00. Afecta a formularios, al panel y a las sesiones libres. La solución es guardar una zona horaria por equipo.
2. **Agudo:crónico en deportistas nuevos:** salen con 4.00 y alerta de "sobrecarga" durante sus 3 primeras semanas. Lo sugerido es mostrar "Sin datos" hasta que tengan historial.
3. **Monotonía con días idénticos:** sale "—" y no alerta. Además, sin datos la tarjeta dice "Variedad entre días".
4. **Enlace público `/unirse/<id del equipo>`** (viene de `main`): deja entrar a cualquiera como deportista, y `public_teams_directory()` expone esos ids. Quien entra ve las fichas de todos (fecha de nacimiento, peso, notas). Hay que pasar a un código secreto o a aprobación del coach.
5. **Notas internas del plan:** el staff puede leer el campo "Notas internas" de su suscripción, que escribe Kurku en `/admin`.
6. **Lesiones en dos sitios:** la pantalla antigua `/lesiones` y la exportación usan la tabla vieja, y el panel nuevo usa los eventos.
7. **Calendario externo del coach:** su enlace iCal incluye las lesiones de todo el equipo.
8. **Mensajes directos con varios equipos:** solo se puede escribir a quien tiene ese equipo como activo en ese momento.
9. **Menores:**
   - El deportista puede marcarse "vista por el coach" consultando la base directamente.
   - `/login` redirige a lo que venga en `next` sin validarlo (viene de `main`).
   - Las validaciones aceptan palabras como "constructor".
10. **Pasarela de pago:** Stripe no admite empresas de Perú. Las opciones son una empresa en España con Stripe, o Rebill, Mercado Pago o Culqi en Perú. También faltan los límites por plan.
11. **Política de privacidad y términos:** son datos de salud, así que aplica el RGPD.

## 7. Lista acordada con Vicente (toda hecha en la rama)

- Calendarios múltiples.
- Más vistas del calendario de equipo.
- Editar Panel.
- Perfiles y cuentas de atletas.
- Coach con acceso a varios equipos.
- Estructura Equipos → Deportistas → Atleta.
- Editar rutinas desde el calendario.
- Encuestas modificables por el coach.
- Sacar Lesiones y Entrenamientos del menú. Las páginas viejas siguen en el código, sin enlace.
- Mensajes: comentarios por sesión.

## 8. Próximo desarrollo (backlog por prioridad)

### Prioridad 1: pedido del preparador físico de Renzo (14 nov 2026), que lo considera CLAVE

**A. Integración con relojes y wearables**

Kurku traería cada día los datos de **recuperación**: sueño, VFC/HRV, FC en reposo, recuperación/readiness y strain. No analizaría cada entrenamiento en detalle. Quien no tenga reloj sigue con RPE.

1. **WHOOP directo primero.** Tiene API pública con OAuth en developer.whoop.com (v2, scopes `read:recovery`, `read:cycles`, `read:sleep`, `read:workout`, `read:profile`). Solo funciona si el atleta tiene la membresía activa.
2. **Más marcas con un intermediario.** Opciones: Terra API (de pago: cuota más créditos, más de 500 fuentes) u Open Wearables (código abierto, autoalojado, pero hay que pedir credenciales a cada marca). Garmin tiene pausadas las nuevas solicitudes de acceso directo.
3. **Apple Watch:** no tiene API web; necesita una app móvil con SDK.

Tareas:
- Botón "Conectar reloj" en el perfil del atleta.
- Tabla de tokens y de datos diarios.
- Sincronización diaria (función programada en Supabase).
- Tarjeta "Recuperación" junto a la carga Foster.
- Alerta cuando un atleta está en rojo.

**B. IA dentro de Kurku**

Usar la API de Claude desde el servidor, con los datos del equipo como contexto. En este orden:

1. Resumen semanal por atleta para el coach. Es lo más barato porque usa datos que ya existen.
2. Planificar escribiendo una frase.
3. Preguntarle al panel ("¿quién está más cargado esta semana?").

Requiere el **consentimiento explícito del atleta** (datos de salud, RGPD).

**Orden propuesto:** publicar lo hecho → resumen semanal con IA → WHOOP → más marcas.

### Prioridad 2–3: ideas tomadas de Nolio

- Biblioteca de plantillas arrastrables y planes de varios días.
- Arrastrar eventos en el calendario.
- Asignar a un subgrupo e individualizar, copiar/pegar y replicar.
- Cuestionarios programables (Hooper) y evolución de las respuestas.
- Coach asistente con acceso solo a ciertos grupos.
- Tablero grupal con métricas personalizadas y alertas.
- Textos por deporte: hoy hay rótulos de vela como "Clase ILCA".

### Más adelante

- Equipamiento con desgaste: velas y mástiles con horas de uso.
- Precios por tramos: el atleta gratis y el coach o club paga según el número de atletas. Referencia de Nolio: 19,90 / 29,90 / 39,90 € al mes.
- Un MCP para planificar desde Claude o ChatGPT.

**No copiar por ahora:** el análisis de streams de reloj, el envío de sesiones al reloj y el marketplace de planes.
