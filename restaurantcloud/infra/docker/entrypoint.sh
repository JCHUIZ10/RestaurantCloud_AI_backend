#!/bin/bash
set -e

cd /app

ROLE="${CONTAINER_ROLE:-api}"
RUNTIME="${APP_RUNTIME:-dev}"

if [ "$RUNTIME" = "prod" ]; then
    if [ -z "${APP_KEY:-}" ]; then
        echo "ERROR: APP_KEY es obligatoria en la imagen de despliegue. Defínela en el entorno antes de iniciar el contenedor." >&2
        exit 1
    fi
else
    if [ ! -f .env ]; then
        echo "Copiando .env.example a .env..."
        cp .env.example .env
    fi

    if [ ! -d vendor ] || [ ! -f vendor/autoload.php ]; then
        if [ "$ROLE" = "api" ]; then
            echo "Instalando dependencias de Composer..."
            composer install --no-interaction --prefer-dist --optimize-autoloader
        else
            echo "Esperando que la API instale las dependencias de Composer..."
            until [ -f vendor/autoload.php ]; do
                sleep 2
            done
        fi
    fi

    # Solo la API genera la clave: si api, queue y scheduler ejecutan key:generate a la vez,
    # las claves se concatenan en .env y el Encrypter de Octane falla al iniciar los workers.
    if [ -z "${APP_KEY:-}" ] && { grep -qE "^APP_KEY=[[:space:]]*$" .env || grep -q "^APP_KEY= " .env; }; then
        if [ "$ROLE" = "api" ]; then
            echo "Generando APP_KEY..."
            php artisan key:generate --force
        else
            echo "Esperando que la API genere APP_KEY..."
            until grep -q "^APP_KEY=base64:" .env; do
                sleep 2
            done
        fi
    fi
fi

echo "Esperando que PostgreSQL esté listo..."
until pg_isready -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USERNAME" -d "$DB_DATABASE" > /dev/null 2>&1; do
    echo "PostgreSQL no está listo aún, esperando 2 segundos..."
    sleep 2
done

if [ "$RUNTIME" = "prod" ]; then
    # Cada contenedor tiene su /app/bootstrap/cache independiente.
    if [ "$ROLE" = "api" ]; then
        echo "Aplicando migraciones pendientes..."
        # Con el administrador del esquema: la aplicación usa un rol sujeto a RLS que no crea tablas.
        php artisan migrate --database=pgsql_admin --force --no-interaction
    fi
    echo "Cacheando configuración, rutas y eventos..."
    php artisan config:cache
    php artisan route:cache
    php artisan event:cache
fi

case "$ROLE" in
    api)
        if [ "$RUNTIME" != "prod" ]; then
            # En desarrollo, solo la API migra: queue y scheduler arrancan en paralelo y no deben competir.
            echo "Aplicando migraciones pendientes..."
            php artisan migrate --database=pgsql_admin --force --no-interaction
        fi
        SERVER="${APP_SERVER:-octane}"
        if [ "$SERVER" = "octane" ] && command -v frankenphp > /dev/null 2>&1; then
            echo "PostgreSQL listo. Iniciando API Laravel con Octane (FrankenPHP) en el puerto 8080 (Workers: ${OCTANE_WORKERS:-2})..."
            if [ ! -f public/frankenphp-worker.php ]; then
                php artisan octane:install --server=frankenphp --no-interaction || true
            fi
            exec php artisan octane:start --server=frankenphp --host=0.0.0.0 --port=8080 --workers=${OCTANE_WORKERS:-2} --max-requests=500
        else
            echo "PostgreSQL listo. Iniciando API Laravel con servidor embebido en el puerto 8080..."
            exec php artisan serve --host=0.0.0.0 --port=8080
        fi
        ;;
    queue)
        echo "PostgreSQL listo. Iniciando worker de correos, documentos y eventos con phpredis..."
        exec php artisan queue:work redis --queue=correos,documentos,eventos --tries=3 --timeout=120 --sleep=1 --memory=256
        ;;
    scheduler)
        echo "PostgreSQL listo. Iniciando scheduler de Laravel..."
        exec php artisan schedule:work
        ;;
    *)
        echo "CONTAINER_ROLE no reconocido: ${CONTAINER_ROLE}" >&2
        exit 1
        ;;
esac
