#!/usr/bin/env bash
# Se ejecuta como root en rc-vm-web, después de acceso-docente.sh. Publica una terminal web en /terminal/
# para un usuario sin privilegios, con un docker de solo consultas. Usa la misma clave que los otros accesos.
set -euo pipefail
cd /opt/restaurantcloud
ARCHIVOS="-f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml -f docker-compose.replica.yml -f docker-compose.docente.yml"

command -v nano >/dev/null || { apt-get update -qq; apt-get install -y -qq nano; }
id docente >/dev/null 2>&1 || useradd -m -s /bin/bash docente

# 1. ttyd (terminal en el navegador), verificado con las sumas publicadas.
T=$(mktemp -d); U=https://github.com/tsl0922/ttyd/releases/download/1.7.7
curl -fsSL -o "$T/ttyd.x86_64" "$U/ttyd.x86_64"
curl -fsSL -o "$T/SHA256SUMS" "$U/SHA256SUMS"
(cd "$T" && grep ' ttyd.x86_64$' SHA256SUMS | sha256sum -c -)
install -m 755 "$T/ttyd.x86_64" /usr/local/bin/ttyd; rm -rf "$T"

# 2. docker de solo consultas: cualquier otra orden o argumento se rechaza.
cat > /usr/local/sbin/docker-consulta <<'SH'
#!/bin/bash
set -eu
D=/usr/bin/docker
no() { echo "Acceso de revisión: solo se permiten ps [-a], images, logs [--tail N] <contenedor>, stats, network ls y volume ls." >&2; exit 1; }
case "${1:-}" in
  ps)     [ $# -eq 1 ] && exec $D ps; [ $# -eq 2 ] && [ "$2" = "-a" ] && exec $D ps -a; no ;;
  images) [ $# -eq 1 ] && exec $D images; no ;;
  stats)  [ $# -eq 1 ] || { [ $# -eq 2 ] && [ "$2" = "--no-stream" ]; } || no; exec $D stats --no-stream ;;
  network|volume) [ $# -eq 2 ] && [ "$2" = "ls" ] && exec $D "$1" ls; no ;;
  logs)
    shift; n=200
    if [ "${1:-}" = "--tail" ]; then n="${2:-}"; [[ "$n" =~ ^[0-9]{1,5}$ ]] || no; shift 2; fi
    [ $# -eq 1 ] && [[ "$1" =~ ^restaurantcloud-[a-z0-9-]+-1$ ]] || no
    exec $D logs --tail "$n" "$1" ;;
  *) no ;;
esac
SH
chown root:root /usr/local/sbin/docker-consulta; chmod 755 /usr/local/sbin/docker-consulta
echo 'docente ALL=(root) NOPASSWD: /usr/local/sbin/docker-consulta' > /etc/sudoers.d/docente-consulta
chmod 440 /etc/sudoers.d/docente-consulta; visudo -cf /etc/sudoers.d/docente-consulta

# El atajo "docker" solo existe para este usuario; el del sistema no se toca.
install -d -o root -g root -m 755 /home/docente/bin
printf '#!/bin/sh\nexec sudo -n /usr/local/sbin/docker-consulta "$@"\n' > /home/docente/bin/docker
chmod 755 /home/docente/bin/docker
grep -q 'bin:\$PATH' /home/docente/.bashrc || cat >> /home/docente/.bashrc <<'SH'
export PATH="/home/docente/bin:$PATH"
echo "Acceso de revisión (solo consulta). Pruebe: docker ps, docker images, ls -l /opt/restaurantcloud"
SH

# 3. Servicio: escucha en un socket local, sin puerto de red. El usuario no alcanza metadatos ni contenedores.
install -d -o docente -g docente -m 750 /var/lib/rc-terminal
cat > /etc/systemd/system/rc-terminal.service <<'UNIT'
[Unit]
Description=Terminal web de revision (usuario sin privilegios)
After=network.target docker.service

[Service]
User=docente
WorkingDirectory=/home/docente
Environment=HOME=/home/docente LANG=C.UTF-8
ExecStartPre=+/bin/sh -c 'for d in 169.254.169.254 172.16.0.0/12 10.40.0.2; do iptables -C OUTPUT -m owner --uid-owner docente -p tcp -d $d -j REJECT 2>/dev/null || iptables -A OUTPUT -m owner --uid-owner docente -p tcp -d $d -j REJECT; done'
ExecStartPre=/bin/rm -f /var/lib/rc-terminal/ttyd.sock
ExecStart=/usr/local/bin/ttyd -W -m 5 -b /terminal -i /var/lib/rc-terminal/ttyd.sock /bin/bash
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload; systemctl enable -q rc-terminal; systemctl restart rc-terminal

# 4. Ruta protegida en Caddy, con la misma clave.
grep -q rc-terminal docker-compose.docente.yml || sed -i 's#^\(\s*\)- ./Caddyfile.docente:/etc/caddy/Caddyfile:ro#&\n\1- /var/lib/rc-terminal:/run/rc-terminal#' docker-compose.docente.yml
if ! grep -q 'handle /terminal' Caddyfile.docente; then
  HASH=$(awk '$1 == "docente" { print $2; exit }' Caddyfile.docente)
  RUTA=$(printf '\thandle /terminal* {\n\t\tbasic_auth {\n\t\t\tdocente %s\n\t\t}\n\t\treverse_proxy unix//run/rc-terminal/ttyd.sock\n\t}\n' "$HASH")
  cp Caddyfile.docente Caddyfile.docente.sin-terminal
  RUTA="$RUTA" awk '!hecho && $0 == "\thandle /contenedores* {" { print ENVIRON["RUTA"] "\n"; hecho=1 } { print }' Caddyfile.docente.sin-terminal > Caddyfile.docente
fi
grep -q 'handle /terminal' Caddyfile.docente
docker compose $ARCHIVOS up -d --no-build --no-deps --force-recreate web >/dev/null 2>&1
echo INSTALADO
