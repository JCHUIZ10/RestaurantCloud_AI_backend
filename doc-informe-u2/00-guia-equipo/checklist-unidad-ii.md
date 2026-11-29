# Lista de verificación — Segundo Avance (Semana 11)

Actualizada al **29/11/2026** según [../../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx](../../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx) y [../../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf](../../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf).

| # | Ítem de la guía | Sección | Estado real | Qué falta para cerrarlo en el informe |
|---|---|---|---|---|
| 1 | Aplicación de la semana 6 conservada y mejorada | 1.1 · 8.2 | `PARCIAL` | Ejecutar/registrar regresión actual y ampliar Tabla 94 (`07-pruebas-y-evidencias/`) |
| 2 | Diagrama de arquitectura distribuida actualizado | 5.1 | `LISTO PARA REDACTAR` | Exportar fuente Mermaid a PNG/SVG único (`03-diagramas/`) |
| 3 | Mínimo tres microservicios funcionales | 5.2 | `LISTO PARA REDACTAR` | Redactar fichas y ADRs desde `doc-2u/servicios/` (`02-adrs/`, `09-borradores-capitulos/05-...`) |
| 4 | API REST documentada y probada | 5.3 · Anexo | `LISTO PARA REDACTAR` | Generar OpenAPI de los 4 servicios + colección Postman (`04-apis-y-contratos/`) |
| 5 | Dockerfiles e instrucciones de ejecución | 7.1 | `HECHO` | Trasladar al Cap. VII (`docker-compose.prod.yml`, `qa.ps1`, ~1,01 GiB RAM) |
| 6 | Imágenes en Artifact Registry | 7.2 | `PENDIENTE GCP` | Ejecutar `manual-artifact-registry.md` en GCP (Etapa 8.2) y capturar consola/`gcloud` |
| 7 | IA integrada a un flujo real del negocio | VI | `LISTO PARA REDACTAR` | Redactar Cap. VI + capturas de pantallas `5B.5` (`07-pruebas-y-evidencias/capturas-ui/`) |
| 8 | Pruebas de integración documentadas | 8.3 | `LISTO PARA REDACTAR` | Consolidar `smoke-*.sh` y `verificar-despliegue.sh` en `07-pruebas-y-evidencias/` |
| 9 | Despliegue PaaS/Serverless demostrado | 7.3 | `PENDIENTE GCP` | Desplegar `ms-pronostico` en Cloud Run (Etapa 8.2) y agregar URL + capturas |
| 10 | Prueba de Kubernetes/GKE documentada | 7.4 | `PENDIENTE GCP` | Crear manifiestos en `restaurantcloud/infra/k8s/`, desplegar en GKE y capturar `kubectl` |
| 11 | Seguridad básica de servicios y secretos | IX | `DIFERIDO POST-U2` (solo `rc_app`) | Documentar honestamente lo ya hecho (secretos, JWT, HMAC, Caddy, usuarios BD microservicios); `rc_app` en Laravel queda para S16 |
| 12 | Protocolo experimental y métricas definidos | X | `LISTO PARA REDACTAR` | Consolidar `model-ia/resultados/` + separar plantilla de métricas Cloud (`06-protocolo-ia/`) |
| 13 | Plan de cierre para semana 16 | XI | `LISTO PARA REDACTAR` | Redactar `08-plan-semana-16/plan-actualizado-s16.md` (incluyendo Etapa 9 y multicloud) |
| 14 | Plan de Migración a la nube (Anexo U-I) | 7.5 | `LISTO PARA REDACTAR` | Desarrollar los 9 elementos del Anexo en `05-plan-migracion/plan-migracion-nube.md` |
| 15 | Evidencia de ejecución en VM / compose prod | 7.5 | `HECHO` | Incluir capturas de `qa.ps1` / `docker-compose.prod.yml` y pasos de Compute Engine |
| 16 | Esquema de BD reproducible | 4.5 | `HECHO` | Actualizar Cap. IV con la realidad consolidada (9 SQL + 2 migraciones, 48 tablas) |
| 17 | Suite de pruebas aislada de desarrollo | 8.2 | `HECHO` | Reportar cifras y fechas reales de PHPUnit, `pytest` y `vitest` |
