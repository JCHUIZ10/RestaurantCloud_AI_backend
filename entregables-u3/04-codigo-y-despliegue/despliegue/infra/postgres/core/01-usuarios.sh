#!/bin/sh
# Crea (o reconcilia) el rol de la aplicación del núcleo (Laravel), sujeto a RLS, y le da permisos
# sobre la base del núcleo y, si existe, sobre la base de pruebas.
#
# El rol no es superusuario, no tiene BYPASSRLS y no es dueño de ninguna tabla: así las políticas de
# database/sql/04_rls_security.sql (con FORCE ROW LEVEL SECURITY) se le aplican siempre. Solo lee y
# escribe filas; el esquema lo crea y migra el administrador (POSTGRES_USER).
#
# Es idempotente: se puede ejecutar cuantas veces haga falta y deja siempre el mismo resultado.
#   - El rol se crea solo si no existe.
#   - Contraseña, atributos y permisos se reaplican en cada ejecución.
#
# PostgreSQL lo ejecuta automáticamente solo al inicializar un volumen vacío. Para aplicarlo sobre un
# volumen que ya existe (por ejemplo, tras cambiar la contraseña en el .env):
#   docker compose exec db sh /docker-entrypoint-initdb.d/01-usuarios.sh
#
# La base de pruebas no se crea aquí: la recrea scripts/test-db-reset.sh, que vuelve a ejecutar este
# script después de crearla.
set -eu

: "${POSTGRES_APP_USER:?Falta POSTGRES_APP_USER}"
: "${POSTGRES_APP_PASSWORD:?Falta POSTGRES_APP_PASSWORD}"

BASE_PRUEBAS="${POSTGRES_TEST_DB:-restaurantcloud_test}"

# \gexec ejecuta como sentencia cada fila que devuelve el SELECT; sin filas, no hace nada.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -v app_user="$POSTGRES_APP_USER" \
    -v app_pass="$POSTGRES_APP_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user')
\gexec

-- La contraseña y los atributos se reaplican siempre, por si cambiaron en el .env.
ALTER ROLE :"app_user" LOGIN PASSWORD :'app_pass' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
SQL

# Mismos permisos en la base del núcleo y en la de pruebas, si existe (GRANT y REVOKE son idempotentes).
for base in "$POSTGRES_DB" "$BASE_PRUEBAS"; do
    # Por stdin y no con -c: psql solo interpola :'base' en la entrada.
    existe="$(echo "SELECT 1 FROM pg_database WHERE datname = :'base';" \
        | psql -tA -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v base="$base")"
    if [ "$existe" != "1" ]; then
        echo "01-usuarios.sh: la base $base no existe; se omite."
        continue
    fi

    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$base" \
        -v app_user="$POSTGRES_APP_USER" \
        -v admin_user="$POSTGRES_USER" \
        -v base="$base" <<'SQL'
REVOKE ALL ON DATABASE :"base" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"base" TO :"app_user";

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO :"app_user";

-- Las tablas las crean las migraciones del administrador; lo que cree en adelante queda accesible.
ALTER DEFAULT PRIVILEGES FOR ROLE :"admin_user" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"admin_user" IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";

-- Tablas que ya existan (volumen con migraciones aplicadas antes de reconciliar).
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO :"app_user";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO :"app_user";
SQL
done
