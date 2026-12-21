#!/usr/bin/env bash
# Instala Docker Engine y el plugin de Compose desde el repositorio oficial (Debian 12).
set -euo pipefail
sudo apt-get update -qq
sudo apt-get install -y -qq ca-certificates curl >/dev/null
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update -qq
sudo apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
sudo systemctl enable --now docker
# Registro de contenedores: credenciales de la cuenta de servicio de la VM (sin claves en disco)
sudo gcloud auth configure-docker southamerica-west1-docker.pkg.dev --quiet 2>&1 | tail -1
sudo usermod -aG docker "$USER" || true
echo "== versiones"; sudo docker --version; sudo docker compose version
echo "== hello-world"; sudo docker run --rm hello-world | sed -n 2p
