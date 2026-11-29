# Capítulo VII: Contenedores, registro y despliegue (Nuevo)

## 7.1 Contenedorización (3.1-5 — `LISTO PARA REDACTAR`)
- Documentar los **5 Dockerfiles autocontenidos** con etiquetas OCI (`org.opencontainers.image.title`, `version`, `revision`):
  - `api.Dockerfile` (`target: prod`, FrankenPHP `v1.13.5`, PHP 8.3, `APP_KEY` obligatoria)
  - `web.Dockerfile` (React/Vite con *code-splitting* + Caddy `2.8.4-alpine`)
  - `services/analitica/Dockerfile`, `services/pronostico/Dockerfile` (incluye `rc_pronostico`), `services/notificaciones/Dockerfile` (`node:22.23.3-alpine`)
- Documentar `docker-compose.yml` (dev) y `docker-compose.prod.yml` (QA/Prod: 15 contenedores en QA, consumo medido **~1,01 GiB RAM**, solo Caddy publica `80`/`443`), más comandos `scripts/qa.ps1` / `qa.sh` y `guia-testers.md`.

## 7.2 Registro de imágenes — Artifact Registry (3.1-6 — `PENDIENTE GCP`)
- **Base técnica ya redactable** desde [../../restaurantcloud/docs/guia/manual-artifact-registry.md](../../restaurantcloud/docs/guia/manual-artifact-registry.md): estructura `REGION-docker.pkg.dev/PROYECTO/REPOSITORIO/IMAGEN:ETIQUETA`, etiquetado versión + commit y `docker-compose.registro.yml`.
- **`[PENDIENTE EJECUCIÓN GCP — ETAPA 8.2]`:** Insertar captura real de consola GCP / `gcloud artifacts docker images list` desde `../07-pruebas-y-evidencias/evidencias-gcp/`.

## 7.3 Despliegue PaaS / Serverless — Cloud Run (3.1-10 — `PENDIENTE GCP`)
- **Base técnica:** `ms-pronostico` en **Cloud Run** (sin estado respecto al modelo, escala a cero, lectura de `gs://` con `AlmacenGcs` y cuenta de servicio IAM).
- **`[PENDIENTE EJECUCIÓN GCP — ETAPA 8.2]`:** Insertar URL real del servicio en Cloud Run y captura de consola / respuesta `/health`.

## 7.4 Laboratorio de Kubernetes / GKE (3.1-11 — `PENDIENTE GCP`)
- **`[PENDIENTE EJECUCIÓN GCP — ETAPA 8.2]`:** Manifiestos (`Deployment`, `Service`, `Pods`) en `restaurantcloud/infra/k8s/` y capturas de `kubectl get pods,svc` ejecutados en GKE.

## 7.5 Plan de Migración a la Nube (Anexo de la guía — `LISTO PARA REDACTAR`)
- Trasladar íntegramente los **9 elementos** redactados en [`../05-plan-migracion/plan-migracion-nube.md`](../05-plan-migracion/plan-migracion-nube.md) e insertar [`../03-diagramas/exportados/06-arquitectura-objetivo-nube.png`](../03-diagramas/exportados/06-arquitectura-objetivo-nube.png).
- Agregar captura de ejecución real del compose de producción en local (`qa.ps1 iniciar` / `docker compose ps`).
