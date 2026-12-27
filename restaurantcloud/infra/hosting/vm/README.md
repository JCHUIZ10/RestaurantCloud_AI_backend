# Servicios de apoyo del hosting en la VM

El hosting compartido ejecuta la web, Laravel y ms-analítica con sus bases MariaDB. Lo que no puede ejecutar está aquí, en `rc-vm-web` (`https://web.aurea.it.com`), y pronóstico en Cloud Run (`rc-pronostico-hosting`).

| Servicio | Función |
|---|---|
| Caddy | HTTPS; la raíz redirige al hosting |
| Kong | Gateway de avisos: JWT, CORS solo para el hosting y límite de peticiones |
| Notificaciones y MongoDB | Avisos en vivo (SSE) |
| MinIO | Boletas (privadas) y fotos del catálogo (públicas), bucket `aurea-hosting` |
| Dozzle | Consulta de contenedores en `/contenedores/` |

`aurea-tareas.timer` llama cada minuto a `POST /api/v1/interno/tareas` porque el hosting no tiene cron.

## Instalación

Se instala en `/opt/aurea-hosting` con estos archivos, `kong/` (la plantilla de aquí más `arrancar.sh` y `generar-config.lua` de `infra/kong`) y `mongo/` (`infra/mongo/notificaciones`). Fuera del repositorio quedan `.env` y `tareas.curl` (dirección y cabecera `X-Tareas-Token`).

Variables de `.env`: `REGISTRO`, `SITIO`, `HOSTING_URL`, `HOSTING_ORIGEN`, `JWT_PUBLIC_KEY`, `NOTIFICACIONES_SECRETO`, `MONGO_ADMIN_CLAVE`, `MONGO_APP_CLAVE`, `MINIO_ADMIN_CLAVE`, `MINIO_APP_CLAVE` y `DOCENTE_HASH` (entre comillas simples).

## Volver a la réplica anterior

Los contenedores y volúmenes de `/opt/restaurantcloud` están detenidos, no borrados. `/opt/aurea-hosting/volver-a-replica.sh` los arranca de nuevo. El pronóstico de la réplica no volvería: su servicio `rc-pronostico-us` se eliminó.
