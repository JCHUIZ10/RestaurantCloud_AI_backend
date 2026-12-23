# Etapa 7 – Respaldos y restauración (adelantado el 20/12/2026)

Este punto de la etapa 7 («`pg_dump` y `mongodump` hacia un bucket, y una restauración probada», ver [00-analisis-etapas.md](../00-analisis-etapas.md)) se ejecutó **durante la etapa 3**, en cuanto las bases tuvieron datos. El plan completo de la etapa 7 (P7) se escribe al cerrar la etapa 6, como pide el [README](../README.md); aquí solo queda registrado lo que ya se hizo, para no perderlo al redactar los capítulos XI y XII y el manual de despliegue.

- **Ejecutó:** integrante del grupo con Claude Code, el 20/12/2026 (hora de Lima).
- **Decisiones de origen:** D5 (snapshots del disco) y D7 (bucket de respaldos) del [plan de la etapa 0](../etapa-0-preparacion/plan.md); A-03 (bases de datos en la VM) en [acuerdos.md](../etapa-0-preparacion/acuerdos.md).

## 1. Por qué hay que respaldar

Las bases están en contenedores dentro de una sola VM (A-03). Si el disco o la VM se pierden, se pierden los datos. Cloud SQL ofrecería respaldos administrados, pero se descartó porque el rol de administrador de la migración debe ser superusuario para que funcione `FORCE ROW LEVEL SECURITY`. Esa decisión se cambia por **respaldo propio y restauración probada**, que es lo que la guía acepta como «servicio de persistencia equivalente».

## 2. Qué se respalda y qué no

| Dato | Respaldo | Motivo |
|---|---|---|
| PostgreSQL del núcleo | `pg_dump -Fc` | Datos del negocio, con RLS |
| PostgreSQL de analítica | `pg_dump -Fc` | Historial de ventas |
| PostgreSQL de pronóstico | `pg_dump -Fc` | Ejecuciones y registro de modelos |
| MongoDB de notificaciones | `mongodump --archive --gzip` | Notificaciones |
| Disco de la VM | Snapshot diario | Segunda capa; cubre volúmenes, imágenes y configuración |
| Redis | No | Es caché |
| MinIO | No, por ahora | Es provisional; los archivos pasarán a S3 en la etapa 4 |
| Modelo de IA | No necesita | Está en su propio bucket (`…-modelos`) y en el repositorio |

## 3. Recursos creados

| Recurso | Detalle |
|---|---|
| Bucket `gs://eloquent-optics-510915-b3-respaldos` | `southamerica-west1`, privado (prevención de acceso público), acceso uniforme, **regla que borra a los 30 días** |
| Permisos de `rc-vm-prod` | `storage.objectCreator` (sube sin poder sobrescribir ni borrar) y `storage.objectViewer` (baja para restaurar), solo sobre ese bucket |
| Política `rc-snapshots-diarios` | Snapshot diario del disco `rc-vm-prod` a las 08:00 UTC (03:00 Lima), retención de 7 días, almacenado en `southamerica-west1` |
| Script [respaldar.sh](../../../restaurantcloud/infra/vm/respaldar.sh) | En `/opt/restaurantcloud/respaldar.sh`, permisos 750 de root |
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

## 6. Procedimiento de recuperación

Probado:

1. Bajar los archivos del día: `gcloud storage cp "gs://…-respaldos/AAAA-MM-DD/*" .`
2. Verificar: `sha256sum -c SHA256SUMS_*.txt`
3. Restaurar cada base: `pg_restore -U <usuario> -d <base> --no-owner --no-privileges <archivo>.dump`

Pensado, **sin probar** (hacerlo antes de la entrega):

- **Recuperación completa en una VM nueva:** `pg_dump` no incluye los roles del servidor (`rc_app`, etc.). Los crean los scripts de `infra/postgres` al iniciar una base vacía; después se restaura con `pg_restore` (sin `--no-privileges`, para recuperar los permisos).
- **Restaurar desde un snapshot del disco:** crear un disco desde el snapshot y adjuntarlo a una VM de prueba.

## 7. Límites y riesgos

- **Se pierden hasta 24 horas de datos** (el último respaldo diario). Para la demostración es aceptable; se anota como objetivo de punto de recuperación de 24 h.
- **El respaldo vive en la misma cuenta y proyecto.** Una cuenta comprometida o la suspensión de la prueba de GCP (29/12) los afectaría. No hay copia en AWS; se puede evaluar en la etapa 4.
- **MongoDB:** el respaldo pesa 2 KB porque aún no tiene datos; no se probó su restauración.
- El respaldo no lo vigila nadie: si falla, solo queda en el registro de systemd. La alerta puede entrar en la etapa 5.

## 8. Costo

Los 4 volcados pesan unos 5,5 MB por día; con 30 días de retención son unos 165 MB. Los snapshots (7 días de un disco con 7,5 GB usados) son del orden de unos pocos centavos de dólar al mes. Se confirma con la facturación en el cierre.

## 9. Qué queda de la etapa 7 (no se hizo)

> **Actualización del 22/12:** todo lo de esta lista se hizo, salvo la comprobación del día de la entrega. Ver [cierre.md](cierre.md).

- Reversión por etiqueta de imagen, y probarla.
- Tabla de costos con la facturación real de GCP y AWS.
- Confirmar que el clúster de GKE está apagado y que las URLs funcionan el día de la entrega.
- Probar la restauración del snapshot del disco y la de MongoDB con datos.

## 10. Secciones del informe que alimenta

Capítulos XI y XII (operación y recuperación), manual de despliegue y anexos, según el [análisis de etapas](../00-analisis-etapas.md).
