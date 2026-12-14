# Contexto para Claude Code: prototipo Bitácora

Nota: en la conversación de origen no se mencionó el nombre "Kurku". Todo lo de abajo es del prototipo "Bitácora" (plataforma para equipos deportivos de vela y remo). Si este trabajo va a pasar a Kurku, tómalo como referencia de funcionalidades y decisiones de producto.

## Qué es
- Plataforma de gestión de equipos deportivos: planificación de entrenamientos, salud diaria del atleta, mensajes, biblioteca de documentos y gestión del equipo.
- Todo el texto de la interfaz está en español.
- Prototipo actual: un solo archivo React (JSX) con lucide-react y Recharts. Persistencia con `window.storage` (solo funciona dentro de un artifact de Claude).

## Decidido e implementado en el prototipo (v2)
- Roles: entrenador principal, entrenador asistente y atleta.
  - El asistente puede crear y editar sesiones, subir documentos y mandar mensajes.
  - Solo el entrenador principal elimina sesiones o documentos y gestiona personas del equipo.
- Multi-organización (simulada en el cliente):
  - Cada usuario y cada documento de biblioteca tienen `orgId`.
  - Sesiones, salud y mensajes se filtran por los atletas de la organización activa.
  - Hay un selector de organización de demostración en la barra lateral.
- Calendario con vista mensual y semanal.
- Vista "Entrenamientos": lista de todas las sesiones con filtros (atleta, tipo, estado) y búsqueda por título. Cada sesión se abre en un detalle.
- Detalle de sesión: duración, RPE (1 a 10), comentario post-entreno del atleta y edición por parte del entrenador.
- Salud diaria:
  - Sueño, fatiga y notas.
  - Gráficos de tendencia (sueño y fatiga) con Recharts, para el atleta y para el entrenador por atleta.
  - Mapa muscular frontal y posterior con formas curvas más anatómicas y 4 niveles de molestia.
- Notificaciones (campana): sesiones pendientes de hoy y mensajes nuevos. Se calculan al vuelo, no guardan estado de "leído".
- Exportar JSON y CSV (sesiones y salud) de la organización activa, solo para el entrenador principal.
- Diseño responsive: en pantallas menores a 760 px la barra lateral pasa a barra inferior.

## Pendiente / no resuelto
- El archivo v2 (con todo lo de arriba) se escribió en el entorno de trabajo pero no quedó guardado, y nunca se compiló ni se probó. Hay que regenerarlo antes de usarlo. Lo único guardado como archivo es la v1 (`xpert-platform.jsx`, sin roles de asistente, multi-organización, vista Entrenamientos, gráficos ni exportar).
- Mapa muscular: es una aproximación con curvas, no se revisó visualmente. Una versión más realista pediría un SVG anatómico profesional.
- Aclarar al usuario (aún no se respondió en prosa):
  - Un artifact de Claude corre dentro de Claude y no es un link público. Para tener un link propio hay que construir una app real y desplegarla.
  - Cuentas con contraseña reales requieren backend y base de datos. El selector "Viendo como" es solo una demo.
  - Sync con Intervals.icu o TrainingPeaks requiere un servidor, por OAuth, claves de API y CORS. No es seguro hacerlo solo desde el navegador.
  - Multi-organización real requiere aislamiento de datos en el servidor. El filtrado actual en el cliente no es seguridad.
- Funcionalidades que el usuario pidió y que necesitan la app real:
  - Cuentas con contraseña.
  - Sync con Intervals.icu o TrainingPeaks.
  - Multi-organización con aislamiento real.
  - Link web público.
- Notificaciones reales (push o email) no existen; las actuales son solo dentro de la app.

## Siguiente paso sugerido
- Pasar de prototipo a proyecto real con Claude Code: app web con base de datos y autenticación, despliegue con link propio, y luego las integraciones con Intervals.icu y TrainingPeaks.
- Usar esta lista y el modelo de datos de abajo como referencia de pantallas y permisos, y la v1 (`xpert-platform.jsx`) como base de código.

## Modelo de datos del prototipo (referencia)
- `orgs`: id, name
- `users`: id, name, role (coach | assistant | athlete), orgId
- `sessions`: id, date, athleteId, type, title, notes, done, duration, rpe, athleteComment
- `health`: id, athleteId, date, sleep, fatiga, notas, muscles (mapa id de músculo a nivel 0 a 3)
- `messages`: id, athleteId, senderId, text, date
- `library`: id, folder, name, notes, url, orgId
- Tipos de sesión: Gimnasio, Bici, Vela, Recuperación, Otro
