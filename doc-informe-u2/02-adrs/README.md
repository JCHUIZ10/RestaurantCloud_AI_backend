# Registros de Decisiones de Arquitectura (ADR)

Estos 5 documentos resumen las decisiones clave de arquitectura de la Unidad II (Sección 5.2 de la guía) para que cualquier integrante del equipo pueda justificarlas en el informe y en la defensa en vivo.

| ID | Título | Estado |
|---|---|---|
| [ADR-001](ADR-001-nucleo-monolitico-y-microservicios.md) | Núcleo transaccional en Laravel + 3 microservicios por capacidades nuevas | Aceptada |
| [ADR-002](ADR-002-ms-analitica-cqrs-fastapi.md) | `ms-analitica` en Python/FastAPI con patrón CQRS y PostgreSQL propio | Aceptada |
| [ADR-003](ADR-003-ms-pronostico-ia-separada.md) | `ms-pronostico` en Python/FastAPI con paquete `rc_pronostico` y modelo `HistGradientBoosting` | Aceptada |
| [ADR-004](ADR-004-ms-notificaciones-node-mongodb-sse.md) | `ms-notificaciones` en Node/TypeScript/Fastify con MongoDB y canal SSE | Aceptada |
| [ADR-005](ADR-005-gateway-kong-jwt-rs256-y-caddy.md) | API Gateway Kong DB-less + JWT RS256 emitido por el núcleo + Caddy al frente | Aceptada |
