# Etapa 7 – Procedimientos de operación y recuperación

**Fecha:** 22/12/2026 · **Alimenta:** 12.1, 12.2 y 12.3 del informe, y el manual técnico y de despliegue.

| # | Procedimiento | ¿Probado? |
|---|---|---|
| 1 | Publicar una versión de la API | Sí, en producción (22/12), con un corte de unos 75 s |
| 2 | Publicar la SPA | Sí, en producción (21/12) |
| 3 | Revertir la API | Sí, en una copia aislada (22/12), con un corte de unos 4 s; en producción, no |
| 4 | Revertir la SPA | **No**; solo documentado |
| 5 | Respaldar | Sí; se ejecuta a diario |
| 6 | Restaurar una base | Sí: PostgreSQL (20/12) y MongoDB (22/12) |
| 7 | Recuperar la VM completa | Sí, en una copia aislada (22/12); el paso de la IP pública, no |

En la VM, los comandos se ejecutan desde `/opt/restaurantcloud`. Para abreviar:

```bash
DC="sudo docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml"
```

## 1. Publicar una versión de la API

1. Confirmar los cambios en Git y pasar las pruebas. La etiqueta lleva la versión y el commit, y nunca se reutiliza.
2. En el equipo, desde `restaurantcloud/`: `PROYECTO=<proyecto> APP_VERSION=v3.0.x bash infra/registro/publicar-imagenes.sh api`
3. En la VM, guardar una copia del `.env` y poner la etiqueta nueva en `ETIQUETA_API`.
4. `$DC pull api && $DC up -d --no-build --no-deps api queue scheduler`
5. En cuanto `api` esté sana: `sudo docker exec restaurantcloud-kong-1 kong reload`. **Sin este paso la API responde 502**, porque Kong conserva la dirección del contenedor anterior.
6. Comprobar **desde fuera** `https://api.aurea.it.com/up` y un inicio de sesión.

Si la versión trae migraciones, hacer antes un respaldo (sección 5) y ejecutar `$DC up --no-build --no-deps migraciones`.

## 2. Publicar la SPA

Desde `restaurantcloud/`: `DISTRIBUCION_ID=<id> bash infra/aws/publicar-spa.sh`. Compila, sube a S3 e invalida CloudFront.

## 3. Revertir la API

> **No volver a `api:v3.0.0-ed8ff77`.** Permite entrar en una cuenta sin contraseña (hallazgo S1 de la etapa 6). Quitar `ETIQUETA_API` del `.env` lleva justo a esa versión.

La versión actual, `v3.0.3-68462b4`, es la primera segura: **hoy no hay una anterior a la que volver**. Un fallo se resuelve publicando una corrección (sección 1). A partir de la próxima versión:

1. Poner en `ETIQUETA_API` la última etiqueta segura.
2. Repetir los pasos 4 a 6 de la sección 1.
3. Si la versión retirada cambió la base, revisar antes si la anterior funciona con ese esquema. Si no, restaurar el respaldo (sección 6).

**La imagen `web` tampoco se revierte a `v3.0.1` o anterior:** ese contenedor da el HTTPS de `api.aurea.it.com`, y esas versiones no tienen ese sitio configurado.

## 4. Revertir la SPA

La VM conserva una copia de la SPA. En Namecheap: borrar el `CNAME` de `app` y crear `A app → 34.176.79.211`. El cambio tarda lo que dure la caché de DNS (TTL de 300 s).

## 5. Respaldar

Automático cada día: snapshot del disco a las 03:00 y volcado de las 4 bases a las 03:30 (Lima). Detalle en [respaldos.md](respaldos.md).

- A mano: `sudo systemctl start rc-respaldo.service`
- Comprobar: `sudo journalctl -u rc-respaldo.service` y la carpeta del día en el bucket.

## 6. Restaurar una base

1. Bajar los archivos del día: `gcloud storage cp "gs://<proyecto>-respaldos/AAAA-MM-DD/*" .`
2. Verificar: `sha256sum -c SHA256SUMS_*.txt`
3. Restaurar primero en un contenedor aparte y revisar los datos:
   - PostgreSQL: `pg_restore -U <usuario> -d <base> --no-owner --no-privileges <archivo>.dump`
   - MongoDB: `mongorestore --archive --gzip --nsInclude 'notificaciones_db.*' < <archivo>.archive.gz`
4. Solo entonces, detener los servicios que escriben (`api`, `queue`, `scheduler`) y restaurar sobre la base real. **Este último paso no se probó.** En PostgreSQL hay que conservar los permisos de los roles: no usar `--no-privileges`.

## 7. Recuperar la VM completa desde un snapshot

1. Crear el disco:
   `gcloud compute disks create <disco> --source-snapshot=<snapshot> --type=pd-balanced --zone=southamerica-west1-a`
2. Crear la VM con ese disco como arranque, en la subred `rc-subred-vm`, con la cuenta de servicio `rc-vm-prod` y las etiquetas de red `rc-web`, `rc-datos` y `rc-ssh`.
3. **IP interna.** `docker-compose.nube.yml` publica dos puertos en `10.10.0.2`. Si la VM nueva tiene otra, `analitica` y `db-pronostico` no arrancan (`cannot assign requested address`). Dos opciones:
   - si la VM anterior ya no existe, crear la nueva con `--private-network-ip=10.10.0.2`, que es también la dirección que usa Cloud Run (sin probar);
   - si no, cambiar la IP en ese archivo (probado) y además en la configuración de `rc-pronostico` (sin probar).
4. `$DC up -d --no-build`
5. Pasar la IP pública `rc-ip-api` a la VM nueva. Así no hay que tocar el DNS (sin probar).
6. Comprobar `/up`, un inicio de sesión, una consulta de ventas y un pronóstico.

## 8. Objetivos de recuperación

| Objetivo | Valor | Sustento |
|---|---|---|
| Pérdida máxima de datos (RPO) | 24 horas | Respaldo y snapshot diarios |
| Tiempo de recuperación (RTO) | Medido: 2 min 25 s de trabajo técnico | [Prueba del 22/12](evidencias/restauracion-snapshot.txt). No incluye detectar la falla, decidir ni mover la IP pública: el tiempo real será mayor |

**Riesgo abierto:** los respaldos y los snapshots están en el mismo proyecto y región que la VM. El 22/12 se descargó una copia al equipo del propietario (decisión D3), pero es manual y de un solo día.
