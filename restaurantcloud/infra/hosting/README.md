# Aurea en el hosting compartido

Archivos para instalar Aurea en la carpeta `grupo04` del hosting (cPanel, LiteSpeed, PHP 8.3, Python 3.12 y MariaDB), con el apoyo de una VM y de Cloud Run.

| Carpeta | Contenido | Destino |
|---|---|---|
| `web/` | Entrada de Laravel y reglas de acceso | Raíz de `grupo04` y `servicios/` |
| `analitica/` | Arranque de ms-analítica | `servicios/analitica/` y `analitica/` |
| [`vm/`](vm/README.md) | Avisos, gateway, archivos y tareas por minuto | VM `rc-vm-web` |

## Estructura instalada

```text
grupo04/
├── .htaccess            # web/raiz.htaccess
├── index.html, assets/, images/, favicon.ico, logo-aurea-oscuro.svg   # Web compilada
├── index.php            # web/index.php: entrada de la API
├── analitica/
│   └── .htaccess        # analitica/publico.htaccess: envía las peticiones a Python
└── servicios/           # Código privado, sin acceso desde el navegador
    ├── .htaccess        # web/denegar.htaccess
    ├── laravel/         # apps/api, con vendor/, .env y su propia copia de denegar.htaccess
    └── analitica/       # services/analitica/app, passenger_wsgi.py, venv/ y .env
```

Cada aplicación tiene sus dependencias en su carpeta (`vendor/` y `venv/`). No se instala nada para todo el servidor.

## Instalación

1. **Bases de datos.** Son tres: `rkhklybi_grupo04_aurea`, `rkhklybi_grupo04_aurea_analitica` y `rkhklybi_grupo04_aurea_pronostico`. Sus tablas y datos iniciales salen de `entregables-u3/04-codigo-y-despliegue/base-de-datos/aurea-mysql.sql`. Ese script está escrito para un servidor MySQL propio: en el hosting las bases y el usuario se crean antes en cPanel, y se carga cada parte en su base, sin las secciones que crean bases y usuarios y con la intercalación que tenga el hosting.
2. **Web.** En `apps/web`, compilar con estas variables y subir el contenido de `dist/` a la raíz:

   ```text
   VITE_BASE=/nube/grupo04/
   VITE_USE_REAL_API=true
   VITE_API_URL=/nube/grupo04/api/v1
   VITE_ANALITICA_URL=/nube/grupo04/analitica/api/v1
   VITE_MICROSERVICIOS_URL=https://web.aurea.it.com/api/v1
   ```

3. **Laravel.** Ejecutar `composer install --no-dev --optimize-autoloader` en `apps/api` y subir la carpeta a `servicios/laravel/`.
4. **Analítica.** Subir `app/` y `passenger_wsgi.py` a `servicios/analitica/`, y crear ahí `venv/` con Python 3.12 y las dependencias de `pyproject.toml`. La ruta completa de `analitica/.htaccess` cambia si la carpeta es otra.
5. **Reglas de acceso.** Copiar los archivos de `web/` según la estructura anterior.
6. **Servicios externos.** Instalar la VM con [`vm/README.md`](vm/README.md) y desplegar `services/pronostico` en Cloud Run.

## Variables

Los archivos `.env` no están en el repositorio. Además de las habituales:

| Lugar | Variables |
|---|---|
| Laravel | `CACHE_STORE=file`, `SESSION_DRIVER=file`, `QUEUE_CONNECTION=deferred` (el hosting no tiene Redis), `TAREAS_TOKEN`, `PRONOSTICO_DB_DATABASE`, `PRONOSTICO_BD_SECRETO`, `PRONOSTICO_TIMEOUT_SEGUNDOS=55`, `MAIL_*` (SMTP), `STRIPE_KEY` y `STRIPE_SECRET_KEY` (modo de prueba), `APIDEV_TOKEN` (DNI y RUC) |
| Analítica | `DATABASE_URL`, `SECRETO_INTERNO`, `ZONA_HORARIA`, `JWT_PUBLIC_KEY` |
| Pronóstico | `RESULTADOS_URL`, `RESULTADOS_SECRETO`, `ANALITICA_URL`, `ANALITICA_SECRETO`, `SECRETO_INTERNO`, `MODELOS_REPOSITORIO` |

Los secretos deben coincidir en ambos extremos: `PRONOSTICO_BD_SECRETO` con `RESULTADOS_SECRETO`, y `ANALITICA_SECRETO` con el `SECRETO_INTERNO` de analítica.

## Actualización

PHP conserva el código en memoria hasta 60 segundos. Al cambiar el `.env` o mover la carpeta de Laravel:

1. Borrar `servicios/laravel/bootstrap/cache/config.php` y vaciar OPcache.
2. Ejecutar `config:cache` en una petición distinta. Si se hace en la misma, la web responde 500 hasta que OPcache se renueva.

## Comprobación

| Dirección | Respuesta esperada |
|---|---|
| `/nube/grupo04/` | 200, página de inicio |
| `/nube/grupo04/api/v1/health` | 200 |
| `/nube/grupo04/analitica/health` | 200 |
| `/nube/grupo04/servicios/laravel/.env` | 403 |
