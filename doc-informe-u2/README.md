# Documentación del Segundo Avance — Unidad II (`doc-informe-u2/`)

Esta carpeta centraliza **todo el material de trabajo del equipo de documentación** para actualizar el informe de la **Semana 11 (Unidad II)** a partir del estado real del proyecto al **29/11/2026**.

> **Documento guía oficial:** [../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx](../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx)  
> **Guía de evaluación del curso:** [../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf](../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf) (Sección III y Anexo)  
> **Estado técnico del proyecto:** [../context/plan_seguimiento.md](../context/plan_seguimiento.md)

---

## Regla de oro (Sección IX de la guía)

Todo lo que se escriba en el informe debe corresponder al **estado real y verificable** del repositorio:
- Los **3 microservicios** (`ms-analitica`, `ms-pronostico`, `ms-notificaciones`), **Kong 3.9.1**, el **modelo de IA** y el **entorno Docker QA/Prod** ya están implementados y probados localmente.
- La **Etapa 8 (parte GCP: Artifact Registry, Cloud Run y GKE)** está pendiente de ejecución en la nube; sus secciones llevan base técnica hoy y capturas reales al ejecutarse.
- La **Etapa 9 (rol `rc_app` sin `BYPASSRLS` en el núcleo Laravel)** está **diferida para después de la Unidad II**: **no** afirmar que ya está activa en Laravel; documentar únicamente lo implementado hoy.

---

## Índice de carpetas de `doc-informe-u2/`

| Carpeta | Contenido | Sub-etapa |
|---|---|---|
| [`00-guia-equipo/`](00-guia-equipo/) | Checklist actualizado, mapa de vínculos al repositorio y reparto por sub-etapas | 10.0B |
| [`01-trazabilidad-y-cambios/`](01-trazabilidad-y-cambios/) | Matriz de trazabilidad (`Req → HU/CU → Endpoint → Prueba`), bitácora desde `git log` y lista de correcciones U-I | 10.1 |
| [`02-adrs/`](02-adrs/) | Registros de Decisiones de Arquitectura (1 página por decisión para defensa) | 10.1 |
| [`03-diagramas/`](03-diagramas/) | Fuentes editables (`.mmd`) y exportaciones `.png`/`.svg` (arquitectura, secuencia, procesos, nube) | 10.2 |
| [`04-apis-y-contratos/`](04-apis-y-contratos/) | OpenAPI 3.1 de los 4 servicios, resumen de eventos y colección Postman v2.1 | 10.1 |
| [`05-plan-migracion/`](05-plan-migracion/) | Plan de Migración a la Nube con los 9 elementos obligatorios del Anexo | 10.4 |
| [`06-protocolo-ia/`](06-protocolo-ia/) | Protocolo experimental consolidado (Cap. VI y Cap. X) con tablas/figuras de `model-ia/` | 10.4 |
| [`07-pruebas-y-evidencias/`](07-pruebas-y-evidencias/) | Resultados reales de suites/humos, Tabla 94 ampliada, capturas UI (`5B.5`, `6.5`, `7.6`) y evidencias GCP | 10.2–10.5 |
| [`08-plan-semana-16/`](08-plan-semana-16/) | Avance vs Tabla 96, inclusión de Etapa 9 y cronograma hacia Semana 16 | 10.4 |
| [`09-borradores-capitulos/`](09-borradores-capitulos/) | Guías/borradores en Markdown capítulo por capítulo para trasladar al `.docx` final | 10.3–10.4 |

---

## Mapa rápido: Capítulo del informe → Dónde encontrar la información

| Capítulo / Sección | Estado | Carpeta de trabajo aquí | Fuentes reales del repositorio |
|---|---|---|---|
| **Portada e Índices** | `CORREGIR` | `09-borradores-capitulos/00-portada-e-indices.md` | `README.md`, `doc-informe-u2/04-apis-y-contratos/` |
| **Cap. I: Generalidades y evolución** | `LISTO PARA REDACTAR` | `01-trazabilidad-y-cambios/`, `09-borradores-capitulos/01-...` | `context/plan_seguimiento.md`, `git log` |
| **Cap. II: Marco teórico** | `LISTO PARA REDACTAR` | `09-borradores-capitulos/02-...` | `doc-2u/01-arquitectura-microservicios.md`, `model-ia/DECISIONES.md` |
| **Cap. III: Requisitos y RBAC** | `LISTO PARA REDACTAR` | `01-trazabilidad-y-cambios/`, `09-borradores-capitulos/03-...` | `context/cu.md`, `doc-2u/servicios/README.md` |
| **Cap. IV: Modelado y datos** | `LISTO PARA REDACTAR` | `09-borradores-capitulos/04-...` | `restaurantcloud/apps/api/database/sql/`, `doc-2u/servicios/*.md` |
| **Cap. V: Arquitectura distribuida** | `LISTO PARA REDACTAR` | `02-adrs/`, `03-diagramas/`, `04-apis-y-contratos/`, `09-borradores-capitulos/05-...` | `doc-2u/01-arquitectura-microservicios.md`, `doc-2u/servicios/*.md`, `restaurantcloud/infra/kong/` |
| **Cap. VI: Integración de IA** | `LISTO PARA REDACTAR` | `06-protocolo-ia/`, `09-borradores-capitulos/06-...` | `model-ia/CONTRATO.md`, `doc-2u/servicios/ms-pronostico.md`, `doc-2u/03-prediccion-en-locales-nuevos.md` |
| **Cap. VII: Contenedores, nube y migración** | `7.1 / 7.5 LISTO` · `7.2–7.4 PENDIENTE GCP` | `05-plan-migracion/`, `07-pruebas-y-evidencias/evidencias-gcp/`, `09-borradores-capitulos/07-...` | `restaurantcloud/docker-compose.prod.yml`, `restaurantcloud/infra/caddy/Caddyfile`, `restaurantcloud/docs/guia/` |
| **Cap. VIII: Implementación y pruebas** | `LISTO PARA REDACTAR` | `07-pruebas-y-evidencias/`, `09-borradores-capitulos/08-...` | `restaurantcloud/scripts/smoke-*.sh`, `verificar-despliegue.sh`, `doc-2u/evidencias/` |
| **Cap. IX: Seguridad y configuración** | `9.1 / 9.3 LISTO` · `9.2 DIFERIDO POST-U2` | `09-borradores-capitulos/09-...` | `restaurantcloud/.env*.example`, `doc-2u/servicios/README.md`, `04_rls_security.sql` |
| **Cap. X: Investigación experimental** | `LISTO PARA REDACTAR` | `06-protocolo-ia/`, `09-borradores-capitulos/10-...` | `model-ia/DECISIONES.md`, `model-ia/resultados/tablas/`, `model-ia/resultados/figuras/` |
| **Cap. XI: Plan S16, conclusiones y anexos** | `LISTO PARA REDACTAR` | `08-plan-semana-16/`, `09-borradores-capitulos/11-...` | `context/plan_seguimiento.md`, `context/plan_etapa_8_nube.md` |
