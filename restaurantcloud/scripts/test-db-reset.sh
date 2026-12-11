#!/usr/bin/env bash
# Recrea la base de datos exclusiva de la suite de tests (restaurantcloud_test)
# con las migraciones y la semilla demo (php artisan migrate --seed),
# y asegura el bucket MinIO de tests.
# Uso:
#   ./test-db-reset.sh
# Requiere los contenedores restaurantcloudIA_db y restaurantcloudIA_api en ejecución.

set -euo pipefail

DB_CONTAINER="restaurantcloudIA_db"
API_CONTAINER="restaurantcloudIA_api"
DB_USER="saas_admin"
TEST_DB="restaurantcloud_test"
TEST_BUCKET="restaurantcloud-test"

echo "[RestaurantCloud] Recreando base de datos $TEST_DB..."
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 -q \
    -c "DROP DATABASE IF EXISTS $TEST_DB WITH (FORCE);" \
    -c "CREATE DATABASE $TEST_DB;"

# Permisos del rol de la aplicación (sujeto a RLS) sobre la base recién creada, antes de migrar: así sus
# privilegios por defecto cubren las tablas que van a crear las migraciones. Se envía por stdin para no
# depender de que el contenedor ya monte infra/postgres/core.
if [ -n "$(docker exec "$DB_CONTAINER" printenv POSTGRES_APP_USER 2>/dev/null || true)" ]; then
    echo "[RestaurantCloud] Aplicando permisos del rol de la aplicación..."
    docker exec -i -e POSTGRES_TEST_DB="$TEST_DB" "$DB_CONTAINER" sh -s \
        < "$(dirname "$0")/../infra/postgres/core/01-usuarios.sh" > /dev/null
else
    echo "[RestaurantCloud] Aviso: el contenedor $DB_CONTAINER no tiene POSTGRES_APP_USER; se omiten los permisos del rol de la aplicación." >&2
    echo "[RestaurantCloud]        Define POSTGRES_APP_USER y POSTGRES_APP_PASSWORD en .env y recrea el contenedor (docker compose up -d db)." >&2
fi

# Las credenciales del administrador del esquema solo las tiene el servicio de un solo uso `migraciones`.
como_admin() {
    docker compose -f "$(dirname "$0")/../docker-compose.yml" run --rm --no-deps -T -e DB_DATABASE="$TEST_DB" migraciones php artisan "$@"
}

# Salvaguarda: migrate --seed purga los datos demo del local Áurea; nunca debe tocar otra BD
conectada="$(como_admin tinker --execute='echo DB::connection("pgsql_admin")->getDatabaseName();')"
if [ "$conectada" != "$TEST_DB" ]; then
    echo "[RestaurantCloud] La conexión de migraciones apunta a '$conectada' y no a $TEST_DB; se aborta." >&2
    exit 1
fi

echo "[RestaurantCloud] Aplicando migraciones y semilla demo..."
# Con el administrador del esquema (pgsql_admin). Por separado: migrate --seed no pasa --database a db:seed.
como_admin migrate --database=pgsql_admin --force --no-interaction > /dev/null
como_admin db:seed --database=pgsql_admin --force --no-interaction > /dev/null

echo "[RestaurantCloud] Asegurando bucket MinIO $TEST_BUCKET..."
# Misma política que minio-init (mc anonymous set download .../catalogo): lectura pública del catálogo
docker exec "$API_CONTAINER" php artisan tinker --execute="
    \$s3 = Storage::disk('s3')->getClient();
    if (! \$s3->doesBucketExist('$TEST_BUCKET')) { \$s3->createBucket(['Bucket' => '$TEST_BUCKET']); }
    \$s3->putBucketPolicy(['Bucket' => '$TEST_BUCKET', 'Policy' => json_encode([
        'Version' => '2012-10-17',
        'Statement' => [[
            'Effect' => 'Allow',
            'Principal' => ['AWS' => ['*']],
            'Action' => ['s3:GetObject'],
            'Resource' => ['arn:aws:s3:::$TEST_BUCKET/catalogo*'],
        ]],
    ])]);
" > /dev/null

echo "[RestaurantCloud] Base de datos de tests lista."
