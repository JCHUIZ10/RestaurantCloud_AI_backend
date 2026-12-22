#!/usr/bin/env bash
# Ejecuta las corridas de carga una tras otra. Requiere CORREO y CLAVE (cuenta demo de administrador).
#   ./correr.sh <carpeta-de-evidencias> [usuarios...]    (por defecto: 10 25 40 40 40)
set -uo pipefail
export MSYS_NO_PATHCONV=1
AQUI="$(cd "$(dirname "$0")" && pwd)"
EVID="$(cd "$1" && pwd)"; shift
[ $# -gt 0 ] || set -- 10 25 40 40 40
ruta() { command -v cygpath >/dev/null && cygpath -m "$1" || echo "$1"; }
i=0
for vus in "$@"; do
  i=$((i + 1)); nombre="k6-corrida-$i-${vus}u"
  echo "--- $nombre inicio $(date -u +%FT%TZ)"
  docker run --rm -v "$(ruta "$AQUI"):/guion:ro" -v "$(ruta "$EVID"):/salida" \
    -e VUS="$vus" -e CORREO -e CLAVE -e SUBIDA -e ESTABLE -e SALIDA="/salida/$nombre.json" \
    grafana/k6:1.3.0 run --quiet /guion/carga-aurea.js
  codigo=$?
  echo "--- $nombre fin $(date -u +%FT%TZ) salida=$codigo"
  # 99 = no se cumplió un objetivo (se informa); otro valor = la corrida se interrumpió
  if [ "$codigo" -ne 0 ] && [ "$codigo" -ne 99 ]; then echo "Se detiene la serie"; exit "$codigo"; fi
done
