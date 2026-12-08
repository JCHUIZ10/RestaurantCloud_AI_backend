# Gestión de archivos con MinIO

> Documento único de referencia sobre cómo RestaurantCloud almacena y entrega archivos. Describe lo que existe en el código y marca explícitamente lo pendiente. Reemplaza a `ESTRATEGIA_ARCHIVOS_MINIO.md` y `GUIA_PREVENCION_ERRORES_MINIO.md`.

## 1. Arquitectura

MinIO es el almacén de objetos (compatible con S3). Laravel lo usa mediante el disco `s3` de Flysystem, definido en `apps/api/config/filesystems.php`.

| Pieza | Responsabilidad |
|---|---|
| PostgreSQL (tabla `archivo`) | Metadatos, relación con la entidad, estado, hash y aislamiento por tenant (RLS). |
| MinIO | Contenido binario: fotos de catálogo, PDF de comprobantes, Reporte Z, recibos. |
| Laravel | Autoriza cada acceso y entrega los privados por *streaming*. Nunca expone credenciales ni listados del bucket. |

`storage/app` no es repositorio de negocio: solo sirve para temporales durante una generación.

Un único bucket (`restaurantcloud`, variable `MINIO_DEFAULT_BUCKET`) separa el contenido por prefijo. El servicio `minio-init` del `docker-compose` crea el bucket y abre lectura anónima **solo** sobre `catalogo/`.

### Cuándo se persiste un archivo

| Situación | Estrategia |
|---|---|
| Documento oficial o evidencia que debe conservarse (comprobante, Reporte Z, recibo) | Guardar en MinIO y registrar en `archivo`. |
| Exportación puntual reproducible desde datos actuales (reposición, ventas, anulaciones) | *Streaming* HTTP; no se guarda. |
| Imagen visible en la carta pública | Prefijo `catalogo/`, lectura pública por URL directa. |
| Exportación pesada, programada o con historial; ZIP de portabilidad | Cola + MinIO temporal con `expira_at`. **Pendiente** (§7). |

## 2. Estado por caso de uso

| Caso de uso | Archivo | Estado |
|---|---|---|
| `CU-ADMIN-04` / `CU-CLIENTE-01` | Foto de producto (catálogo) | Implementado. |
| `CU-CAJA-03` / `CU-CAJA-04` | PDF de boleta, factura, nota de venta y nota de crédito | Implementado (PDF). **XML fiscal pendiente.** |
| `CU-CAJA-05` | PDF del Reporte Z | Implementado. |
| `CU-CLIENTE-02` | Descarga pública del PDF por token QR | Implementado. |
| `CU-PROP-01` / `CU-PROP-02` | Recibo PDF de suscripción | Implementado. |
| `CU-ADMIN-07`, `CU-ADMIN-13`, `CU-ADMIN-14`, `CU-PROP-07` | Reportes y exportaciones | *Streaming*, sin persistir. |
| `CU-ADMIN-11` | Foto o comprobante escaneado de incidente | No implementado. |
| `CU-ADMIN-14` | Comprobante de gasto adjunto | No implementado. |
| `CU-SAAS-02` | ZIP de portabilidad | No implementado. |

## 3. Claves de objeto

```text
tenants/{empresa}/manifest.json
tenants/{empresa}/locales/{local}/manifest.json

catalogo/empresas/{empresa}/locales/{local}/productos/{producto}/{archivo}.webp
catalogo/empresas/{empresa}/locales/{local}/productos/{producto}/{archivo}_thumb.webp

privado/empresas/{empresa}/locales/{local}/comprobantes/{comprobante}/{archivo}.pdf
privado/empresas/{empresa}/locales/{local}/reportes-z/{caja}/{archivo}.pdf
privado/empresas/{empresa}/suscripcion/recibos/{pago}/{archivo}.pdf
privado/empresas/{empresa}/portabilidad/{solicitud}/{archivo}.zip            (reservado)
privado/empresas/{empresa}/temporales/exportaciones/{exportacion}/{archivo}.{ext}   (reservado)
```

Todas se generan con los métodos `generarKey*` de `TenantStorageService` (`app/Domains/Archivos/Services/`). Reglas:

- Nombres e identificadores son UUID. Nunca se usa el nombre original del usuario ni datos personales (DNI, RUC, correo, teléfono) en la clave.
- No se sobrescriben documentos oficiales. Una regeneración crea un objeto nuevo. Una nota de crédito es otro comprobante con otro archivo; el original no se toca.
- `catalogo/` y `privado/` tienen políticas distintas. Lo privado jamás es público por bucket ni por URL permanente.
- Los manifiestos (`tenants/.../manifest.json`) se crean con `scripts/init_minio_tenant.sh|.bat` y certifican el alta de almacenamiento. Se registran en `archivo` como `tenant_manifest` y `local_manifest`.

## 4. Metadatos: tabla `archivo`

Campos: `id`, `empresa_id`, `local_id` (nullable), `bucket`, `object_key`, `nombre_original`, `mime_type`, `tamanio_bytes`, `sha256`, `visibilidad` (`catalogo` o `privado`), `entidad_tipo`, `entidad_id`, `estado` (`disponible`, `eliminado`, etc.), `creado_por`, `created_at`, `deleted_at`. `expira_at` existe para temporales, pero ningún proceso lo usa todavía.

`entidad_tipo` en uso: `producto`, `producto_miniatura`, `comprobante_pdf`, `caja_cierre` (Reporte Z), `recibo_suscripcion`, `tenant_manifest`, `local_manifest`.

**Aislamiento.** La política RLS `p_archivo_tenant` (`04_rls_security.sql`) deja ver una fila solo si: es admin SaaS; pertenece a la empresa y local del contexto; es de visibilidad `catalogo`; o es acceso público con `app.public_access` y `app.public_token_qr`. Una consulta `Archivo::find()` sobre un archivo de otra empresa no devuelve fila. La autorización nunca depende de que alguien conozca un `object_key`.

## 5. Flujos

### 5.1 Fotos de producto (`CU-ADMIN-04`)

`TenantStorageService::guardarFotoProducto()`:

1. Determina el tipo por el **contenido real** del archivo (JPEG, PNG o WebP), no por la extensión.
2. Con GD disponible, re-codifica a WebP (sin EXIF, lado máximo acotado) y genera miniatura `_thumb.webp`. Sin GD guarda el original y deja un aviso en el log.
3. Sube el objeto con `Cache-Control: public, max-age=31536000, immutable`.
4. Registra los metadatos (`visibilidad = catalogo`, con `sha256`).
5. Si cualquier paso falla, borra de MinIO lo ya subido (compensación).

La URL pública se resuelve con `resolverUrlCatalogo()`. Una clave que ya es URL absoluta (semillas) pasa sin cambios. `eliminarArchivoPorKey()` solo actúa sobre claves `catalogo/empresas/{empresa}/...` de la propia empresa.

### 5.2 Documentos oficiales (comprobante, Reporte Z, recibo)

1. La transacción de negocio registra el comprobante o cierre y un evento Outbox.
2. El scheduler despacha el evento a la cola Redis. Un job idempotente y con tope de intentos genera el PDF.
3. El PDF se guarda con una clave nueva y `ContentType` explícito. Si MinIO no confirma la escritura, el documento no se marca disponible.
4. Se registra en `archivo` con `sha256` y `estado = disponible`. Si el insert falla, se borra el objeto subido.

Servicios: `ComprobanteDigitalService`, `ReporteZDigitalService`, `ReciboSuscripcionService`. Antes de generar, cada uno busca un archivo `disponible` existente y lo reutiliza, por lo que un reintento no duplica ni sobrescribe.

### 5.3 Descarga privada

Siempre mediada por Laravel, nunca con URL firmada hacia el navegador:

- Autenticación y rol, aislamiento por RLS y respuesta en *streaming* (`CajaController` para el Reporte Z, `SuscripcionController` para recibos).
- Cabeceras `Content-Type`, `Content-Length`, `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`.
- Para leer el objeto se usa el cliente S3 nativo (`getClient()->getObject`) y se emite por bloques de 1 MiB. El `readStream()` de Flysystem devolvió `false` con objetos existentes; queda solo como alternativa para discos de prueba.
- Si el almacenamiento no responde, se contesta `503 DOCUMENTO_NO_ACCESIBLE` antes de enviar cabeceras.

**Por qué no URL firmada:** Laravel firma con `AWS_ENDPOINT=http://minio:9000`, un host que el navegador no resuelve (`ERR_NAME_NOT_RESOLVED`). Si se reescribe el host, la firma SigV4 deja de coincidir (`403 SignatureDoesNotMatch`). Además obligaría a publicar los puertos de MinIO. Streaming evita las tres cosas y audita cada descarga.

### 5.4 Descarga pública por QR (`CU-CLIENTE-02`)

- Ruta `/c/{token}` y API pública del comprobante (`ComprobantePublicoController`). Recibe el `token_qr`, nunca un `object_key`.
- El token debe ser un UUID válido. Hay rate limit.
- La página renderiza la representación del comprobante desde PostgreSQL de inmediato. El PDF se descarga por *streaming* desde Laravel.
- Mientras el PDF se genera, responde `409 DOCUMENTO_AUN_NO_DISPONIBLE` y la página se actualiza sola. Estados expuestos en `documento_digital.estado`: `generando`, `disponible`, `error`. Si la cola agotó los reintentos, avisa del fallo.

### 5.5 Exportaciones y reportes normales

Se generan y transmiten en la misma respuesta (`ReposicionExportacionService`, `AnulacionExportacionService`). No crean registro en `archivo`.

## 6. Seguridad y prevención de errores

Reglas verificables para cualquier endpoint que toque archivos:

| Regla | Motivo |
|---|---|
| Privados solo por *streaming* de Laravel; puertos 9000/9001 cerrados al exterior. | Ver §5.3. En producción la consola 9001 queda en `127.0.0.1` (acceso por túnel SSH). |
| Clave de objeto con UUID; nunca el nombre original. | Evita *path traversal* y filtrar datos personales. |
| Validar MIME real (magic bytes) y tamaño máximo; rechazar con `422`. | La extensión y el `Content-Type` del cliente son falsificables. |
| Subir primero, registrar metadatos en transacción, y borrar el objeto si el registro falla. | Evita objetos huérfanos en MinIO. |
| Registrar `empresa_id` y `local_id` en cada `archivo`. | Sin ellos RLS no aísla. |
| No generar el documento dentro de la petición de cobro. | Un PDF lento bloquearía el POS. Va por Outbox y cola. |
| Reintentos idempotentes: buscar un `disponible` antes de generar. | Un reintento no debe duplicar ni sobrescribir un documento oficial. |
| Leer por *stream*, no con `Storage::get()` para archivos grandes. | Evita agotar `memory_limit` en Octane. Los manifiestos pequeños sí se leen con `get`. |
| Guardar `sha256` de cada documento. | Auditoría de integridad. |

Limpieza implementada: `archivos:purgar-catalogo-huerfano` (programado en `routes/console.php`) borra fotos de catálogo sin producto asociado tras un periodo de gracia y depura las eliminadas hace más de N días. Admite `--dry-run`.

## 7. Configuración por entorno

| Laravel se ejecuta | `AWS_ENDPOINT` |
|---|---|
| Dentro de `docker-compose` (caso normal) | `http://minio:9000` |
| En el host (`php artisan serve`) con MinIO en Docker | `http://localhost:9000` |

- `AWS_USE_PATH_STYLE_ENDPOINT=true` es obligatorio para MinIO.
- `AWS_URL` es la base pública de las fotos de catálogo (`http://localhost:9000/restaurantcloud` en local; `${SITIO}/restaurantcloud` en producción, servido por Caddy).
- Consola de MinIO: `http://localhost:9001`.
- Las credenciales viven solo en `.env` no versionados (`scripts/generar-env.*`). Nunca van en frontend, repositorio ni logs.
- Cada desarrollador tiene su MinIO y su volumen `minio_data`. El volumen sobrevive a recrear contenedores, pero **no es un respaldo**.

## 8. Deuda y pendientes

Para priorizar:

1. **Credenciales root en la aplicación.** La API usa `MINIO_ROOT_USER` y `MINIO_ROOT_PASSWORD` como `AWS_ACCESS_KEY_ID` y `AWS_SECRET_ACCESS_KEY`, en `docker-compose.yml` y `docker-compose.prod.yml`. Debe usarse un usuario de servicio con política mínima sobre el bucket.
2. **Política RLS pública desalineada.** La rama pública de `p_archivo_tenant` filtra `entidad_tipo = 'comprobante'`, pero los PDF se guardan como `comprobante_pdf`. Hay que verificar con una prueba de acceso por token si esa rama llega a aplicar; si no, corregir el valor.
3. **`generarUrlDescargaTemporal()`** (URL firmada) sigue en `TenantStorageService` y tiene una prueba, pero ningún flujo la usa y contradice §5.3. Retirarla o documentarla como no apta para navegador.
4. **Sin `ArchivoPolicy`.** El control de rol y local en descargas se resuelve en cada controlador y por RLS, no en una política única.
5. **`expira_at` sin purga.** No existe comando que borre archivos expirados ni estado `expirado`. Requisito previo para `CU-SAAS-02` (ZIP con vigencia de 30 días según la Ley 29733) y para exportaciones temporales.
6. **XML fiscal** de `CU-CAJA-03` y `CU-CAJA-04`, y reproceso administrativo de generaciones fallidas.
7. **Evidencias de incidentes (`CU-ADMIN-11`)**: JPG o PNG, máximo 5 MB, privado. Al implementarlas, validar con `mimes` y `max:5120` y responder `422`.
8. **Antivirus o análisis** de adjuntos subidos por usuarios, antes de producción.
9. **Versionado y retención** del bucket para documentos fiscales y Reporte Z, tras validar el requisito legal.
10. **Respaldos cifrados y periódicos de PostgreSQL y MinIO** fuera de la VPS, con prueba de restauración coherente entre objetos y metadatos.
11. **Auditoría de acceso** a descargas privadas, donde corresponda.

## 9. Criterios de aceptación vigentes

- Un usuario no lee ni descarga archivos de otra empresa o local.
- Un archivo privado no tiene URL permanente accesible sin autorización.
- Una subida inválida o fallida no deja objetos huérfanos en MinIO.
- Un comprobante o Reporte Z emitido nunca se sobrescribe.
- Eliminar lógicamente una entidad no borra su archivo sin una tarea y auditoría explícitas.
- Recrear contenedores conserva el volumen de MinIO. Una restauración recupera objetos y metadatos de forma coherente.
