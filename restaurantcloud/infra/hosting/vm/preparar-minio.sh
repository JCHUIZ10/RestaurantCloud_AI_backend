#!/bin/sh
set -eu
export MC_CONFIG_DIR=/tmp/mc
n=0
until mc alias set m http://minio:9000 admin "$MINIO_ADMIN_CLAVE" >/dev/null 2>&1; do
  n=$((n + 1)); [ "$n" -lt 30 ] || { echo "MinIO no responde"; exit 1; }
  sleep 2
done
mc mb --ignore-existing m/aurea-hosting
mc anonymous set download m/aurea-hosting/catalogo
cat > /tmp/politica.json <<'P'
{"Version": "2012-10-17", "Statement": [
  {"Effect": "Allow", "Action": ["s3:GetBucketLocation", "s3:ListBucket"], "Resource": ["arn:aws:s3:::aurea-hosting"]},
  {"Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": ["arn:aws:s3:::aurea-hosting/*"]}
]}
P
mc admin policy create m laravel-hosting /tmp/politica.json
mc admin user add m laravel-hosting "$MINIO_APP_CLAVE"
mc admin policy attach m laravel-hosting --user laravel-hosting || true
echo "MinIO listo"
