# Mapa de fuentes del repositorio

Guía directa para saber **en qué carpeta o archivo exacto del repositorio** se encuentra cada dato técnico que necesita el equipo de documentación.

## 1. Arquitectura y contratos de microservicios

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Visión general de arquitectura distribuida, criterios de separación y diagrama Mermaid | [../../doc-2u/01-arquitectura-microservicios.md](../../doc-2u/01-arquitectura-microservicios.md) |
| Organización de carpetas (`apps/`, `services/`, `infra/`) y contenedores | [../../doc-2u/02-organizacion-carpetas-proyecto.md](../../doc-2u/02-organizacion-carpetas-proyecto.md) |
| Convenciones comunes de API (`ApiResponse`, JWT RS256, firma HMAC, BD por servicio) | [../../doc-2u/servicios/README.md](../../doc-2u/servicios/README.md) |
| Ficha del núcleo Laravel (outbox, JWT, endpoints nuevos de pronóstico/reposición) | [../../doc-2u/servicios/nucleo-laravel.md](../../doc-2u/servicios/nucleo-laravel.md) |
| Ficha de `ms-analitica` (reportes CU-ADMIN-13 y series de ventas) | [../../doc-2u/servicios/ms-analitica.md](../../doc-2u/servicios/ms-analitica.md) |
| Ficha de `ms-pronostico` (servicio de IA, niveles, baseline, GCS) | [../../doc-2u/servicios/ms-pronostico.md](../../doc-2u/servicios/ms-pronostico.md) |
| Ficha de `ms-notificaciones` (bandeja MongoDB, 7 avisos, SSE) | [../../doc-2u/servicios/ms-notificaciones.md](../../doc-2u/servicios/ms-notificaciones.md) |
| Ficha del API Gateway Kong (rutas, JWT, rate-limiting, CORS, timeouts) | [../../doc-2u/servicios/api-gateway.md](../../doc-2u/servicios/api-gateway.md) |
| Catálogo de eventos asíncronos y esquemas JSON verificados | [../../doc-2u/servicios/eventos.md](../../doc-2u/servicios/eventos.md) y `doc-2u/servicios/contratos/` |

## 2. Casos de uso, requerimientos y reglas de negocio

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Catálogo actualizado de Casos de Uso (incluye CU-ADMIN-07, 13, 14, CU-PROP-08, CU-TRANS-01) | [../../context/cu.md](../../context/cu.md) |
| Diseño funcional de predicción en locales nuevos (niveles 0 a 3, reserva 35 %) | [../../doc-2u/03-prediccion-en-locales-nuevos.md](../../doc-2u/03-prediccion-en-locales-nuevos.md) |
| Contexto general del proyecto | [../../context/proyect_context.md](../../context/proyect_context.md) |
| Reglas de negocio de POS, suscripciones y reservas | `restaurantcloud/docs/` |
| Maquetas HTML aprobadas (reportes, notificaciones y módulos U-I) | `wireframe/` |

## 3. Base de datos, migraciones y código fuente

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Esquema consolidado de PostgreSQL del núcleo (**9 scripts SQL**, **48 tablas**) | `restaurantcloud/apps/api/database/sql/` |
| Migraciones activas de Laravel (2 archivos) y verificación de esquema | `restaurantcloud/apps/api/database/migrations/` y `restaurantcloud/scripts/schema-check.sh` |
| Políticas RLS declaradas en el núcleo (para describir estado actual en Cap. IX) | [../../restaurantcloud/apps/api/database/sql/04_rls_security.sql](../../restaurantcloud/apps/api/database/sql/04_rls_security.sql) |
| Rutas completas de la API Laravel | [../../restaurantcloud/apps/api/routes/api.php](../../restaurantcloud/apps/api/routes/api.php) |
| Versiones reales de PHP/Laravel y frontend React | [../../restaurantcloud/apps/api/composer.json](../../restaurantcloud/apps/api/composer.json) y [../../restaurantcloud/apps/web/package.json](../../restaurantcloud/apps/web/package.json) |
| Código y migraciones de cada microservicio | `restaurantcloud/services/analitica/`, `restaurantcloud/services/pronostico/`, `restaurantcloud/services/notificaciones/` |

## 4. Inteligencia Artificial y protocolo experimental (`model-ia/`)

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Decisiones experimentales D-01 a D-23 | [../../model-ia/DECISIONES.md](../../model-ia/DECISIONES.md) |
| Contrato de entrada/salida del modelo (`v0.3`) | [../../model-ia/CONTRATO.md](../../model-ia/CONTRATO.md) |
| Ficha del dataset real público (Stuttgart: DOI, licencia, SHA-256) | [../../model-ia/dataset/stuttgart/FICHA.md](../../model-ia/dataset/stuttgart/FICHA.md) |
| Generador sintético de ÁUREA (24 meses, perfil `aurea_v1`) | [../../restaurantcloud/services/analitica/README.md](../../restaurantcloud/services/analitica/README.md) |
| Cuadernos de entrenamiento y evaluación (00 a 07) | `model-ia/cuadernos/` |
| Tablas de resultados (`.csv` y `.md`) para Cap. X | `model-ia/resultados/tablas/` |
| Gráficos de resultados (`.png`) listos para insertar en el informe | `model-ia/resultados/figuras/` |

## 5. Contenedores, despliegue, QA y nube

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Dockerfiles (5 imágenes autocontenidas) | `restaurantcloud/infra/docker/`, `restaurantcloud/services/*/Dockerfile` |
| Compose de desarrollo y de despliegue QA/Producción | [../../restaurantcloud/docker-compose.yml](../../restaurantcloud/docker-compose.yml) y [../../restaurantcloud/docker-compose.prod.yml](../../restaurantcloud/docker-compose.prod.yml) |
| Configuración de Caddy (proxy inverso, TLS y protección `X-Forwarded-For`) | [../../restaurantcloud/infra/caddy/Caddyfile](../../restaurantcloud/infra/caddy/Caddyfile) |
| Configuración de Kong (plantilla DB-less) | [../../restaurantcloud/infra/kong/kong.yml.plantilla](../../restaurantcloud/infra/kong/kong.yml.plantilla) |
| Plantillas de variables de entorno (QA y Producción, sin secretos) | [../../restaurantcloud/.env.qa.example](../../restaurantcloud/.env.qa.example) y [../../restaurantcloud/.env.production.example](../../restaurantcloud/.env.production.example) |
| Guía para testers (comando único `qa.ps1` / `qa.sh`, cuentas demo, flujo por rol) | [../../restaurantcloud/docs/guia/guia-testers.md](../../restaurantcloud/docs/guia/guia-testers.md) |
| Manual de Artifact Registry (comandos `gcloud` y `docker-compose.registro.yml`) | [../../restaurantcloud/docs/guia/manual-artifact-registry.md](../../restaurantcloud/docs/guia/manual-artifact-registry.md) |
| Plan técnico de la Etapa 8 (detalle de 8.1 a 8.9 y pendientes GCP) | [../../context/plan_etapa_8_nube.md](../../context/plan_etapa_8_nube.md) |

## 6. Pruebas automatizadas y evidencias

| Qué necesitas | Archivo o carpeta exacta |
|---|---|
| Bitácora técnica y conteos verificados por etapa | [../../context/plan_seguimiento.md](../../context/plan_seguimiento.md) |
| Scripts de humo de punta a punta y verificación de despliegue | `restaurantcloud/scripts/smoke-*.sh` y [../../restaurantcloud/scripts/verificar-despliegue.sh](../../restaurantcloud/scripts/verificar-despliegue.sh) |
| Evidencias generadas por los humos (no versionadas; se regeneran al correr los scripts) | `doc-2u/evidencias/` |
| Guías de pruebas manuales (predicción, reportes, notificaciones) | `restaurantcloud/prueba-manual/` |
