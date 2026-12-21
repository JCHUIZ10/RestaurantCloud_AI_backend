#!/usr/bin/env bash
# Compila la SPA apuntando a la API en GCP y la publica en S3 (servida por CloudFront). Etapa 4, plan P4 (D-4.7).
#
# Uso (desde restaurantcloud/):
#   infra/aws/publicar-spa.sh                 # compila y sube; sin invalidar si falta DISTRIBUCION_ID
#   DISTRIBUCION_ID=E123ABC infra/aws/publicar-spa.sh
#
# Variables (todas opcionales salvo que se indique):
#   BUCKET           bucket de la SPA              (por defecto aurea-spa-353728888838-us-east-2)
#   REGION           región del bucket             (por defecto us-east-2)
#   API_URL          URL absoluta de la API        (por defecto https://api.aurea.it.com/api/v1)
#   DISTRIBUCION_ID  id de CloudFront a invalidar  (sin él se sube pero no se invalida)
#   STRIPE_KEY       clave PUBLICA de Stripe (pk_...) para el formulario de pago de la SPA
#
# Requisitos: docker, aws CLI v2 con credenciales (aws sts get-caller-identity), ejecutar desde restaurantcloud/.
# No escribe ni imprime secretos. STRIPE_KEY es una clave pública y es opcional.
set -euo pipefail

BUCKET="${BUCKET:-aurea-spa-353728888838-us-east-2}"
REGION="${REGION:-us-east-2}"
API_URL="${API_URL:-https://api.aurea.it.com/api/v1}"
DISTRIBUCION_ID="${DISTRIBUCION_ID:-}"
STRIPE_KEY="${STRIPE_KEY:-}"

[ -f infra/docker/web.Dockerfile ] || { echo "Ejecutar desde restaurantcloud/ (no se encontró infra/docker/web.Dockerfile)" >&2; exit 1; }
command -v aws >/dev/null || { echo "Falta la AWS CLI en el PATH" >&2; exit 1; }
aws sts get-caller-identity >/dev/null || { echo "La AWS CLI no tiene credenciales válidas" >&2; exit 1; }
[ -n "$STRIPE_KEY" ] || echo "AVISO: STRIPE_KEY vacío; el formulario de pago de la SPA no funcionará." >&2

IMAGEN="rc-spa-build:$(date +%Y%m%d%H%M%S)"
SALIDA=".spa-dist"
CONTENEDOR=""
limpiar() {
  [ -z "$CONTENEDOR" ] || docker rm -f "$CONTENEDOR" >/dev/null 2>&1 || true
  rm -rf "$SALIDA"
  docker rmi "$IMAGEN" >/dev/null 2>&1 || true
}
trap limpiar EXIT

echo ">> Compilando la SPA con VITE_API_URL=$API_URL"
docker build -f infra/docker/web.Dockerfile --target build \
  --build-arg "VITE_API_URL=${API_URL}" --build-arg VITE_USE_REAL_API=true \
  --build-arg "VITE_STRIPE_PUBLIC_KEY=${STRIPE_KEY}" -t "$IMAGEN" .

rm -rf "$SALIDA"; mkdir -p "$SALIDA"
CONTENEDOR="$(docker create "$IMAGEN")"
# MSYS_NO_PATHCONV: en Git Bash evita que /web/dist se convierta en una ruta de Windows.
MSYS_NO_PATHCONV=1 docker cp "${CONTENEDOR}:/web/dist/." "$SALIDA"
[ -f "$SALIDA/index.html" ] || { echo "La compilación no produjo index.html" >&2; exit 1; }

# Comprobación: la URL de la API quedó dentro del paquete y no hay rutas relativas a /api/v1 sueltas por error.
if ! grep -rqF "$API_URL" "$SALIDA/assets" 2>/dev/null; then
  echo "AVISO: no se encontró $API_URL dentro de assets/. Revisar VITE_API_URL antes de publicar." >&2
fi

DESTINO="s3://${BUCKET}"
echo ">> Subiendo a $DESTINO (${REGION})"
# 1) assets/: nombres con hash, caché de un año. No se borran los antiguos: un index.html en caché puede seguir pidiéndolos.
aws s3 sync "$SALIDA/assets" "$DESTINO/assets" --region "$REGION" \
  --cache-control "public, max-age=31536000, immutable" --only-show-errors
# 2) el resto (iconos, manifiestos), sin index.html: caché corta.
aws s3 sync "$SALIDA" "$DESTINO" --region "$REGION" --exclude "assets/*" --exclude "index.html" \
  --cache-control "public, max-age=3600" --only-show-errors
# 3) index.html al final y sin caché: es lo que apunta a los assets nuevos.
aws s3 cp "$SALIDA/index.html" "$DESTINO/index.html" --region "$REGION" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8" --only-show-errors

if [ -n "$DISTRIBUCION_ID" ]; then
  echo ">> Invalidando / e /index.html en CloudFront ($DISTRIBUCION_ID)"
  aws cloudfront create-invalidation --distribution-id "$DISTRIBUCION_ID" --paths "/" "/index.html" \
    --query "Invalidation.[Id,Status]" --output text
else
  echo "Sin DISTRIBUCION_ID: no se invalidó CloudFront."
fi
echo ">> Listo."
