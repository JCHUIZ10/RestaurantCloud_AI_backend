# Métricas Cloud vs. Métricas del Modelo (`10.5`)

La Sección 4.4 de la guía exige **separar explícitamente** las métricas del modelo de IA (ver [`resumen-protocolo-experimental.md`](resumen-protocolo-experimental.md)) de las métricas operativas en la nube.

## 1. Métricas locales ya medidas (entorno Docker QA / Desarrollo)

| Servicio / Flujo | Métrica | Valor observado | Fuente |
|---|---|---|---|
| `ms-analitica` (4 reportes `CU-ADMIN-13`) | Latencia de respuesta | `< 0,1 s` (incluye ranking de 366 días) | `plan_seguimiento.md` (6.3) |
| `ms-analitica` (`GET /interno/series/ventas-diarias`) | Latencia serie 20 platos × 730 días | `0,16 s` | `plan_seguimiento.md` (Etapa 4) |
| `ms-pronostico` (`POST /interno/pronosticos`) | Latencia con carga inicial / caché caliente | `389 ms` (1.ª) / `~290 ms` (siguientes) | `plan_seguimiento.md` (5B.3) |
| Flujo completo `POST /api/v1/admin/pronosticos` | Latencia punta a punta en ÁUREA | `~1,6 s` (140 filas `modelo` + reposición) | `plan_seguimiento.md` (5B.4) |
| `ms-notificaciones` (Outbox → SSE navegador) | Latencia punta a punta de aviso | `0,6 s`–`3 s` (según ciclo worker; `~160 ms` servicio→navegador) | `plan_seguimiento.md` (7.6–7.7) |
| Stack QA completo (`docker-compose.prod.yml`) | Consumo de memoria en reposo (15 contenedores) | `~1,01 GiB` (`~1 035 MiB`) | `plan_etapa_8_nube.md` (8.2) |

## 2. Plantilla de métricas Cloud (para completar tras Etapa 8.2 y en Semana 16)

| Servicio / Entorno | Latencia p50 (ms) | Latencia p95 (ms) | Tasa de errores 5xx (%) | Disponibilidad observada (%) | Arranque en frío (Cloud Run) |
|---|---|---|---|---|---|
| `ms-pronostico` (Cloud Run) | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` |
| Gateway + Núcleo (VM Compute Engine) | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | N/A |
| `ms-analitica` (VM Compute Engine) | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | N/A |
| `ms-notificaciones` (VM Compute Engine) | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | `[PENDIENTE GCP]` | N/A |
