#!/bin/bash
set -e

cd /app

ROLE="${CONTAINER_ROLE:-api}"
RUNTIME="${APP_RUNTIME:-dev}"

# Con un comando suelto, los mensajes de preparación van a stderr: stdout queda solo con la salida del comando.
if [ "$#" -gt 0 ]; then
    exec 3>&1 1>&2
fi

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
        # migraciones corre antes que la API, así que es quien prepara un clon recién hecho.
        if [ "$ROLE" = "api" ] || [ "$ROLE" = "migrar" ]; then
            echo "Instalando dependencias de Composer..."
            composer install --no-interaction --prefer-dist --optimize-autoloader
        else
            echo "Esperando que la API instale las dependencias de Composer..."
            until [ -f vendor/autoload.php ]; do
                sleep 2
            done
        fi
    fi

    # La clave la generan migraciones o la API, que no corren a la vez: si api, queue y scheduler ejecutan key:generate a la vez,
    # las claves se concatenan en .env y el Encrypter de Octane falla al iniciar los workers.
    if [ -z "${APP_KEY:-}" ] && { grep -qE "^APP_KEY=[[:space:]]*$" .env || grep -q "^APP_KEY= " .env; }; then
        if [ "$ROLE" = "api" ] || [ "$ROLE" = "migrar" ]; then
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

echo "Esperando que la base de datos esté lista..."
until php -r '$p=getenv("DB_PORT")?:3306; exit(@fsockopen(getenv("DB_HOST"), (int) $p) ? 0 : 1);'; do
    echo "La base de datos no está lista aún, esperando 2 segundos..."
    sleep 2
done

# Un comando suelto (docker compose run --rm migraciones php artisan db:seed ...) se ejecuta tal cual.
if [ "$#" -gt 0 ]; then
    exec "$@" 1>&3 3>&-
fi

if [ "$ROLE" = "migrar" ]; then
    echo "Aplicando migraciones pendientes..."
    # Con el administrador: el usuario de la aplicación no crea tablas.
    exec php artisan migrate --force --no-interaction
fi

if [ "$RUNTIME" = "prod" ]; then
    # Cada contenedor tiene su /app/bootstrap/cache independiente.
    echo "Cacheando configuración, rutas y eventos..."
    php artisan config:cache
    php artisan route:cache
    php artisan event:cache
fi

case "$ROLE" in
    api)
        SERVER="${APP_SERVER:-octane}"
        if [ "$SERVER" = "octane" ] && command -v frankenphp > /dev/null 2>&1; then
            echo "Base de datos lista. Iniciando API Laravel con Octane (FrankenPHP) en el puerto 8080 (Workers: ${OCTANE_WORKERS:-2})..."
            if [ ! -f public/frankenphp-worker.php ]; then
                php artisan octane:install --server=frankenphp --no-interaction || true
            fi
            exec php artisan octane:start --server=frankenphp --host=0.0.0.0 --port=8080 --workers=${OCTANE_WORKERS:-2} --max-requests=500
        else
            echo "Base de datos lista. Iniciando API Laravel con servidor embebido en el puerto 8080..."
            exec php artisan serve --host=0.0.0.0 --port=8080
        fi
        ;;
    queue)
        echo "Base de datos lista. Iniciando worker de correos, documentos y eventos con phpredis..."
        exec php artisan queue:work redis --queue=correos,documentos,eventos --tries=3 --timeout=120 --sleep=1 --memory=256
        ;;
    scheduler)
        echo "Base de datos lista. Iniciando scheduler de Laravel..."
        exec php artisan schedule:work
        ;;
    *)
        echo "CONTAINER_ROLE no reconocido: ${CONTAINER_ROLE}" >&2
        exit 1
        ;;
esac
