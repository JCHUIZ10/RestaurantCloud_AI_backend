#!/usr/bin/env bash
# Publica en Cloud Monitoring cuántas entregas del outbox hay pendientes y fallidas (etapa 5, alerta A3).
# Solo lee la base de datos (SELECT). Usa la cuenta de servicio de la VM (roles/monitoring.metricWriter);
# el token sale del servidor de metadatos, no hay claves en disco. Lo ejecuta metrica-outbox.timer cada minuto.
set -euo pipefail
cd /opt/restaurantcloud
COMPOSE=(docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml)

CONTEO="$("${COMPOSE[@]}" exec -T db sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -F" " -c \
   "select count(*) filter (where estado = '"'"'pendiente'"'"'), count(*) filter (where estado = '"'"'fallido'"'"') from outbox_entrega"')"
PENDIENTES="${CONTEO%% *}"
FALLIDAS="${CONTEO##* }"

MD=http://metadata.google.internal/computeMetadata/v1
H="Metadata-Flavor: Google"
PROYECTO="$(curl -sf -H "$H" $MD/project/project-id)"
INSTANCIA="$(curl -sf -H "$H" $MD/instance/id)"
ZONA="$(curl -sf -H "$H" $MD/instance/zone | awk -F/ '{print $NF}')"
TOKEN="$(curl -sf -H "$H" $MD/instance/service-accounts/default/token | python3 -c 'import sys,json;print(json.load(sys.stdin)["access_token"])')"

CUERPO="$(PENDIENTES=$PENDIENTES FALLIDAS=$FALLIDAS INSTANCIA=$INSTANCIA ZONA=$ZONA PROYECTO=$PROYECTO python3 - <<'PY'
import json, os, datetime
ahora = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
def serie(nombre, valor):
    return {"metric": {"type": f"custom.googleapis.com/restaurantcloud/{nombre}"},
            "resource": {"type": "gce_instance", "labels": {"project_id": os.environ["PROYECTO"],
                         "instance_id": os.environ["INSTANCIA"], "zone": os.environ["ZONA"]}},
            "points": [{"interval": {"endTime": ahora}, "value": {"int64Value": str(int(valor))}}]}
print(json.dumps({"timeSeries": [serie("outbox_pendientes", os.environ["PENDIENTES"]),
                                 serie("outbox_fallidas", os.environ["FALLIDAS"])]}))
PY
)"
curl -sf -X POST "https://monitoring.googleapis.com/v3/projects/${PROYECTO}/timeSeries" \
  -H "Authorization: Bearer ${TOKEN}" -H "Content-Type: application/json" -d "$CUERPO" >/dev/null
echo "outbox_pendientes=${PENDIENTES} outbox_fallidas=${FALLIDAS}"
