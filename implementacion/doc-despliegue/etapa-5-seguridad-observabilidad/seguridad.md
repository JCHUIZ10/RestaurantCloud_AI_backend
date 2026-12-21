# Seguridad de la solución en la nube (guía, sección 9)

**Fecha de la revisión:** 20/12/2026 · **Proyecto GCP:** `eloquent-optics-510915-b3` · **Evidencia en bruto:** [`evidencias/seguridad-estado-2026-12-20.txt`](evidencias/seguridad-estado-2026-12-20.txt) (solo lectura, sin secretos).

Este documento es la base de la sección 9 del informe. Distingue lo que **ya está aplicado y comprobado** de lo que **se corrige en esta etapa** (bloque B, aún sin ejecutar al momento de escribir) y de lo que **se justifica** como decisión.

## 1. Matriz de controles

| # | Control (guía 9) | Estado | Cómo está aplicado | Evidencia |
|---|---|---|---|---|
| S1 | Permisos mínimos por cuenta de servicio | Cumple | Una cuenta por función: `rc-vm-prod` (leer imágenes, escribir logs y métricas), `rc-pronostico` (leer el bucket de modelos y 3 secretos), `rc-gke-lab` (igual que la VM, solo para el laboratorio) | Secciones «IAM del proyecto» y «Cuentas de servicio» |
| S2 | Sin llaves descargables | Cumple | Las 3 cuentas no tienen claves administradas por el usuario. La VM, Cloud Run y GKE usan la identidad adjunta (Workload Identity en GKE) | Secciones «Claves de …» (vacías) |
| S3 | Secretos fuera del código y de las imágenes | Cumple en Cloud Run y GKE | Secret Manager con 3 secretos; solo `rc-pronostico` tiene `secretAccessor`. En GKE el Secret se creó de forma imperativa y no está versionado | «Secretos» e «IAM del secreto …» |
| S4 | Secretos de la VM | Se justifica | Los secretos de la VM viven en `/opt/restaurantcloud/.env` (permisos 600, solo root y el propietario). Moverlos a Secret Manager exigiría cambiar el arranque de Compose; se acepta porque el acceso a la VM es solo por IAP con OS Login | Auditoría 20/12 |
| S5 | Respaldos con acceso restringido | Cumple, con matiz | Bucket `…-respaldos`: `objectCreator` y `objectViewer` solo para `rc-vm-prod`, acceso uniforme, retención de 30 días. El matiz es H1 (abajo) | «IAM del bucket …-respaldos» |
| S6 | Red cerrada | Cumple | Solo 80/443 públicos. Las bases (Postgres, Mongo, Redis, MinIO) no se publican. `5434` y `8001` están en la IP interna de la VM y solo las reglas `rc-permitir-run-a-datos` y `rc-permitir-gke-a-datos` las alcanzan, con registro activado | «Reglas de firewall» |
| S7 | Acceso administrativo | Cumple | SSH solo desde el rango de IAP (`35.235.240.0/20`) con OS Login; las reglas por defecto `default-allow-ssh/rdp` están deshabilitadas | «Reglas de firewall», metadato `enable-oslogin` |
| S8 | Endurecimiento de la VM | Cumple | Shielded VM: arranque seguro, vTPM y monitoreo de integridad | «VM: cuenta de servicio, Shielded VM» |
| S9 | HTTPS | Cumple | Caddy con certificado de Let's Encrypt; HTTP redirige a HTTPS (308) | Comprobado en la etapa 3 |
| S10 | Protección de la API | Cumple | Kong: límite global de 1 200 peticiones/min; el login se bloquea con 429 tras 3 fallos (prueba: 401, 401, 401, 429…). Cada petición lleva `X-Request-Id`. Aislamiento por empresa con RLS en PostgreSQL | Pruebas del 20/12 |
| S11 | Datos sensibles | Cumple | Contraseñas con hash; el código de recuperación no se escribe en logs (CU-AUTH-02); claves de Stripe solo en `.env`; el registro del propietario exige consentimiento activo (ver sección 4) | Código y pruebas de las etapas 3 |
| S12 | Cabeceras de seguridad web | Cumple desde 20/12 | HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy y Permissions-Policy en el `Caddyfile`; imagen `web:v3.0.1-369c757`. Sin CSP (Stripe y fuentes externas) | [cabeceras-seguridad-2026-12-20.txt](evidencias/cabeceras-seguridad-2026-12-20.txt) |
| S13 | Registro de auditoría | Parcial | Admin Activity siempre activo; Data Access no configurado (H5) | «Política de auditoría» (`null`) |

## 2. Hallazgos y qué se hace con cada uno

| Id | Hallazgo | Riesgo | Acción | Estado |
|---|---|---|---|---|
| H1 | La cuenta predeterminada de Compute y la de App Engine tienen `roles/editor`; ningún recurso las usa. Los buckets de respaldos y modelos heredan permisos de `projectEditor` (roles *legacy*), así que esas cuentas podrían leer o borrar respaldos | Medio: permisos amplios sin uso | Quitar `roles/editor` a ambas (reversible con `add-iam-policy-binding`) | **Hecho 20/12**: Editor quitado a ambas, sistema sano ([evidencia](evidencias/quitar-editor-2026-12-20.txt)) |
| H2 | Sin HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | Bajo-medio | Cabeceras en el Caddyfile y nueva imagen `web` con nueva etiqueta | **Hecho 20/12**: desplegada `web:v3.0.1-369c757`; `/`, `/login`, `/up` y la API responden 200. Queda `X-Powered-By: PHP` en las respuestas de la API (bajo) |
| H3 | Un solo miembro en el proyecto (el propietario) | Operativo: el resto del grupo no puede ver la consola | Dar rol de lectura (visor) a los integrantes | Faltan los correos |
| H4 | No se puede comprobar desde la CLI si la cuenta propietaria tiene verificación en dos pasos | Alto si no la tiene | Que el propietario la confirme (captura opcional) | Pendiente del usuario |
| H5 | Los registros de acceso a datos no están configurados | Bajo en este alcance | Se documenta; se activarían en un proyecto productivo | Se justifica |
| H6 | Secretos de la VM en `.env` | Bajo (ver S4) | Se justifica | Se justifica |
| H7 | El puerto 5355 (LLMNR) escucha en todas las interfaces de la VM | Bajo: el firewall lo bloquea | Se documenta | Se justifica |
| H8 | Claves de prueba de Stripe y contraseñas de demostración públicas | Aceptado para la demostración | Cambiarlas antes de una operación real | Decisión del grupo |
| H9 | Existe la verificación «practica03 tiempo de actividad» ajena a este proyecto | Ninguno | No se toca | Sin cambios |

Hallazgo adicional de esta revisión: existen dos buckets de App Engine (`eloquent-optics-510915-b3.appspot.com` y `staging.…`, región US, sin acceso uniforme). No contienen datos de la solución y la aplicación de App Engine no tiene nada desplegado. Se revisa su contenido antes de decidir si se eliminan.

## 3. Cómo se comprueba cada control (para la defensa)

- IAM: consola → IAM y administración → IAM (captura `captura-seg-01-iam-proyecto.png`) y Cuentas de servicio (`captura-seg-02-cuentas-de-servicio.png`).
- Secretos: Secret Manager → pestaña Permisos de un secreto (`captura-seg-03-secretos.png`).
- Firewall: VPC → Reglas de firewall (`captura-seg-04-firewall.png`).
- Auditoría: Logging → Explorador de registros, filtro `logName:"cloudaudit.googleapis.com%2Factivity"` (`captura-seg-05-auditoria.png`).
- Cabeceras: `curl -sI https://app.aurea.it.com` o las herramientas del navegador (`captura-seg-06-cabeceras-https.png`), después del bloque B.

## 4. Datos personales (Ley N.° 29733)

Lo que sí se puede afirmar con el código revisado:
- El paso 2 del registro del propietario ([Paso2DatosEmpresa.tsx](../../../restaurantcloud/apps/web/src/modules/propietario/components/registro/Paso2DatosEmpresa.tsx)) parte con la casilla **sin marcar**, exige consentimiento activo y enlaza los términos y la política de privacidad conforme a la Ley N.° 29733.
- La consulta pública del comprobante muestra una nota de privacidad y solo se hace con el código único del comprobante.
- Los datos personales se guardan en bases que no están expuestas a Internet, con aislamiento por empresa (RLS), tráfico cifrado (HTTPS) y respaldos en un bucket restringido.

Lo que **no** se afirma: no se ha verificado el texto legal de la política de privacidad ni el registro del banco de datos ante la autoridad. El informe debe decir que se aplicaron medidas técnicas alineadas con la ley, no que existe una certificación o un cumplimiento completo.

## 5. Pendiente de esta etapa

Bloque B (H1, H2, H3, H4) y las capturas de la sección 3; al ejecutarlos se actualiza la columna «Estado» de las tablas.
