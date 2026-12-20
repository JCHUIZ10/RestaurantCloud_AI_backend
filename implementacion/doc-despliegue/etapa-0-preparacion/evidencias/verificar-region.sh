#!/usr/bin/env bash
# Verifica con la CLI de Google Cloud que la región elegida tiene los servicios que el despliegue
# necesita (Plan P0, decisión D3 y acuerdo A-04). Guardar la salida como evidencia.
#
# Requisitos: gcloud instalado y autenticado (`gcloud auth login`), y un proyecto con la
# facturación vinculada y las APIs habilitadas (compute, run, container, artifactregistry).
#
# Uso: ./verificar-region.sh [proyecto] [región]
#   proyecto: por defecto el proyecto activo de gcloud
#   región:   por defecto southamerica-west1

set -u
PROYECTO="${1:-$(gcloud config get-value project 2>/dev/null)}"
REGION="${2:-southamerica-west1}"
ZONA="${REGION}-a"

if [ -z "$PROYECTO" ]; then
  echo "Falta el proyecto: pasar el ID como primer argumento o ejecutar 'gcloud config set project <ID>'." >&2
  exit 2
fi

echo "Proyecto: $PROYECTO · Región: $REGION · Zona: $ZONA · $(date -u '+%Y-%m-%d %H:%M UTC')"
echo "gcloud: $(gcloud --version | head -1)"

paso() { echo; echo "== $1"; }

paso "1. Compute Engine: tipo e2-medium en $ZONA"
gcloud compute machine-types list --project "$PROYECTO" --zones "$ZONA" \
  --filter="name=e2-medium" --format="table(name,zone.basename(),guestCpus,memoryMb)"

paso "2. Compute Engine: zonas de la región"
gcloud compute zones list --project "$PROYECTO" --filter="region~$REGION" \
  --format="table(name,status)"

paso "3. Artifact Registry: la región figura entre las ubicaciones"
gcloud artifacts locations list --project "$PROYECTO" --filter="name~$REGION" \
  --format="table(name)"

paso "4. Cloud Run: la región figura entre las ubicaciones"
gcloud run regions list --project "$PROYECTO" 2>/dev/null | grep -i "$REGION" \
  || echo "No figura (o el comando 'gcloud run regions list' no existe en esta versión: usar el despliegue de prueba del paso 5 del plan)."

paso "5. GKE: configuración disponible en la región (versiones y canales)"
gcloud container get-server-config --project "$PROYECTO" --location "$REGION" \
  --format="yaml(channels,defaultClusterVersion)" | head -20

echo
echo "Pendiente de comprobar aparte:"
echo " - GKE Autopilot: se confirma de forma definitiva al crear el clúster de la etapa 2."
echo " - Direct VPC egress: se confirma con el despliegue de prueba del paso 5 de la lista de ejecución del plan P0."
