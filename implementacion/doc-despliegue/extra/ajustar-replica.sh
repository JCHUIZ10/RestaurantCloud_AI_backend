#!/usr/bin/env bash
# Se ejecuta una sola vez, como root, en rc-vm-web recién creada desde el snapshot y todavía sin IP pública.
set -euo pipefail
cd /opt/restaurantcloud
ARCHIVOS="-f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml"

docker compose $ARCHIVOS stop scheduler queue web
docker compose $ARCHIVOS rm -f scheduler
systemctl disable --now rc-respaldo.timer rc-metrica-outbox.timer

cp -p .env .env.antes-replica
sed -i -E 's|https://(app\|api)\.aurea\.it\.com|https://web.aurea.it.com|g; /^SITIO_API=/d' .env
echo "IP_INTERNA=10.40.0.2" >> .env
