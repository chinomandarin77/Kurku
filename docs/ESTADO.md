# Kurku: estado y siguientes pasos

Lo lee el recordatorio mensual de Renzo. Actualizar en el mismo commit cada vez que se termina algo.
Actualizado el 29 dic 2026.

## Resumen

Plataforma en español para que el coach o club planifique a su equipo y vea cómo llega cada deportista. Paga el coach; el deportista entra gratis con su invitación. Está publicada en https://kurku-two.vercel.app. Lo principal está construido. Falta activar servicios externos, probarla con un equipo real y conseguir los primeros clientes.

## Hecho (del más reciente al más antiguo)

1. Plan físico con varias sesiones por día (gym, bici, navegar, remo, natación…), formularios dentro del plan y portada con recuadros (29 dic 2026; publicado solo si este archivo está en el `main` de Vicente).
2. Co-coaches y staff con permisos por área (29 dic 2026).
3. Accesos solo con invitación, sueño y recuperación desde varias fuentes, y lectura de cómo responde cada deportista a la carga (29 dic 2026).
4. Calendario más simple, con eventos y días del plan que se arrastran (29 dic 2026).
5. Plan físico por semana: copiar semanas, video, archivos y carga planificada (28 dic 2026).
6. Resumen semanal con IA, invitaciones por correo, entrada con Google y páginas legales (dic 2026).
7. Equipos, grupos, formularios, back-office y carga por esfuerzo (dic 2026).

## Falta, en orden para retomar

1. [Vicente] Correo propio (SMTP) en Supabase: sin eso, las invitaciones pueden no llegar.
2. [Renzo] Probar con 2 o 3 deportistas reales durante una semana: invitar, planificar, registrar y responder formularios.
3. [Vicente] Clave `ANTHROPIC_API_KEY` en Vercel, para que funcione el resumen con IA.
4. [Renzo y su preparador físico] Revisar los límites que usan las alertas de carga y sueño; hoy son orientativos.
5. [Vicente, opcional] Credenciales de WHOOP para la conexión directa. Los demás relojes entran por Intervals.icu.
6. [Claude] Seguridad de la base: cerrar funciones internas que hoy se pueden llamar sin sesión y activar la protección contra contraseñas filtradas (con el visto bueno de Vicente).
7. [Claude] Limitar a un miembro del staff a ciertos deportistas o grupos, y ocultar peso, fecha de nacimiento y notas a los compañeros.
8. [Claude] Zonas de frecuencia cardíaca, cuando haya datos reales de reloj.
9. [Claude] Biblioteca de plantillas y planes de varios días.
10. [Renzo y Vicente] Precio por tramos y pasarela de pago (Stripe no admite empresas de Perú: España con Stripe, o Rebill, Mercado Pago o Culqi).
11. [Renzo] Primeros clientes: equipos y academias de vela de su red en Perú.
12. [Más adelante] Planificar escribiendo una frase, más marcas de reloj directas y equipamiento con horas de uso.
