# Plan de Kurku

Fuente: análisis `founder/` (board, competidores, panel de 20 compradores simulados). Actualizado 2026-12-28.

## Lo que dijo el mercado (resumen)
- Compran entrenadores independientes (5 de 8); academias y clubes no (0 de 12) por: cobrar mensualidades, factura, "Excel y WhatsApp ya me sirven" y miedo a que los atletas no registren.
- Rival directo: Training Feel (carga + ACWR desde US$6/mes, 1 equipo gratis). Sin ventaja en carga pura.
- Hueco posible: carga de entrenamiento + administración básica (cobros, WhatsApp) en español y en soles.

## Hecho en esta ronda (rama `claude/dazzling-turing-k69bkv`)
- [x] **El atleta registra su propio entreno** (minutos + RPE en 2 toques) desde "Hoy". Antes solo el staff podía. Migración `0022_athlete_self_log.sql` (pendiente de aplicar en Supabase).
- [x] **Adherencia visible**: columna "Reg. 7d", % del equipo y lista de quién no registró.
- [x] **Fórmula explicada** en el panel ("¿Cómo se calcula?") y aviso de que con <4 semanas el ratio exagera.
- [x] **Instalable en el celular** (manifest + iconos), sin tienda de apps.
- [x] **Fecha en hora de Lima** (`src/lib/dates.ts`): después de las 7 pm el registro caía en el día siguiente.
- [x] Panel sin texto de vela fijo ("Flota · ILCA"); campos de vela (viradas/trasluchadas) opcionales y plegados.

## Pendiente por prioridad
**P0 (antes de vender)**
1. Aplicar `0022` en Supabase y probar el flujo atleta → entreno → semáforo con un grupo real.
2. Recordatorio diario al atleta (WhatsApp/correo) si no registró: ataca la objeción nº 1.
3. Cobro y planes: limites por atletas/equipos, prueba gratis y pasarela (ver integración Wasu).
4. Factura/boleta electrónica en soles (RUC) o aclarar el medio de pago.

**P1**
5. Importar GPX/FIT/TCX y/o intervals.icu (ya hay base en `cuenta/intervals-actions.ts`).
6. Métricas por deporte (campos configurables por equipo; `teams.sport` ya existe).
7. Exportar todos los datos (hay `api/export`; documentarlo) y política de datos visible.
8. Funcionar con mala señal (cola offline para el registro en cancha).

**P2**
9. Cobro de mensualidades y recordatorios a padres (o vía Wasu).
10. Multi-equipo por club y roles por UI. Aprobación de directiva (informe PDF).
11. Zona horaria por equipo (hoy fija en Lima).

## Integración con Wasu
Ver `founder/integracion-wasu.md`: bases separadas, enlazadas por API/SSO; Wasu cobra, Kurku mide.
