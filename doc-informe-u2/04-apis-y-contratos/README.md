# APIs y contratos (`04-apis-y-contratos/`)

Esta carpeta concentra las especificaciones **OpenAPI** y la **Colección Postman** exigidas por la Sección 5.3 y los Anexos de la guía del curso.

## Archivos disponibles

| Archivo | Servicio | Cómo se generó |
|---|---|---|
| [`openapi-nucleo-laravel.yaml`](openapi-nucleo-laravel.yaml) | Núcleo Laravel 13 (`/api/v1/*`) | Especificación OpenAPI 3.1 con las 237 operaciones de la API v3.0.4: campos, códigos de error y roles tomados de los controladores |
| [`openapi-ms-analitica.json`](openapi-ms-analitica.json) | `ms-analitica` (FastAPI) | Exportado directamente de `app.openapi()` |
| [`openapi-ms-pronostico.json`](openapi-ms-pronostico.json) | `ms-pronostico` (FastAPI) | Exportado directamente de `app.openapi()` |
| [`openapi-ms-notificaciones.yaml`](openapi-ms-notificaciones.yaml) | `ms-notificaciones` (Fastify) | Especificación OpenAPI 3.1 desde `doc-2u/servicios/ms-notificaciones.md` |
| [`catalogo-eventos-resumen.md`](catalogo-eventos-resumen.md) | Bus de eventos (`outbox_entrega`) | Resumen de los 8 tipos de eventos y 11 contratos JSON verificados |
| [`RestaurantCloud_U2.postman_collection.json`](RestaurantCloud_U2.postman_collection.json) | Todos (vía Gateway Kong / Caddy) | Colección Postman v2.1 lista para importar y probar |

## Cómo probar rápidamente con Postman

1. Levantar el entorno QA (`./scripts/qa.ps1 iniciar` en `restaurantcloud/`) o desarrollo (`docker compose up -d`).
2. Importar `RestaurantCloud_U2.postman_collection.json` en Postman.
3. Ajustar la variable `base_url` (`http://localhost` en QA con Caddy o `http://localhost:8000` en desarrollo directo contra Kong).
4. Ejecutar **1. Auth → Login**, que guarda automáticamente `token_sesion` y `jwt_servicios` en las variables de colección para probar los reportes (`ms-analitica`), pronósticos (`nucleo` + `ms-pronostico`) y notificaciones (`ms-notificaciones`).
