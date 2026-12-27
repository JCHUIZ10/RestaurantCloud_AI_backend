# Etapa 7 – Respaldos y restauración (20 al 22/12/2026)

## 1. Por qué hay que respaldar

Las bases están en contenedores dentro de una sola VM . Si el disco o la VM se pierden, se pierden los datos. Cloud SQL ofrecería respaldos administrados, pero se descartó porque el rol de administrador de la migración debe ser superusuario para que funcione `FORCE ROW LEVEL SECURITY`. Esa decisión se cambia por **respaldo propio y restauración probada**, que es lo que la guía acepta como «servicio de persistencia equivalente».

## 2. Qué se respalda y qué no

| Dato | Respaldo | Motivo |
|---|---|---|
| PostgreSQL del núcleo | `pg_dump -Fc` | Datos del negocio, con RLS |
| PostgreSQL de analítica | `pg_dump -Fc` | Historial de ventas |
| PostgreSQL de pronóstico | `pg_dump -Fc` | Ejecuciones y registro de modelos |
| MongoDB de notificaciones | `mongodump --archive --gzip` | Notificaciones |
| Disco de la VM | Snapshot diario | Segunda capa; cubre volúmenes, imágenes y configuración |
| Redis | No | Es caché |
| MinIO | Solo por snapshot | Los volúmenes quedan cubiertos por el snapshot del disco |
| Modelo de IA | No necesita | Está en su propio bucket (`…-modelos`) |

## 3. Recursos creados

| Recurso | Detalle |
|---|---|
| Bucket `gs://eloquent-optics-510915-b3-respaldos` | `southamerica-west1`, privado (prevención de acceso público), acceso uniforme, **regla que borra a los 30 días** |
| Permisos de `rc-vm-prod` | `storage.objectCreator` (sube sin poder sobrescribir ni borrar) y `storage.objectViewer` (baja para restaurar), solo sobre ese bucket |
| Política `rc-snapshots-diarios` | Snapshot diario del disco `rc-vm-prod` a las 08:00 UTC (03:00 Lima), retención de 7 días, almacenado en `southamerica-west1` |
| Script [respaldar.sh](https://github.com/JCHUIZ10/RestaurantCloud_AI_backend/blob/betta/restaurantcloud/infra/vm/respaldar.sh) | En `/opt/restaurantcloud/respaldar.sh`, permisos 750 de root |
| `rc-respaldo.service` y `rc-respaldo.timer` | systemd; diario a las 08:30 UTC (03:30 Lima), `Persistent=true` para recuperar una ejecución perdida si la VM estaba apagada |

## 4. Cómo funciona

1. El timer lanza el servicio como root.
2. El script lee el `.env` (los secretos no se imprimen ni se pasan a otros procesos), hace los 4 volcados en un directorio temporal y rechaza el respaldo si algún archivo queda vacío.
3. Calcula `SHA256SUMS` y sube todo a `gs://…-respaldos/AAAA-MM-DD/` con la hora en cada nombre.
4. Borra el directorio temporal. La retención la aplica el bucket, no el script.

Las credenciales de MongoDB las toma el contenedor de su propio entorno. La subida usa la identidad de la VM, sin llaves.

Ejecución manual: `sudo systemctl start rc-respaldo.service`. Registro: `sudo journalctl -u rc-respaldo.service`.

## 5. Prueba de restauración (20/12/2026)

Se bajó el respaldo del bucket a la VM, se verificó `SHA256SUMS` (4 de 4 correctos) y se restauró cada volcado de PostgreSQL con `pg_restore` en un contenedor `postgres:16-alpine` **aparte del sistema real**. Se contó, tabla por tabla, el número de filas del esquema `public` y se comparó con producción.

| Base | Tablas | Filas restauradas | Filas en producción | Diferencias |
|---|---|---|---|---|
| núcleo | 49 | 2 286 | 2 286 | 0 |
| analítica | 8 | 302 592 | 302 592 | 0 |
| pronóstico | 4 | 284 | 284 | 0 |

Tras la prueba se borraron el contenedor y los archivos temporales. Evidencia: [prueba-restauracion-2026-12-20.txt](evidencias/prueba-restauracion-2026-12-20.txt).

## 6. Recuperación

El procedimiento completo, con la restauración de MongoDB y de la VM desde un snapshot (ambas probadas el 22/12), está en [operacion.md](operacion.md).

## 7. Límites

- Se pueden perder hasta 24 horas de datos (respaldo diario).
- El respaldo vive en el mismo proyecto; la copia externa es manual.
- No hay una alerta dedicada a fallos del respaldo.

## 8. Costo

Los 4 volcados pesan unos 5,5 MB por día; con 30 días de retención son unos 165 MB. Los snapshots (7 días de un disco con 7,5 GB usados) son del orden de unos pocos centavos de dólar al mes. Se confirma con la facturación en el cierre.

