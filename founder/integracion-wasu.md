# Kurku + Wasu: propuesta de integración

Wasu (`chinomandarin77/wasu-sports`, https://wasu-sports.vercel.app) es marketplace + SaaS para gimnasios, clubes y estudios: reservas, clases recurrentes, CRM de clientes, membresías (mensual/trimestral/anual), pagos (Yape, Plin, transferencia, PayPal, Mercado Pago, Stripe), correos y WhatsApp, locales, RR. HH. Su CLAUDE.md fija: **la base de datos de Wasu es independiente de la de Kurku** (se respeta aquí).

## Por qué encajan (con evidencia del panel)
Lo que los dueños de academia y club pidieron y Kurku no tiene (cobrar mensualidades, recordatorios a padres, pago por Yape, factura, WhatsApp) **ya lo hace Wasu**. Lo que Wasu no tiene (carga de entrenamiento, ACWR, semáforo de riesgo, salud/lesiones, rutinas) **es Kurku**. Wasu = administración del negocio; Kurku = rendimiento del atleta.

## Diseño propuesto (sin compartir base de datos)
1. **Un solo "negocio"**: en Wasu, un negocio activa "Kurku Rendimiento". Se guarda `kurku_team_id` en el negocio de Wasu y `wasu_business_id` en el equipo de Kurku.
2. **Entrada única (SSO)**: botón "Rendimiento" en el panel de Wasu que abre Kurku con un token firmado de corta vida (JWT, secreto compartido). Kurku crea/entra al equipo si no existe.
3. **Plantilla sincronizada Wasu → Kurku**: los clientes con membresía activa en Wasu se crean como atletas en Kurku (webhook firmado `POST /api/wasu/roster`, idempotente por `wasu_customer_id`). Altas y bajas de membresía actualizan `athletes.active`.
4. **Cobro único**: Kurku se vende como add-on/plan dentro de la suscripción de Wasu (el negocio ya paga a Wasu). Kurku solo consulta `plan` y `status` de la suscripción por API y aplica límites de atletas/equipos.
5. **Avisos reutilizados**: el recordatorio diario de "registra tu entreno" sale por el canal de mensajes de Wasu (WhatsApp/correo), no se construye dos veces.
6. **Fase 2**: señales de Kurku a Wasu (atleta con sobrecarga → sugerir descanso en reservas; asistencia → puntos).

## Qué se necesita decidir antes de construir
- Quién es el "dueño" de la identidad: Wasu usa Google, Kurku usa enlace mágico/correo. Propuesta: Wasu como proveedor, Kurku acepta el JWT.
- Dominio común o subdominios (`app.` / `rendimiento.`) para cookies y marca.
- Si el add-on se vende solo o solo como parte de Wasu.

## Riesgos
- Dos productos en dos chats: fijar contrato (JSON) del webhook y del JWT antes de escribir código; un cambio a la vez, una zona por chat.
- Dependencia de Wasu para cobrar: si Wasu no está en producción con pagos reales, la integración no vende todavía.
