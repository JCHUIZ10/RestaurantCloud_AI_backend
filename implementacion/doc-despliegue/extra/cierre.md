# Extra: registro de la ejecución

**Fecha:** 22/12/2026 · **Ejecutó:** Claude Code, con aprobación del grupo · **Plan:** [plan.md](plan.md) · **Estado:** réplica en marcha y verificada en `https://web.aurea.it.com`.

## Recursos creados en GCP

| Recurso | Nombre | Detalle |
|---|---|---|
| Subred de la VM | `rc-subred-web` | us-central1, 10.40.0.0/24 |
| Subred de Cloud Run | `rc-subred-run-us` | us-central1, 10.40.1.0/26 |
| Regla de firewall | `rc-permitir-run-us-a-datos` | 5434 y 8001 desde 10.40.1.0/26 hacia `rc-datos` |
| Direcciones | `rc-ip-web` y `rc-ip-web-interna` | 136.80.160.102 y 10.40.0.2 |
| Snapshot | `rc-snap-extra-web` | Disco de `rc-vm-prod`, tomado el 22/12 |
| VM y disco | `rc-vm-web` | us-central1-a, e2-medium, 30 GB, cuenta `rc-vm-prod` |
| Secreto | `rc-pronostico-us-database-url` | Réplica en us-central1; lo lee `rc-pronostico` |
| Cloud Run | `rc-pronostico-us` | `https://rc-pronostico-us-bq6q362jga-uc.a.run.app`, imagen `v3.0.0-ed8ff77` |

## Ajustes en la copia

- Script [ajustar-replica.sh](ajustar-replica.sh), ejecutado sin IP pública: dominio `web.aurea.it.com`, sin `SITIO_API`, `IP_INTERNA=10.40.0.2`, temporizadores de respaldo y métrica apagados. El `.env` anterior quedó en `.env.antes-replica`.
- `PRONOSTICO_URL` apunta a `rc-pronostico-us`.
- `scheduler` fuera, con [docker-compose.replica.yml](../../../restaurantcloud/infra/vm/docker-compose.replica.yml).
- [docker-compose.nube.yml](../../../restaurantcloud/infra/vm/docker-compose.nube.yml) usa `IP_INTERNA`, con 10.10.0.2 por defecto. En `rc-vm-prod` no cambió nada.

Arranque en la VM, desde `/opt/restaurantcloud`:

```
sudo docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml -f docker-compose.replica.yml up -d --no-build
```

## Desvíos respecto del plan

- Las subredes usan 10.40.x y no 10.20.x: ese rango ya lo ocupan los rangos secundarios de `rc-subred-gke`, del laboratorio de GKE.

## Comprobado

| Comprobación | Resultado |
|---|---|
| Versiones en la VM clonada | `api:v3.0.4-1ee08f4`, `web:v3.0.2-1c3d2ba`, resto `v3.0.0-ed8ff77` |
| Contenedores | Sanos (`queue` no tiene chequeo) |
| `rc-pronostico-us/health` desde la API de la réplica | `bd: ok`, `repositorio: ok` |
| Direcciones con el dominio anterior en la base principal | Ninguna |
| Producción (`api.` y `app.`) | 200 |

## Verificación final (22/12, noche de Lima)

| Comprobación | Resultado |
|---|---|
| DNS y certificado | `web` hacia 136.80.160.102; certificado de Let's Encrypt emitido al crear el registro |
| `/`, `/login`, `/up` | 200 con TLS válido; HTTP redirige a HTTPS; cabeceras de seguridad presentes |
| Inicio de sesión | Correcto con las 5 cuentas demo |
| Pronóstico | 140 filas, todas del modelo; 7,1 s la primera llamada y 1,0 s la segunda (una medición de cada una) |
| Servicio que lo atendió | `rc-pronostico-us`; `rc-pronostico` no registró peticiones en ese lapso |
| Imágenes del catálogo de ejemplo | **404, igual que en producción:** los datos de ejemplo apuntan a fotos que no están en el repositorio |

La prueba dejó dos pronósticos nuevos en la base de la réplica.

## Pendiente

- Recorrer la interfaz en un navegador (las pruebas se hicieron con `curl`).
- Apagar la réplica cuando termine la exposición (sección 6 del plan).

## Acceso de revisión para el docente (23/12)

Solo en la réplica, instalado con [acceso-docente.sh](acceso-docente.sh) y [docker-compose.docente.yml](../../../restaurantcloud/infra/vm/docker-compose.docente.yml):

- `/contenedores/` (Dozzle, a través de un intermediario del socket que solo admite consultas) y `/basedatos/` (Adminer), ambos con usuario y contraseña.
- Usuario de base de datos `docente`: solo lectura en las tres bases PostgreSQL, sin acceso a `suscripcion_suspension`. Sí ve los hashes de contraseña de `usuario`.
- Para arrancar la réplica con este acceso, añadir `-f docker-compose.docente.yml` al comando anterior. Las claves no se guardan en el repositorio.

Comprobado desde Internet: sin clave responden 401; con clave, 200. El usuario `docente` no tiene permisos de escritura en ninguna tabla. El grupo prevé apagar todo el 27/12.

### Terminal web (añadida el mismo 23/12)

`/terminal/`, con [terminal-docente.sh](terminal-docente.sh): usuario Linux `docente` sin privilegios, `docker` limitado a `ps`, `images`, `logs`, `stats`, `network ls` y `volume ls`, y `nano`. Se limita por seguridad: acceso completo a Docker equivale a administrador. Sin acceso a los `.env`, a los metadatos de la VM ni a la red de los contenedores. Si se vuelve a ejecutar `acceso-docente.sh`, ejecutar después este script.

Comprobado: `/terminal/` responde 401 sin clave y 200 con ella, y abre la conexión de la terminal; `docker inspect` se rechaza, los `.env` están cerrados, no puede escribir en `/opt/restaurantcloud` y no alcanza los metadatos.

### Comando `bd` en la terminal web (23/12/2026)

`extra/bd-docente.sh` (después de `terminal-docente.sh`) instala el cliente `psql` en `rc-vm-web` y el comando `bd principal | analitica | pronostico`, que conecta con el rol de solo lectura `docente`. La clave queda en `/home/docente/.pgpass`; si `acceso-docente.sh` la cambia, hay que volver a ejecutarlo. La terminal solo puede alcanzar los contenedores en el puerto 5432; no se usa `docker exec`.
