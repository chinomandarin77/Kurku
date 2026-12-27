# Kurku — Contexto del proyecto (decisiones y pendientes)

> Resumen para que Claude Code tenga el contexto del proyecto antes de trabajar en el repositorio.
> Última actualización: 14 de diciembre de 2026.

## Qué es Kurku

- Plataforma de gestión de entrenamiento y atletas, pensada para clubes y entrenadores de deportes como vela y remo.
- Toda la interfaz, etiquetas y datos van en **español**.
- Stack: **Next.js + Supabase + Vercel**.
- Kurku es la evolución de un prototipo anterior llamado **Bitácora** (un solo archivo React JSX con calendario semanal/mensual, vista de entrenamientos, notificaciones, gráficos de sueño y fatiga con Recharts, mapa muscular en SVG, RPE y exportación CSV/JSON). Las ideas de Bitácora pueden servir de referencia.

## Equipo y forma de trabajo

- **Vicente Guzmán** creó Kurku y es dueño del repositorio original y de la infraestructura.
- **Renzo** colabora en el desarrollo. Ya aceptó las invitaciones de Vicente a **GitHub** y **Supabase**. **No tiene acceso a Vercel**.
- Se usa la infraestructura de Vicente (su proyecto de Supabase con su base de datos).
- Se trabaja de forma colaborativa en GitHub: ramas por funcionalidad y pull requests para unir cambios a `main`.
- **Renzo no es programador.** Explícale lo técnico (repos, ramas, commits, PRs, migraciones) en lenguaje sencillo y haz tú los pasos siempre que puedas.

## Situación actual del repositorio

- Vicente estará ocupado unas ~3 semanas (desde mediados de noviembre de 2026). Mientras tanto Renzo avanza solo con Claude Code.
- Renzo trabaja desde **su propia copia (fork)**: `github.com/chinomandarin77/Kurku`.
- Rama de trabajo: **`feat/navegacion-equipos`**, donde debe estar todo lo avanzado.
- Cuando Vicente vuelva, publicarán juntos lo avanzado (pull request del fork al repo de Vicente).
- Si no se pudiera subir el trabajo, queda en pausa hasta que vuelva Vicente.
- ⚠️ Ojo con la base de datos: es la de Vicente. No apliques migraciones ni cambios en Supabase de producción sin confirmarlo con Renzo.

## Modelo de negocio (decidido)

- El **coach es el cliente que paga** por Kurku.
- El coach crea las cuentas de sus atletas y les envía el enlace de acceso.
- Renzo y Vicente quieren un **panel de administración propio** para ver a todos sus coaches y pagos, y gestionarlo como negocio.

## Pendientes acordados con Vicente

Prioridad **#1**:
- **Reestructurar la navegación: Equipos → Deportistas → Atleta**, para ver toda la información de un atleta concreto. Menú estilo XPS Network, en columnas que se abren hacia la derecha. Tiene que ser muy fácil e intuitivo para cualquier coach. (Es lo que se está trabajando en `feat/navegacion-equipos`.)

Resto de la lista:
- Calendarios múltiples.
- Más opciones para ver el calendario del **equipo**.
- Poder editar el Panel.
- Creación de perfiles y cuentas de atletas.
- Cuenta de coach con acceso a varios equipos.
- Editar las rutinas directamente desde el calendario.
- Encuestas modificables por el coach.
- Sacar (quitar) las secciones de Lesiones y Entrenamientos.
- Revisar cómo funcionarían los mensajes.
- **Integrar APIs de relojes/wearables** (WHOOP, etc.). El preparador físico de Renzo lo considera clave.
- **Opción de IA dentro del software.** También señalada como clave.

## Referencias del sector

- XPS Network (Sideline Sports): referencia de navegación; ya conecta con Intervals.icu.
- Integraciones deseadas a futuro: Intervals.icu y TrainingPeaks.
