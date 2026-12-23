# Etapa 7 – Operación, recuperación, costos y cierre: plan (P7)

**Fecha:** 22/12/2026 · **Estado:** aprobado el 22/12 (D1 a D4 según lo propuesto; D5 la decide el grupo), en ejecución · **Entrega:** 24/12/2026 · **Fin de la prueba gratuita de GCP:** 29/12/2026
**Alimenta:** capítulos XI (11.1 y 11.2) y XII (12.1, 12.2 y 12.3) del informe, y el manual técnico y de despliegue.

## 1. Qué pide la guía

| Sección del informe | Qué hay que mostrar | Cómo se cubre |
|---|---|---|
| 12, Costos y decisiones | Estimación o registro de costos, recursos utilizados, límites y decisiones de optimización | O3 |
| 13, Operación y recuperación | Procedimiento de despliegue y actualización, respaldo, restauración y plan de reversión | O1, O2 y O4 |
| 6, Datos y almacenamiento | Política de respaldo y retención | Hecho: [respaldos.md](respaldos.md) |

## 2. Punto de partida (comprobado el 22/12)

| Elemento | Estado |
|---|---|
| Respaldo diario | Activo; hay archivos del 22/12 a las 08:30 UTC. El siguiente es el 23/12 a la misma hora |
| Restauración de PostgreSQL | Probada el 20/12: 3 bases, 0 diferencias |
| Snapshots de `rc-vm-prod` | 2 (21 y 22/12), diarios a las 08:00 UTC con retención de 7 días |
| MongoDB de producción | 1 solo documento en `notificaciones`: restaurarlo no demuestra mucho |
| Imágenes de la API en la VM | `v3.0.0-ed8ff77` y `v3.0.3-68462b4` |
| GKE | Sin clústeres |
| Costo de AWS en diciembre | US$0,004 de uso, cubierto por el crédito (quedan US$119,99) |
| Costo de GCP | Sin exportación a BigQuery: se toma de la consola |

## 3. Por qué la reversión no se prueba en producción

| Qué se revertiría | Qué pasaría |
|---|---|
| `api` a `v3.0.0-ed8ff77` | Vuelve el fallo S1 de la etapa 6: entrar en una cuenta sin contraseña |
| `web` a `v3.0.1-369c757` | **Cae la API pública.** El contenedor `web` es el Caddy que da HTTPS a `api.aurea.it.com`, y esa versión no tiene ese sitio en su configuración |

La reversión se prueba en una **copia aislada de la VM, creada desde un snapshot**. Una sola copia sirve para O1 y O2, y producción no se toca.

## 4. Tareas

### O1. Recuperación completa desde un snapshot

Se usa el snapshot automático del 22/12 (08:17 UTC). Se tomó unos 5 minutos antes de publicar la API `v3.0.3`: si no contiene esa imagen, O2 se hace con el snapshot del 23/12.

1. Crear el disco `rc-prueba-restauracion` desde el snapshot.
2. Crear la VM `rc-vm-prueba` (e2-medium) con ese disco, **aislada**:
   - sin IP externa: la red no tiene NAT, así que no sale a Internet y no puede enviar correos, llamar a Stripe ni pedir certificados;
   - sin cuenta de servicio: no puede escribir en los buckets ni leer Secret Manager;
   - solo con la etiqueta de red `rc-ssh`, para entrar por IAP.
3. Ajustar en la copia `docker-compose.nube.yml`: publica dos puertos en `10.10.0.2`, la IP interna de producción, que la copia no tendrá. Este paso debe quedar en el procedimiento de recuperación.
4. Levantar los servicios y comprobar **dentro de la copia**, con `curl --resolve` hacia `127.0.0.1`.

| Métrica | Cómo se mide | Criterio |
|---|---|---|
| R1. Tiempo de recuperación | Desde la orden de crear el disco hasta que `/up` responde 200 | Se informa; objetivo: menos de 60 min |
| R2. Integridad | Tablas y filas de las 3 bases en la copia frente a producción | Mismas tablas; cada diferencia de filas se explica por la actividad posterior al snapshot |
| R3. Funcionamiento | `/up`, un login demo y una consulta con sesión | Los tres responden 200 |

El pronóstico queda fuera: depende de Cloud Run, y la copia no tiene salida.

### O2. Reversión por etiqueta de imagen

En la misma copia, con las dos imágenes de la API ya guardadas en su disco:

1. Anotar la versión activa y comprobar `/up`.
2. Pasar `ETIQUETA_API` a `v3.0.0-ed8ff77`, recrear `api`, `queue` y `scheduler`, y ejecutar `kong reload`.
3. Comprobar la imagen activa, `/up` y un login. Medir el corte.
4. Volver a `v3.0.3-68462b4` y repetir las comprobaciones.

**Criterio:** los dos cambios terminan con `/up` en 200, y se informa el tiempo de corte de cada uno.

**Regla para producción:** no volver a `v3.0.0`. Hoy no hay una versión anterior segura de la API, así que un fallo se resuelve publicando una corrección. Si fuera inevitable volver, primero se bloquea `POST /auth/seleccionar-cuenta` en Kong. Hay que corregir el [cierre de la etapa 6](../etapa-6-pruebas-tecnicas/cierre.md) (sección 3) y el [P6](../etapa-6-pruebas-tecnicas/plan.md) (sección 10), que indican quitar `ETIQUETA_API` sin esta advertencia.

La reversión de la SPA (DNS hacia la VM) se documenta **sin probarla**.

### O2b. Restauración de MongoDB

En la copia, para no escribir en producción:

1. Insertar 500 notificaciones sintéticas en su MongoDB.
2. Hacer el volcado con el mismo `mongodump` de `respaldar.sh`.
3. Restaurarlo con `mongorestore` en un contenedor `mongo:7` aparte.
4. Restaurar también, en otro contenedor, el archivo real más reciente del bucket.

**Criterio:** mismo número de documentos y mismo resumen (hash) del contenido en origen y destino.

### O3. Tabla de costos

- **Periodo:** del 20/12 al último día con datos. La facturación llega con retraso, así que se anota la fecha de consulta.
- **GCP:** Facturación → Informes, filtrado por el proyecto y agrupado por servicio y por SKU, con y sin créditos. En soles, como factura la cuenta.
- **AWS:** Cost Explorer, por API.
- **Columnas:** recurso, plataforma, para qué se usa, costo registrado, proyección a 30 días y supuesto.
- La proyección se marca como **estimación**, separada de lo registrado.
- **Optimización (11.2):** e2-medium, Cloud Run a cero sin uso, clúster de GKE borrado el mismo día, retención de 7 y 30 días, y los 13 snapshots de `vm-cloud-web` (2,1 GB, de otra práctica) borrados el 22/12.

### O4. Procedimientos para el informe y el manual

`operacion.md`, en esta carpeta: publicar una versión, revertir, respaldar, restaurar y recuperar la VM completa. Cada procedimiento indica si se probó y cuándo.

### O5. Limpieza y verificación del día de entrega

- Borrar `rc-vm-prueba` y su disco, y comprobar que no queda nada de la prueba.
- El 24/12: GKE sin clústeres, URLs respondiendo, contenedores sanos y respaldo del día presente.
- Escribir `cierre.md` y actualizar el README y `continuar-sesion.md`.

### Avance

| Tarea | Estado |
|---|---|
| D4 | Hecha el 22/12: regla `rc-permitir-gke-a-datos` borrada |
| O1 | Hecha el 22/12: 2 min 25 s hasta `/up` en 200; R2 y R3 cumplidos ([evidencia](evidencias/restauracion-snapshot.txt)) |
| O2b | Hecha con 500 avisos sintéticos ([evidencia](evidencias/restauracion-mongo.txt)); falta repetir el archivo real con el respaldo del 23/12, porque el del 22/12 no tenía avisos |
| O2 | Pendiente para el 23/12: el snapshot del 22/12 no trae la imagen `v3.0.3` |
| O3 | Datos preliminares de GCP al 22/12 ([por servicio](evidencias/costos-gcp-por-servicio.csv), [por SKU](evidencias/costos-gcp-por-sku.csv)): S/ 16,40 de uso, cubierto por el crédito. **S/ 8,74 son de Áurea** y S/ 7,66 son ajenos: S/ 7,63 de una práctica del curso hecha el 21/12 en el mismo proyecto (Bigtable, Spanner, Cloud SQL y la VM `vm1`, ya borrados; confirmado por el grupo) y S/ 0,03 de los snapshots antiguos. Se vuelve a descargar el 23/12 |
| O4, O5 y D3 | Pendientes |

La copia del 22/12 se borró al terminar.

## 5. Orden

| Cuándo | Qué | ¿Toca producción? |
|---|---|---|
| 22/12 (noche) | D4, O1 y O2b; O2 si el snapshot trae las dos imágenes | Solo lectura, para comparar; D4 borra una regla sin uso |
| 23/12 | Lo que falte de O1, O2 y O2b | Solo lectura, para comparar |
| 23/12, en paralelo | Capturas de costos (grupo) y consulta de AWS | No |
| 23/12, al terminar | Borrar la copia, O3 y O4 | No |
| 24/12 | O5 y cierre | Solo lectura |

**Parada:** si la copia muestra salida a Internet, o si producción deja de responder, se apaga la copia y se revisa.

## 6. Recursos y costo

| Recurso | Duración | Costo |
|---|---|---|
| Disco `rc-prueba-restauracion` (30 GB, pd-balanced) | Unas horas | Estimado: menos de US$1 en total, cubierto por el crédito |
| VM `rc-vm-prueba` (e2-medium) | Unas horas | Incluido en lo anterior |

La copia contiene los datos y los secretos de producción. Por eso no tiene acceso público y se borra el mismo día.

## 7. Evidencias

En `evidencias/`: `restauracion-snapshot.txt`, `reversion-etiqueta.txt`, `restauracion-mongo.txt` (con la fecha dentro), `costos-aws.txt` y `verificacion-entrega-2026-12-24.txt`. Sin contraseñas, tokens ni correos.

| Captura (la toma el grupo) | Qué debe verse |
|---|---|
| `captura-ope-01-snapshots.png` | Lista de snapshots de `rc-vm-prod` |
| `captura-ope-02-vm-restaurada.png` | `rc-vm-prod` y `rc-vm-prueba` en la lista de VMs (avisaré el momento) |
| `captura-ope-03-bucket-respaldos.png` | Carpetas por fecha en el bucket de respaldos |
| `captura-cos-01-gcp-por-servicio.png` | Informe de GCP por servicio, desde el 20/12, sin el identificador de la cuenta de facturación |
| `captura-cos-02-gcp-por-sku.png` | El mismo informe por SKU |
| `captura-cos-03-aws.png` | Costos de AWS en diciembre, sin el número de cuenta |

## 8. Qué no se podrá afirmar

- Que la reversión se probó en producción: se prueba en una copia. En producción solo se hizo la publicación del 22/12, con un corte de unos 75 s.
- Recuperación ante la pérdida del proyecto o de la región: los snapshots y los respaldos están en el mismo proyecto y región.
- Un costo mensual real: solo hay unos días de uso.
- Una pérdida de datos menor de 24 horas: el respaldo es diario.

## 9. Decisiones que se piden

| # | Decisión | Propuesta |
|---|---|---|
| D1 | Crear la copia aislada `rc-vm-prueba` con su disco, y borrarla el mismo día | **Sí** |
| D2 | Probar la reversión en la copia y no en producción | **Sí** (sección 3) |
| D3 | Guardar una copia de los respaldos fuera de GCP antes del 29/12 | **Sí**, en el equipo del propietario y fuera del repositorio |
| D4 | Borrar la regla `rc-permitir-gke-a-datos`, que quedó del laboratorio y ya no tiene clúster | **Sí:** cierra un acceso sin uso a la base del pronóstico y a ms-analítica |
| D5 | Qué hacer con GCP al terminar la prueba el 29/12: pasar a pago o dejar que se detenga | **La decide el grupo.** Depende de si el docente revisará las URLs después de esa fecha |
