# Plan P1 — Etapa 1: Artifact Registry

**Estado:** ejecutada y cerrada el 20/12/2026 (ver [cierre.md](cierre.md)) · **Fecha:** 20/12/2026 · **Rama:** `betta`
**Viene de:** [P0](../etapa-0-preparacion/plan.md) · **Alimenta:** P2 (GKE), P3 (VM y Cloud Run)
**Acuerdos que aplican:** A-04 (región), A-06 (proyecto y prueba gratuita)

## 1. Objetivo

Que **todas las imágenes propias** del producto estén publicadas, con versión y commit, en un registro privado de la misma región que la VM y Cloud Run. Las etapas 2 y 3 solo descargan imágenes: no compilan nada en la nube.

## 2. Decisiones

| N.º | Decisión | Motivo |
|---|---|---|
| R1 | Repositorio `rc-registro`, formato Docker, en `southamerica-west1`, con etiquetas `app=restaurantcloud` y `etapa=1` | Misma región que VM y Cloud Run: la descarga no cobra salida de red (A-04) |
| R2 | Etiqueta `v3.0.0-<commit7>` (por ejemplo `v3.0.0-ed8ff77`), nunca `latest` | Permite volver a una versión exacta y saber qué commit corre en producción (D12) |
| R3 | Cinco imágenes propias: `api` (sirve también a `queue`, `scheduler` y `migraciones`), `web`, `analitica`, `pronostico` y `notificaciones` | Son las que construye `docker-compose.prod.yml`; las demás son públicas (Postgres, Redis, Mongo, Kong, MinIO) |
| R4 | Kong, Postgres, Redis y Mongo **no** se copian al registro | Kong se monta con `infra/kong` en la VM (opción A del manual). Copiar imágenes públicas no aporta nada en una sola VM |
| R5 | Publicación con un script versionado, `infra/registro/publicar-imagenes.sh`, y el override `docker-compose.registro.yml` | La compilación queda repetible y citable como evidencia. Eran los dos archivos que el manual mencionaba y no existían |
| R6 | Compilar en el equipo (linux/amd64, igual que la VM y Cloud Run), no con Cloud Build | Cloud Build agrega otra API y otro costo. El equipo ya es `amd64`, así que no hay `exec format error` |

## 3. Lo que esta etapa no resuelve (se anota para no olvidarlo)

- **La imagen `web` fija `VITE_API_URL` vacío** en el `Dockerfile` (llamadas relativas `/api/v1`). Sirve para la VM, donde Caddy atiende la SPA y la API en el mismo sitio. Para la SPA en S3 y CloudFront (etapa 4) hace falta un build con la URL absoluta de `api.<dominio>`. Eso exige un `ARG VITE_API_URL` en `web.Dockerfile` y se hace en P4, cuando el dominio exista.
- **`VITE_STRIPE_PUBLIC_KEY`** queda vacío en esta publicación. Es una clave pública, pero no hay una de producción definida.
- **Política de limpieza** de versiones viejas (manual, sección 6): con ~5 imágenes y 9 días de prueba no se justifica todavía.

## 4. Verificación

- `gcloud artifacts docker images list southamerica-west1-docker.pkg.dev/<proyecto>/rc-registro` muestra las cinco imágenes con su etiqueta.
- Se guarda la salida y el tamaño total en [evidencias/](evidencias/) para 5.1 y 11.1 del informe.

## 5. Resultado (20/12/2026)

- Repositorio `rc-registro` creado en `southamerica-west1`, con **435 MiB** almacenados (comprimidos). Con la capa gratuita de 0,5 GB el costo es prácticamente cero.
- Las cinco imágenes publicadas con la etiqueta `v3.0.0-ed8ff77` y sus digests en [evidencias/imagenes-publicadas-2026-12-20.txt](evidencias/imagenes-publicadas-2026-12-20.txt).
- **Limitación:** las imágenes se compilaron con cambios sin confirmar en `restaurantcloud/` (los archivos nuevos `infra/registro/` y `docker-compose.registro.yml`, que no entran en las imágenes). El código de las imágenes corresponde al commit `ed8ff77`. Aun así, se recomienda confirmar esos archivos antes de publicar la versión definitiva de la etapa 3.
- **No se probó** descargar y arrancar las imágenes desde el registro. Eso ocurre en la etapa 3, en la VM.
