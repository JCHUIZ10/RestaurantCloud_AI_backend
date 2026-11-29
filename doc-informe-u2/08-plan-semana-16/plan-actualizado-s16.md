# Plan actualizado hacia la Semana 16 (Unidad III)

Insumo directo para el **Capítulo XI (Plan actualizado)** del informe de Semana 11 (`3.1-14` de la guía).

## 1. Avance frente al cronograma de la Unidad I (Tabla 96)

| Hito / Componente | Estado al 29/11/2026 | Observación |
|---|---|---|
| Núcleo Laravel + flujo de caja (`CU-ADMIN-14`) + políticas de reserva | **Cerrado** | Esquema consolidado en 9 scripts SQL (48 tablas) + 2 migraciones |
| Patrón Outbox (`outbox_entrega`) y contratos compartidos | **Cerrado** | 8 eventos, 11 contratos JSON verificados por pruebas |
| `ms-analitica` + reportes `CU-ADMIN-13` + generador sintético `aurea_v1` | **Cerrado** | 24 meses de ÁUREA, 4 reportes en `< 0,1 s`, pantalla React con Recharts |
| Modelo IA (`HistGradientBoosting` + `rc_pronostico`) y `ms-pronostico` | **Cerrado** | Niveles 0–3, reposición `P90 − P50`, `AlmacenGcs` (`gs://rc-modelos-demo-aurea`) |
| API Gateway Kong `3.9.1` + JWT RS256 + `ms-notificaciones` (SSE) | **Cerrado** | Bandeja MongoDB, canal SSE en los 5 roles, `smoke-gateway` y `smoke-notificaciones` en verde |
| Contenedorización autocontenida y entorno QA en 1 comando | **Cerrado** | 5 Dockerfiles OCI, `docker-compose.prod.yml` (~1,01 GiB RAM), Caddy `2.8.4`, `qa.ps1` |
| Despliegue en GCP (Artifact Registry, Cloud Run, GKE lab) | **En curso (Etapa 8.2)** | Manuales y `AlmacenGcs` listos; pendiente ejecución en GCP |
| Seguridad avanzada RLS (`rc_app` sin `BYPASSRLS` en Laravel) | **Diferido a Unidad III (Etapa 9)** | Microservicios ya usan usuarios sin DDL; `rc_app` del núcleo pasa a Semana 16 |

## 2. Tareas pendientes hasta la Semana 16

| # | Tarea (Unidad III) | Responsable sugerido | Dependencia | Semana objetivo |
|---|---|---|---|---|
| 1 | Ejecutar Etapa 8.2 en GCP: Artifact Registry, VM Compute Engine, Cloud Run (`ms-pronostico`) y laboratorio GKE | Equipo Infra / Cloud | Cuenta GCP activa | Semana 11–12 |
| 2 | **Etapa 9 (diferida de U-II):** Crear rol `rc_app` sin `BYPASSRLS` en PostgreSQL del núcleo, inventario de consultas sin contexto y prueba automática de aislamiento RLS | Backend Laravel | PostgreSQL núcleo | Semana 12–13 |
| 3 | Despliegue en **segunda plataforma Cloud** (Sección 4.1-8 de la guía, ej. frontend en Vercel o servicio secundario) y diagrama de interacción multicloud | Equipo Infra / Web | Despliegue GCP estable | Semana 13 |
| 4 | **Observabilidad:** Cloud Logging / Monitoring, dashboards, alertas y trazabilidad con `X-Request-Id` | Equipo Infra / Backend | Despliegue Cloud | Semana 14 |
| 5 | **Pruebas técnicas finales:** carga básica (k6/Locust), latencia p50/p95, disponibilidad observada y métricas Cloud para Cap. X | QA / Backend | Entorno desplegado | Semana 14 |
| 6 | **Exportación de reportes (`CU-ADMIN-13`)** y escalado SSE de `ms-notificaciones` (pub/sub Redis o *change stream*) si se despliegan múltiples réplicas | Backend / Node | Opcional según alcance | Semana 15 |
| 7 | **Operación, costos y recuperación:** respaldo/restauración, plan de reversión probado y registro real de costos Cloud | Todos | Métricas de uso | Semana 15 |
| 8 | **Artículo científico completo** (manuscrito con resultados de Stuttgart, ÁUREA y métricas Cloud) e **Informe final Semana 16** | Todos | Resultados finales | Semana 16 |

## 3. Riesgos actualizados y mitigación

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Arranque en frío de `ms-pronostico` en Cloud Run (imagen ~768 MB por `scikit-learn`/`scipy`) | Latencia alta en primera petición | Configurar `min-instances = 1` en demostraciones o *startup probe* y documentar tiempo de arranque frío en métricas Cloud |
| Usuario de BD Laravel con `BYPASSRLS` hasta ejecutar Etapa 9 | Aislamiento del núcleo depende solo de filtros de aplicación | Priorizar Etapa 9 como primer hito técnico tras la entrega de Semana 11 |
| Cuota/costos en GCP al mantener VM + Cloud Run + GKE activos | Agotamiento de créditos | Apagar laboratorio GKE tras capturar evidencias y usar VM ajustada (`e2-medium` / `~1,01 GiB` medidos en reposo) |
| Datos de pruebas de humo (`SMOKE`) en BD de desarrollo | Suciedad en demostración | Usar `qa-reiniciar.ps1 -Force` o recrear volumen antes de la demo |
