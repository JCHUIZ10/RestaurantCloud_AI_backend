# Bitácora de evolución: Unidad I (`monolito`) → Unidad II (`betta`)

Insumo directo para la **Sección 1.1 (Resumen de evolución del producto)** del informe de Semana 11, extraído de `git log` y [../../context/plan_seguimiento.md](../../context/plan_seguimiento.md).

## Tabla resumen (3 columnas para el Capítulo I)

| Conservado (Unidad I) | Corregido (desde Unidad I) | Nuevo (hasta 29/11/2026) |
|---|---|---|
| Núcleo transaccional en Laravel 13 + PHP 8.3 (Octane/FrankenPHP): salón/mesas, pedidos, KDS cocina, caja/SUNAT, inventario/recetas, proveedores/compras, reservas, carta QR pública y suscripciones SaaS. | Esquema SQL consolidado como fuente reproducible (`9` scripts en `database/sql/`, **48 tablas** + `2` migraciones + `schema-check.sh`). | **Etapa 1:** Patrón Outbox (`outbox_entrega`, `PublicadorEventos`, `EventosNucleo`, firmas HMAC-SHA256, pausas ante caídas). |
| Frontend SPA en React 18 + TypeScript + Tailwind CSS (5 roles operativos + cliente público). | Aislamiento de pruebas en base `restaurantcloud_test` con rollback por prueba + suite Vitest en frontend. | **Etapa 2–4:** `ms-analitica` (Python/FastAPI/PostgreSQL, idempotencia, series continuas, generador sintético `aurea_v1` de 24 meses). |
| Base de datos PostgreSQL 16, Redis 7 (sesiones/colas) y MinIO (archivos/comprobantes PDF). | Secretos retirados del repositorio (`.env*.example`, `phpunit.xml` limpio). | **Etapa 5A–5B:** Modelo IA (`HistGradientBoosting` cuantil + `rc_pronostico`), `ms-pronostico` (puerto 8002, GCS `AlmacenGcs`), reposición con `P90 − P50`, niveles 0–3 y pantallas CU-ADMIN-07 / CU-PROP-08. |
| Flujo de caja del administrador (`CU-ADMIN-14`), políticas de reserva, auditoría de anulaciones y alta con Stripe Billing (suscripción SaaS). | Contradicciones del informe U-I (aclaración de Stripe solo SaaS, versión única de Laravel, eliminación de diagrama duplicado Figura 9). | **Etapa 6:** JWT RS256 propio (`JwtRs256`), API Gateway **Kong 3.9.1** (`8000`), 4 reportes de `CU-ADMIN-13` en `< 0,1 s` y pantalla React con Recharts. |
| | Retiro de tablas sin uso/obsoletas (`notificacion` en Etapa 7 y `snapshot_stock_diario` en Etapa 8.A). | **Etapa 7:** `ms-notificaciones` (Node 22/TypeScript/Fastify/MongoDB, 7 tipos de aviso, bandeja por usuario y canal SSE en tiempo real). |
| | | **Etapa 8 (parte local):** 5 Dockerfiles autocontenidos con etiquetas OCI, `docker-compose.prod.yml` (~1,01 GiB RAM), Caddy `2.8.4`, Mailpit QA, `qa.ps1`/`qa.sh`, `guia-testers.md` y `manual-artifact-registry.md`. |
