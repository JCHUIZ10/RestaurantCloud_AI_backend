#!/usr/bin/env bash
# Recrea la base de datos exclusiva de la suite de tests (restaurantcloud_test) con el esquema de la
# base local `aurea` y los datos demo (infra/mysql/03-demo.sql), y asegura el bucket MinIO de tests.
# Uso:
#   ./test-db-reset.sh
# Requiere los contenedores db y api en ejecución (DB_CONTAINER y API_CONTAINER cambian sus nombres).

set -euo pipefail

DB_CONTAINER="${DB_CONTAINER:-restaurantcloudIA_db}"
API_CONTAINER="${API_CONTAINER:-restaurantcloudIA_api}"
TEST_DB="restaurantcloud_test"
TEST_BUCKET="restaurantcloud-test"
DEMO="$(dirname "$0")/../infra/mysql/03-demo.sql"

mysql_en_bd() {
    docker exec -i "$DB_CONTAINER" sh -c "MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" $1"
}

echo "[RestaurantCloud] Recreando base de datos $TEST_DB..."
mysql_en_bd "mysql -uroot -e 'DROP DATABASE IF EXISTS $TEST_DB; CREATE DATABASE $TEST_DB CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci'"
mysql_en_bd "mysqldump -uroot --no-data --no-tablespaces aurea | MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" mysql -uroot $TEST_DB"

echo "[RestaurantCloud] Cargando datos demo..."
sed "s/^USE aurea;/USE $TEST_DB;/" "$DEMO" | mysql_en_bd "mysql -uroot --default-character-set=utf8mb4"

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
