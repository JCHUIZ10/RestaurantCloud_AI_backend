# ADR-004: `ms-notificaciones` en Node.js/TypeScript/Fastify con MongoDB y SSE

- **Estado:** Aceptada
- **Contexto:** `CU-TRANS-01` requiere convertir eventos operativos (quiebres, platos listos, anulaciones, diferencias de caja) en avisos por rol o por usuario con lectura individual y entrega en tiempo real en los 5 perfiles.
- **Decisión:** Implementar `ms-notificaciones` en Node 22 + TypeScript + Fastify + MongoDB (colección `notificaciones` con validador `$jsonSchema` estricto, usuario `notificaciones_app` sin permisos de esquema e índice TTL de 30 días) y canal **Server-Sent Events (SSE)** sobre `fetch` con `Authorization: Bearer`.
- **Justificación tecnológica:** Node.js/Fastify maneja eficientemente cientos de conexiones SSE abiertas con bajo consumo de memoria, y MongoDB almacena de forma natural documentos con `datos` heterogéneos por tipo de evento, listas `leida_por` atómicas (`$addToSet`) e índice único para deduplicación sin tabla adicional.
- **Consecuencias:** Entrega en tiempo real (`~0,6 s` punta a punta desde el outbox); límite conocido documentado: el reparto en memoria asume una sola instancia en esta unidad (escalar horizontalmente requerirá pub/sub Redis o *change streams* en Semana 16).
