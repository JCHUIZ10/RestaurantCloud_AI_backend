#!/usr/bin/env bash
# Se ejecuta como root en rc-vm-web, después de terminal-docente.sh. Agrega el comando "bd" a la terminal
# de revisión: conecta con psql a las tres bases usando el rol de solo lectura "docente".
# Uso: CLAVE_BD=<clave del rol docente> bash bd-docente.sh   (repetir si acceso-docente.sh cambia la clave)
set -euo pipefail
: "${CLAVE_BD:?Falta CLAVE_BD}"

command -v psql >/dev/null || { apt-get update -qq; apt-get install -y -qq postgresql-client >/dev/null; }

# Las IP de los contenedores cambian al recrearlos: se consultan en cada uso. Solo responde por estas tres.
cat > /usr/local/sbin/bd-ip <<'SH'
#!/bin/bash
set -eu
case "${1:-}" in db|db-analitica|db-pronostico) ;; *) exit 1 ;; esac
[ $# -eq 1 ] || exit 1
/usr/bin/docker inspect -f '{{.NetworkSettings.Networks.restaurantcloud_saas_network.IPAddress}}' "restaurantcloud-$1-1"
SH
chown root:root /usr/local/sbin/bd-ip; chmod 755 /usr/local/sbin/bd-ip
echo 'docente ALL=(root) NOPASSWD: /usr/local/sbin/bd-ip' > /etc/sudoers.d/docente-bd
chmod 440 /etc/sudoers.d/docente-bd; visudo -cf /etc/sudoers.d/docente-bd >/dev/null

cat > /home/docente/bin/bd <<'SH'
#!/bin/bash
case "${1:-}" in
  principal)  s=db;            b=restaurantcloud_db ;;
  analitica)  s=db-analitica;  b=analitica_db ;;
  pronostico) s=db-pronostico; b=pronostico_db ;;
  *) echo "Uso: bd principal | bd analitica | bd pronostico"; exit 1 ;;
esac
ip=$(sudo -n /usr/local/sbin/bd-ip "$s") && [ -n "$ip" ] || { echo "La base $1 no está disponible en este momento."; exit 1; }
opciones=(-q -h "$ip" -U docente -d "$b" -P pager=off -v "PROMPT1=$1 (solo lectura)> " -v "PROMPT2=$1 ...> ")
if [ $# -ge 2 ]; then exec psql "${opciones[@]}" -c "$2"; fi
echo "Base $1 ($b). Para listar las tablas: \\dt    Para salir: \\q"
exec psql "${opciones[@]}"
SH
chmod 755 /home/docente/bin/bd

umask 077
printf '*:5432:*:docente:%s\n' "$CLAVE_BD" > /home/docente/.pgpass
chown docente:docente /home/docente/.pgpass; chmod 600 /home/docente/.pgpass
umask 022

# Excepción de red: solo el puerto de PostgreSQL de los contenedores. Lo demás sigue rechazado.
install -d /etc/systemd/system/rc-terminal.service.d
cat > /etc/systemd/system/rc-terminal.service.d/bd.conf <<'UNIT'
[Service]
ExecStartPre=+/bin/sh -c 'iptables -C OUTPUT -m owner --uid-owner docente -p tcp -d 172.16.0.0/12 --dport 5432 -j ACCEPT 2>/dev/null || iptables -I OUTPUT 1 -m owner --uid-owner docente -p tcp -d 172.16.0.0/12 --dport 5432 -j ACCEPT'
UNIT

grep -q 'bd principal' /home/docente/.bashrc || echo 'echo "Bases de datos (solo lectura): bd principal, bd analitica, bd pronostico"' >> /home/docente/.bashrc
systemctl daemon-reload; systemctl restart rc-terminal
echo INSTALADO
