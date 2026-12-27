#!/usr/bin/env bash
# Se ejecuta como root en rc-vm-web. Crea el acceso de revisión de solo lectura y muestra las claves una vez.
# Antes: copiar docker-compose.docente.yml a /opt/restaurantcloud. Volver a ejecutarlo cambia las claves.
set -euo pipefail
cd /opt/restaurantcloud
ARCHIVOS="-f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml -f docker-compose.replica.yml -f docker-compose.docente.yml"
CLAVE_WEB=$(openssl rand -hex 8)
CLAVE_BD=$(openssl rand -hex 8)

# 1. Usuario de base de datos: solo SELECT. BYPASSRLS para que vea las filas de todas las empresas.
for c in db db-analitica db-pronostico; do
  docker exec -i "restaurantcloud-$c-1" sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v base="$POSTGRES_DB" -v clave="$1"' sh "$CLAVE_BD" <<'SQL'
SELECT 'CREATE ROLE docente' WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'docente') \gexec
ALTER ROLE docente LOGIN PASSWORD :'clave' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS;
ALTER ROLE docente SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE :"base" TO docente;
SELECT format('GRANT USAGE ON SCHEMA %I TO docente; GRANT SELECT ON ALL TABLES IN SCHEMA %I TO docente', nspname, nspname)
FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' \gexec
SELECT 'REVOKE SELECT ON public.suscripcion_suspension FROM docente'
WHERE to_regclass('public.suscripcion_suspension') IS NOT NULL \gexec
SQL
done

# 2. Caddyfile de la imagen más las dos rutas protegidas.
IMAGEN=$(docker inspect -f '{{.Config.Image}}' restaurantcloud-web-1)
HASH=$(docker exec restaurantcloud-web-1 caddy hash-password --plaintext "$CLAVE_WEB")
RUTAS=$(cat <<CADDY
	redir /basedatos /basedatos/
	handle_path /basedatos/* {
		basic_auth {
			docente $HASH
		}
		reverse_proxy adminer:8080
	}

	handle /contenedores* {
		basic_auth {
			docente $HASH
		}
		reverse_proxy dozzle:8080 {
			flush_interval -1
		}
	}

CADDY
)
docker run --rm --entrypoint cat "$IMAGEN" /etc/caddy/Caddyfile \
  | RUTAS="$RUTAS" awk '!hecho && $0 == "\thandle {" { print ENVIRON["RUTAS"] "\n"; hecho=1 } { print }' > Caddyfile.docente
grep -q basedatos Caddyfile.docente

docker cp Caddyfile.docente restaurantcloud-web-1:/tmp/Caddyfile.docente
docker exec restaurantcloud-web-1 caddy validate --adapter caddyfile --config /tmp/Caddyfile.docente >/dev/null

# 3. Publicar. --no-deps deja intactos los demás contenedores.
docker compose $ARCHIVOS up -d --no-build --no-deps socket-proxy dozzle adminer
docker compose $ARCHIVOS up -d --no-build --no-deps --force-recreate web

echo "CLAVE_WEB=$CLAVE_WEB"
echo "CLAVE_BD=$CLAVE_BD"
