# Kurku: decisiones y pendientes (resumen del chat del 15–16 oct 2026)

Contexto para Claude Code. Renzo (usuario de GitHub `chinomandarin77`) desarrolla Kurku junto con Vicente Guzmán, que creó el proyecto. Renzo no es programador: explícale lo técnico en simple y, cuando puedas, haz tú los pasos.

## El proyecto

- Repo original: `github.com/vicenteguzmanarias116-dev/Kurku` (público).
- Stack: Next.js 16.3 (App Router, React 19), Supabase (Postgres + Auth + RLS + Storage), Tailwind 4 y deploy en Vercel.
- **Esta versión de Next.js tiene cambios incompatibles con versiones anteriores.** Antes de escribir código, lee `AGENTS.md` y las guías en `node_modules/next/dist/docs/`.
- Solo usa 2 variables de entorno, en `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- El login es por enlace mágico (magic link). El primer usuario que entra queda como `admin`. Hay que agregar `http://localhost:3000/**` en Supabase → Auth → Redirect URLs.
- Para correrlo en local: Node 20 o superior, `npm install`, `npm run dev` → http://localhost:3000.

## Decisiones tomadas

1. **Se usa la infraestructura de Vicente.** Kurku ya funciona con su Supabase y su Vercel, así que no se creó nada nuevo. La organización de Supabase ("Renzo S Kurku Org") y el equipo de Vercel ("Kurku") de Renzo existen, pero están vacíos y sin uso.
2. **Forma de trabajar entre los dos:** un solo repo con ambos como colaboradores. Cada uno trabaja en su rama y en su laptop, y los cambios se juntan a `main` con pull requests. Hagan `git pull` antes de empezar cada día.
3. **Base de datos compartida:** los dos usan la misma base de Supabase. Si alguien agrega una migración, debe avisar y usar el número siguiente sin repetirlo.
4. **Wearables por ahora vía Intervals.icu.** La integración actual pide al atleta su ID y su API key personal en la pantalla "Cuenta" (`src/app/(app)/cuenta/intervals-actions.ts`, tabla `integrations` con RLS solo para el dueño). Importa las actividades de los últimos 60 días. Intervals sincroniza Garmin, Polar, Suunto, Coros, Wahoo y otras marcas, así que sirve de "puente" para el MVP.

## Pendientes

### Configuración y colaboración
- [ ] Vicente agrega a `chinomandarin77` como colaborador del repo en GitHub, con permiso de escritura.
- [ ] Vicente invita a Renzo a su organización de Supabase.
- [ ] Vercel (opcional): como el repo es público, los commits de Renzo a `main` deberían desplegarse igual. Para que Renzo vea el panel de Vercel, Vicente necesitaría el plan Pro, porque el plan gratuito no admite miembros.
- [ ] Vicente le pasa a Renzo los valores de `.env.local` por privado.
- [ ] Preparar la laptop de Renzo (Windows): Git, Node LTS, clonar el repo, `npm install`, `.env.local`, `npm run dev`.

### Técnico
- [ ] **Hay números de migración duplicados**: `0009_public_teams_directory` / `0009_team_gallery` y `0010_announcement_files` / `0010_training_plans`. Ordenarlos o documentar su orden antes de agregar más.
- [ ] El README solo menciona `0001_init.sql`, pero ya hay 22 migraciones (de 0001 a 0020). Actualizar las instrucciones de puesta en marcha.

### Integraciones con relojes (roadmap)
- [ ] Corto plazo: mantener Intervals como puente. Opcional: pasar de "pegar la API key" a **OAuth de Intervals**, para que el atleta solo pulse "Conectar". Se registra la app en intervals.icu/oauth/apply y hay que esperar aprobación; no tiene costo. Ojo: Intervals usa tokens sin refresh token.
- [ ] Limitación conocida: las actividades que llegan a Intervals **desde Strava** no salen completas por la API. El reloj debe sincronizar directo con Intervals.
- [ ] Mediano plazo: integrar **Polar AccessLink** directo. Es la marca más fácil: registro autoservicio en admin.polaraccesslink.com.
- [ ] **Garmin**: su programa de desarrolladores tiene **pausadas las solicitudes nuevas** desde la primavera de 2026. Postular cuando reabra; es solo para empresas.
- [ ] **Suunto**: requiere postular como empresa a su programa de socios y firmar un acuerdo (unas 2 semanas). Los costos se consultan a partners@suunto.com.

## Por qué importan las conexiones directas (argumento del preparador físico)

El preparador físico de Renzo usa XPS Network (Sideline Sports), que también conecta con Intervals. Ve como problema no conectar directo con las marcas. Diferencias frente a pasar por Intervals:

- **Fricción:** el atleta tiene que crear una cuenta en Intervals y conectar todo ahí. Con una conexión directa sería un solo botón.
- **Datos que no pasan por Intervals:** las métricas propias de cada marca, como Body Battery, Training Readiness y estrés de Garmin, o Nightly Recharge de Polar. Intervals sí trae la actividad y algunos datos de bienestar (sueño, VFC, FC en reposo).
- **Dependencia de un tercero pequeño:** si Intervals cambia sus condiciones o se cae, se pierden todos los datos.
- **Imagen comercial:** "compatible con Garmin/Polar" pesa más al venderle a un club.

Conclusión: Intervals alcanza para el MVP. Para vender a clubes, conviene sumar conexiones directas.

---

## Estado posterior (definido en noviembre 2026, después de este chat)

- Renzo ya aceptó las invitaciones de Vicente a GitHub y Supabase. No tiene invitación a Vercel.
- Mientras Vicente está ocupado (unas 3 semanas), Renzo avanza solo desde su fork `github.com/chinomandarin77/Kurku`, en la rama `feat/navegacion-equipos`. Cuando Vicente vuelva, publicarán juntos lo avanzado.
- Modelo de negocio: el cliente que paga es el coach. El coach crea las cuentas de sus atletas y les manda el link. Renzo y Vicente quieren un panel propio para ver a todos los coaches y sus pagos.
- Pendientes acordados con Vicente:
  1. **Prioridad #1:** reestructurar la navegación en Equipos → Deportistas → Atleta (para ver toda la info de un atleta), con un menú en columnas que se abren a la derecha, estilo XPS. Tiene que ser muy fácil de usar para cualquier coach.
  2. Calendarios múltiples y más formas de ver el calendario del equipo.
  3. Poder editar el Panel.
  4. Crear perfiles y cuentas de atletas.
  5. Una cuenta de coach que pueda acceder a distintos equipos.
  6. Editar las rutinas desde el calendario.
  7. Encuestas que el coach pueda modificar.
  8. Sacar los módulos de Lesiones y Entrenamientos.
  9. Revisar cómo funcionarían los mensajes.
  10. Integrar APIs de relojes y wearables (WHOOP, etc.). El preparador físico lo considera clave.
  11. Una opción de IA dentro del software.
