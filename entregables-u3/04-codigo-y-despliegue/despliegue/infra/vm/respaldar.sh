#!/usr/bin/env bash
# Respaldo diario de las bases de datos de la VM hacia un bucket de Cloud Storage.
#
# - PostgreSQL (nucleo, analitica, pronostico): pg_dump en formato custom (-Fc).
# - MongoDB (notificaciones): mongodump comprimido en un solo archivo.
# - Redis no se respalda (es cache). MinIO tampoco mientras sea provisional (los archivos iran a S3).
#
# Uso (desde /opt/restaurantcloud, como root o con acceso a Docker):
#   BUCKET_RESPALDOS=gs://mi-bucket-respaldos ./respaldar.sh
#
# Los secretos se leen del .env y nunca se escriben en la salida. La cuenta de servicio de la VM
# solo necesita storage.objectCreator sobre el bucket. La retencion la aplica el bucket (30 dias).
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$RAIZ"

: "${BUCKET_RESPALDOS:?Falta BUCKET_RESPALDOS (por ejemplo gs://proyecto-respaldos)}"
ARCHIVOS_COMPOSE="${ARCHIVOS_COMPOSE:--f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml}"

set -a
# shellcheck disable=SC1091
. ./.env
set +a

dc() { docker compose $ARCHIVOS_COMPOSE "$@"; }

SELLO="$(date -u +%Y-%m-%dT%H%M%SZ)"
DESTINO="${BUCKET_RESPALDOS%/}/$(date -u +%Y-%m-%d)"
TMP="$(mktemp -d /var/tmp/rc-respaldo.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT

echo "[$(date -u +%FT%TZ)] Respaldo $SELLO hacia $DESTINO"

pg() { # servicio usuario base nombre
  echo "  PostgreSQL $4..."
  dc exec -T "$1" pg_dump -U "$2" -d "$3" -Fc --no-owner > "$TMP/$4_$SELLO.dump"
}

pg db "$POSTGRES_USER" "$POSTGRES_DB" nucleo
pg db-analitica "$ANALITICA_DB_USER" "$ANALITICA_DB_NAME" analitica
pg db-pronostico "$PRONOSTICO_DB_USER" "$PRONOSTICO_DB_NAME" pronostico

echo "  MongoDB notificaciones..."
# Las credenciales las toma el contenedor de su propio entorno; no pasan por esta shell.
dc exec -T mongo-notificaciones sh -c \
  'mongodump --quiet --archive --gzip -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin' \
  > "$TMP/notificaciones_$SELLO.archive.gz"

# Un respaldo vacio o truncado no sirve: se rechaza antes de subirlo.
for f in "$TMP"/*; do
  [[ -s "$f" ]] || { echo "ERROR: $(basename "$f") quedo vacio; no se sube nada." >&2; exit 1; }
done

(cd "$TMP" && sha256sum -- * > "SHA256SUMS_$SELLO.txt")

gcloud storage cp --quiet "$TMP"/* "$DESTINO/"

echo "[$(date -u +%FT%TZ)] Listo:"
(cd "$TMP" && ls -l --block-size=K -- * | awk '{print "  " $5 "  " $9}')
