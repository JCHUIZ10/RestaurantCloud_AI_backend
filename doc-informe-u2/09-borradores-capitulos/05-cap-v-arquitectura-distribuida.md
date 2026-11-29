# Capítulo V: Arquitectura distribuida (Nuevo)

## 5.1 Diagrama de arquitectura distribuida (3.1-2)
- Insertar [`../03-diagramas/exportados/01-arquitectura-distribuida.png`](../03-diagramas/exportados/01-arquitectura-distribuida.png) (reemplaza las Figuras 7 y 9 de la Unidad I).
- Explicar los flujos síncronos (HTTP interno HMAC `Laravel → ms-pronostico → ms-analitica`; HTTP vía Kong `Navegador → Caddy → Kong → Servicios`) y asíncronos (`Outbox HMAC` de Laravel hacia `ms-analitica` y `ms-notificaciones`, y canal SSE hacia el navegador).

## 5.2 Diseño de microservicios (3.1-3)
Redactar una ficha resumida por cada componente usando [../../doc-2u/servicios/](../../doc-2u/servicios/) y los 5 ADRs en [`../02-adrs/`](../02-adrs/):
1. **API Gateway (`Kong 3.9.1` DB-less):** enrutamiento, validación JWT RS256, CORS, *rate-limiting* (120/min en microservicios), ocultamiento de `/interno` y `/health` (`404`).
2. **`ms-analitica` (puerto `8001`):** Python 3.12 + FastAPI + PostgreSQL (`analitica_app`); reportes `CU-ADMIN-13` (CQRS) y series diarias para la IA.
3. **`ms-pronostico` (puerto `8002`):** Python 3.12 + FastAPI + `scikit-learn`/`rc_pronostico` + PostgreSQL (`pronostico_app`, solo `SELECT`/`INSERT`); inferencia P50/P90 desde `gs://rc-modelos-demo-aurea`.
4. **`ms-notificaciones` (puerto `8003`):** Node 22 + TypeScript + Fastify + MongoDB (`notificaciones_app`); bandeja por rol/usuario y canal SSE en vivo.

## 5.3 Contrato de API (3.1-4)
- Explicar el estándar común `ApiResponse` (`exito`, `datos`, `errores`, `meta`), autenticación dual (token de sesión Redis vs. JWT RS256 renovable en `/auth/token-servicios`) y firmas HMAC-SHA256 en `/interno/*`.
- Resumir los endpoints clave y referenciar los anexos en [`../04-apis-y-contratos/`](../04-apis-y-contratos/) (4 archivos OpenAPI + colección Postman `RestaurantCloud_U2.postman_collection.json`).

## 5.4 Flujo completo: diagramas de secuencia (3.1-8)
- Insertar [`../03-diagramas/exportados/02-secuencia-pronostico-reposicion.png`](../03-diagramas/exportados/02-secuencia-pronostico-reposicion.png) como flujo central de IA, complementado con `03-secuencia-reportes-kong-jwt.png` y `04-secuencia-notificaciones-sse.png`.
