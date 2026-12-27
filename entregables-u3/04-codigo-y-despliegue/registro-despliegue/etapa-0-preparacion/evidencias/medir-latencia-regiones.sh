#!/usr/bin/env bash
# Mide la latencia de red (tiempo de conexión TCP = un viaje de ida y vuelta) desde el equipo
# que lo ejecuta hacia las regiones candidatas de GCP y AWS. Sirve para justificar la región
# del despliegue (Plan P0, decisión D3).
#
# GCP: regional endpoints (*.rep.googleapis.com). Cada región resuelve a una IP propia y la
#      conexión termina dentro de la región, no en el borde de Google más cercano.
# AWS: endpoints regionales de DynamoDB (los mismos que usa cloudping.info).
#
# Uso: ./medir-latencia-regiones.sh [muestras]   (por defecto 7)
# Requiere: bash, curl y python 3.

set -u
MUESTRAS="${1:-7}"

medir() { # $1 = etiqueta, $2 = URL
  local vals="" t
  for _ in $(seq 1 "$MUESTRAS"); do
    t=$(curl -s -o /dev/null --max-time 8 -w "%{time_connect}" "$2")
    vals="$vals $t"
  done
  echo "$1 $vals"
}

{
  for r in southamerica-west1 southamerica-east1 northamerica-south1 us-east1 us-east4 us-central1; do
    for svc in storage artifactregistry; do
      medir "GCP|$r|$svc" "https://$svc.$r.rep.googleapis.com/"
    done
  done
  for r in sa-east-1 us-east-1 us-east-2 mx-central-1 us-west-2; do
    medir "AWS|$r|dynamodb" "https://dynamodb.$r.amazonaws.com/ping"
  done
} | PYTHONIOENCODING=utf-8 python -c "
import sys, statistics
print('| Nube | Región | Servicio | Mediana (ms) | Mín (ms) | Máx (ms) | n |')
print('|---|---|---|---|---|---|---|')
for linea in sys.stdin:
    p = linea.split()
    nube, region, svc = p[0].split('|')
    v = sorted(float(x) * 1000 for x in p[1:] if float(x) > 0)
    if v:
        print(f'| {nube} | {region} | {svc} | {statistics.median(v):.1f} | {v[0]:.1f} | {v[-1]:.1f} | {len(v)} |')
    else:
        print(f'| {nube} | {region} | {svc} | sin respuesta | | | 0 |')
"
date -u "+Medido: %Y-%m-%d %H:%M UTC"
