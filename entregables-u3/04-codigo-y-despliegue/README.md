# 04 - Código fuente, imágenes y despliegue en dos plataformas

**Código:** repositorio completo; aplicación en `restaurantcloud/` (núcleo Laravel en `apps/api`, SPA React en `apps/web`, microservicios en `services/`). Instalación y ejecución: `restaurantcloud/README.md` y `restaurantcloud/docs/guia/guia-testers.md`.

## Estado
- Etapa 8 primera parte cerrada: imágenes autocontenidas, `docker-compose.prod.yml` completo, `generar-env`, datos demo, `verificar-despliegue.sh` (413 comprobaciones).
- Etapa 9 (RLS con el rol `rc_app`) cerrada el 10/12/2026.
- **Pendiente (etapa 8.2 GCP):** Artifact Registry, VM, Cloud Run (`ms-pronostico`), laboratorio de GKE y segunda plataforma.

## Próximo paso acordado
Concluir el código para poder subir las imágenes a Artifact Registry. Manual: `restaurantcloud/docs/guia/manual-artifact-registry.md`. Antes de ejecutar hay que conversar y fijar: tipo de máquinas, región, costo, segunda plataforma y dominio.

## Entregable por esta carpeta
Enlace al repositorio, URL de la aplicación desplegada y accesos (sin credenciales). Se rellena cuando exista el despliegue.
