#!/usr/bin/env bash
# Construye las 5 imágenes propias de RestaurantCloud AI y las sube a Artifact Registry.
# Ver docs/guia/manual-artifact-registry.md y el plan P1 (implementacion/doc-despliegue/etapa-1-registro).
#
# Requisitos: Docker con BuildKit, gcloud autenticado y `gcloud auth configure-docker <región>-docker.pkg.dev`.
# Uso (desde cualquier carpeta):
#   infra/registro/publicar-imagenes.sh [api web analitica pronostico notificaciones]
# Sin argumentos publica las cinco. Variables opcionales: PROYECTO, REGION, REPO, APP_VERSION.
# No escribe ni imprime secretos: VITE_STRIPE_PUBLIC_KEY es una clave pública y es opcional.

set -euo pipefail
cd "$(dirname "$0")/../.."          # raíz de restaurantcloud/

PROYECTO="${PROYECTO:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${REGION:-southamerica-west1}"
REPO="${REPO:-rc-registro}"
APP_VERSION="${APP_VERSION:-v3.0.0}"
GIT_COMMIT="$(git rev-parse --short HEAD)"
ETIQUETA="${APP_VERSION}-${GIT_COMMIT}"
REGISTRO="${REGION}-docker.pkg.dev/${PROYECTO}/${REPO}"
ARGS_VERSION=(--build-arg "APP_VERSION=${APP_VERSION}" --build-arg "GIT_COMMIT=${GIT_COMMIT}")

[ -n "$PROYECTO" ] || { echo "Falta PROYECTO (o 'gcloud config set project ...')" >&2; exit 2; }
if [ -n "$(git status --porcelain -- . ':!../implementacion' 2>/dev/null)" ]; then
  echo "AVISO: hay cambios sin confirmar en restaurantcloud/; la etiqueta ${ETIQUETA} no los refleja del todo." >&2
fi

construir() {
  case "$1" in
    api)
      docker build -f infra/docker/api.Dockerfile --target prod "${ARGS_VERSION[@]}" -t "${REGISTRO}/api:${ETIQUETA}" . ;;
    web)
      docker build -f infra/docker/web.Dockerfile --build-arg VITE_USE_REAL_API=true \
        --build-arg "VITE_STRIPE_PUBLIC_KEY=${STRIPE_KEY:-}" "${ARGS_VERSION[@]}" -t "${REGISTRO}/web:${ETIQUETA}" . ;;
    analitica)
      docker build -f services/analitica/Dockerfile "${ARGS_VERSION[@]}" -t "${REGISTRO}/analitica:${ETIQUETA}" services/analitica ;;
    pronostico)
      docker build -f services/pronostico/Dockerfile --build-context model_ia=../model-ia \
        "${ARGS_VERSION[@]}" -t "${REGISTRO}/pronostico:${ETIQUETA}" services/pronostico ;;
    notificaciones)
      docker build -f services/notificaciones/Dockerfile "${ARGS_VERSION[@]}" -t "${REGISTRO}/notificaciones:${ETIQUETA}" services/notificaciones ;;
    *) echo "Imagen desconocida: $1" >&2; exit 2 ;;
  esac
}

IMAGENES=("$@")
[ ${#IMAGENES[@]} -gt 0 ] || IMAGENES=(api web analitica pronostico notificaciones)

echo "Registro: ${REGISTRO} · Etiqueta: ${ETIQUETA}"
for img in "${IMAGENES[@]}"; do
  echo; echo "== ${img}: construir"; construir "$img"
  echo "== ${img}: subir";      docker push "${REGISTRO}/${img}:${ETIQUETA}"
done

echo; echo "== Imágenes publicadas"
gcloud artifacts docker images list "${REGISTRO}" --include-tags \
  --format="table(package.basename(),tags,createTime.date('%Y-%m-%d %H:%M'),metadata.imageSizeBytes.size(precision=1))"
