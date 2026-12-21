# Etapa 1 – Artifact Registry: cierre

**Fecha:** 20/12/2026 · **Estado:** terminada · **Plan:** [plan.md](plan.md) · **Alimenta:** 7.2 (registro de imágenes), 12.1 y 9.4 del informe.

## 1. Resultado

Las cinco imágenes propias del producto están publicadas, con versión y commit, en un repositorio privado de la misma región que la VM y Cloud Run.

| Dato | Valor |
|---|---|
| Repositorio | `rc-registro` (Docker, `southamerica-west1`), etiquetas `app=restaurantcloud` y `etapa=1` |
| Imágenes | `api`, `web`, `analitica`, `pronostico`, `notificaciones` |
| Etiqueta | `v3.0.0-ed8ff77` (versión + commit), nunca `latest` |
| Tamaño | 435 MiB comprimidos; con la capa gratuita el costo es prácticamente cero |
| Publicación | Script versionado `restaurantcloud/infra/registro/publicar-imagenes.sh` y override `docker-compose.registro.yml`, confirmados en el commit `b7ff30e` |
| Evidencia | [imagenes-publicadas-2026-12-20.txt](evidencias/imagenes-publicadas-2026-12-20.txt) (digest de cada imagen) |

## 2. Comprobación posterior

El plan dejaba sin probar que las imágenes se descargaran y arrancaran. Las etapas siguientes lo confirman:

| Dónde | Qué usó del registro |
|---|---|
| VM `rc-vm-prod` (etapa 3) | Descarga y ejecuta `api`, `web`, `analitica` y `notificaciones` con `ETIQUETA=v3.0.0-ed8ff77`; el sistema responde en `https://app.aurea.it.com` |
| Cloud Run (etapa 3) | `rc-pronostico` ejecuta `pronostico:v3.0.0-ed8ff77` |
| GKE `lab-aurea` (etapa 2) | Los Pods de `pronostico` descargaron la misma imagen con la cuenta `rc-gke-lab` (rol lector del registro) |

Una sola imagen sirvió para tres plataformas sin recompilar, que era el objetivo de la etapa.

## 3. Puntos del plan que quedaron resueltos o cambiaron

- **Cambios sin confirmar al compilar:** los archivos nuevos (`infra/registro/` y `docker-compose.registro.yml`) ya están confirmados en `b7ff30e`. El código de las imágenes corresponde al commit `ed8ff77`.
- **`VITE_STRIPE_PUBLIC_KEY` vacío:** no es un problema. El formulario de tarjeta no lee la clave del JavaScript: el backend la entrega con el SetupIntent a partir de `STRIPE_KEY` del `.env` de la VM. Se comprobó recompilando una imagen `web` con la clave; no cambiaba nada y se descartó.
- **`VITE_API_URL` vacío en la imagen `web`:** sigue vigente. Sirve para la VM, donde Caddy atiende la SPA y la API en el mismo sitio. Para la SPA en S3 y CloudFront hará falta un `ARG VITE_API_URL` en `web.Dockerfile` (etapa 4).
- **Política de limpieza:** no se aplicó. Con cinco imágenes no se justifica; quedan unos 20 MiB de capas sin etiqueta de una publicación de `web` descartada.

## 4. Capturas de consola

| Archivo | Qué muestra |
|---|---|
| `evidencias/capturas/captura-registro-01-imagenes.png` | Artifact Registry → `rc-registro`: formato Docker y las cinco imágenes (`analitica`, `api`, `notificaciones`, `pronostico`, `web`). Esta vista lista los nombres; la etiqueta `v3.0.0-ed8ff77` y los digests constan en `evidencias/imagenes-publicadas-2026-12-20.txt` |
