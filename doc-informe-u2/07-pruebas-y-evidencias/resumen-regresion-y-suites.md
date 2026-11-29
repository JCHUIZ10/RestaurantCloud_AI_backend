# Resumen de Pruebas y Regresión (`07-pruebas-y-evidencias/`)

Insumo directo para las secciones **8.2 (Pruebas funcionales / regresión)** y **8.3 (Pruebas de integración)** del informe de Semana 11.

## 1. Suites automatizadas por componente

| Componente | Herramienta / Entorno | Cobertura / Alcance | Última corrida registrada |
|---|---|---|---|
| **Núcleo Laravel** | PHPUnit (`restaurantcloud_test` con rollback por prueba) | Flujos U-I (salón, cocina, caja, inventario, reservas, suscripciones), JWT RS256 (`JwtServiciosTest`), Outbox (`EventosOutboxPublicacionTest`), reposición IA | 639+ pruebas en verde al cierre base + 24 (5B.4) + 54 (Fase B) + 11 (6.1) + 9 (7.3) *(ver nota de 3 pruebas horarias de `AdminFlujoCajaTest`)* |
| **Frontend React** | Vitest + Testing Library | Cliente microservicios + renovación JWT, lógica de reportes (`CU-ADMIN-13`), predicción/reposición (`5B.5`), campana SSE (`7.6`) | **234 pruebas** en verde + `tsc -b` + `npm run build` + `check:ui` (0 hallazgos en archivos nuevos) |
| **`ms-analitica`** | `pytest` contra PostgreSQL real | Ingesta idempotente, bloqueo por comprobante, series continuas, generador sintético `aurea_v1`, JWT RS256, 4 reportes y aislamiento multiempresa | **180 pruebas** en verde |
| **Paquete `rc_pronostico`** | `pytest` | Calendario (`holidays`), variables sin fuga, baselines, reglas de respaldo y carga `skops` | **65 pruebas** en verde |
| **`ms-pronostico`** | `pytest` contra PostgreSQL real | Puertos/adaptadores, permisos `pronostico_app` (solo `SELECT`/`INSERT`), baseline, carga verificada de artefacto (`SHA-256`, puerta D-17), idempotencia | **201 pruebas** en verde |
| **`ms-notificaciones`** | `vitest` contra MongoDB real | Esquema `$jsonSchema`, 5 índices, `notificaciones_app`, firmas HMAC, reglas puras, deduplicación `11000`, JWT, visibilidad y canal SSE | **226 pruebas** en verde |

## 2. Pruebas de integración de punta a punta (`smoke-*.sh` y despliegue)

Ejecutadas contra el stack completo en `docker-compose.prod.yml` (Caddy + Kong + Núcleo + 3 microservicios + bases aisladas) en la etapa **8.6**:

| Script | Escenarios verificados | Comprobaciones en verde |
|---|---|---:|
| `scripts/smoke-analitica.sh --despliegue` | Cobro POS → outbox → serie; nota de crédito; caída y recuperación automática sin pérdida | **38** |
| `scripts/smoke-pronostico.sh --despliegue` | Modelo vigente aprobado, ÁUREA nivel 3 (140 filas `modelo`), decisiones individuales/lote atómico, Excel/PDF, sede nueva nivel 0, caída 503 controlada | **108** |
| `scripts/smoke-gateway.sh --despliegue` | Enrutamiento Kong, JWT RS256, cuadre de 4 reportes, 11 tokens inválidos rechazados, aislamiento multiempresa/plan, `/interno` 404, CORS, rate limit 429, caída 504 | **138** |
| `scripts/smoke-notificaciones.sh --despliegue` | Agotado/anulación → avisos por rol, flujo SSE por Kong (`~0,6 s`), reenvío idempotente, aislamiento y lectura por persona, rechazos Kong/servicio, caída 504 | **129** |
| `scripts/verificar-despliegue.sh` | **11 puertos internos cerrados** en el host (`5432`, `5433`, `5434`, `6379`, `8000`–`8003`, `8080`, `9000`, `27017`), `X-Forwarded-For` sobrescrito por Caddy + los 4 humos anteriores | **413 comprobaciones** en verde |

## 3. Evidencias visuales de UI (`capturas-ui/`)

Las capturas de las pantallas de Unidad II (`5B.5` Predicción/Reposición, `6.5` Reportes de ventas y `7.6` Campana de notificaciones) se almacenan en [`capturas-ui/`](capturas-ui/) tras su verificación en navegador a `1280`, `768` y `360` px.
