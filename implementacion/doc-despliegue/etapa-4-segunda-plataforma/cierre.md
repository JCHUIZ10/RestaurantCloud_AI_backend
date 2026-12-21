# Cierre de la etapa 4 — Segunda plataforma (AWS)

**Estado:** ejecutada y cerrada el 21/12/2026, con pendientes del grupo (capturas y pruebas de navegador) · **Rama:** `betta`
**Plan:** [plan.md](plan.md) (P4, aprobado el 21/12/2026) · **Acuerdo:** A-07 en [acuerdos.md](../etapa-0-preparacion/acuerdos.md)
**Ejecutó:** Claude Code, con el grupo en la consola de AWS y en Namecheap.

## 1. Resultado

La aplicación web (SPA de React) se sirve desde **AWS** en `https://app.aurea.it.com`. La API, los microservicios, la IA, los datos y los archivos siguen en **GCP**, detrás de `https://api.aurea.it.com`. El navegador baja la SPA desde CloudFront y esta llama a la API en GCP por HTTPS con JWT y CORS.

| Componente | Plataforma | Servicio | Nombre |
|---|---|---|---|
| SPA (HTML, JS, CSS) | **AWS** | S3 (`us-east-2`, privado) + CloudFront (OAC, 403 y 404 → `index.html`) | `app.aurea.it.com` |
| Certificado de la SPA | **AWS** | ACM (`us-east-1`) | `app.aurea.it.com` |
| API, Kong, microservicios, bases de datos, archivos (MinIO) | GCP | VM `rc-vm-prod` (Caddy) | `api.aurea.it.com` |
| IA (ms-pronóstico) | GCP | Cloud Run | — |

En el informe se declara como «**despliegue en dos plataformas con componentes funcionales comunicados**» (guía 4.3), no como multicloud activo-activo.

## 2. Qué se hizo y en qué se apartó del plan

| Bloque | Hecho | Desvío |
|---|---|---|
| Previo (etapa 0) | AWS CLI v2, cuenta, usuario `rc-admin`, presupuesto `aurea-presupuesto-mensual` (US$5) | Se hicieron **antes de tener el plan P4 aprobado**; se registraron después. Reconocido en el plan |
| A | Certificado de `app.aurea.it.com` emitido (validación por CNAME en Namecheap) | El primero se pidió para `www.` por error; se borró y se pidió de nuevo |
| B | Código: `ARG VITE_API_URL`, sitio `{$SITIO_API}` en Caddy, `publicar-spa.sh` | Se quitó del script la clave de Stripe: la entrega la API (`stripe_public_key`) y no se compila |
| C | Imagen `web:v3.0.2-1c3d2ba` desplegada en la VM; `api.aurea.it.com` con certificado de Caddy | Sin desvío. Se corrigió además la codificación de los acentos del compose de la VM |
| D | OAC, política de cabeceras propia, distribución de CloudFront, política del bucket, SPA publicada (95 objetos, 6,0 MiB) | La invalidación falló una vez por la conversión de rutas de Git Bash; se corrigió el script |
| E | Alias y certificado en CloudFront, cambio de DNS (`app` pasa de `A` a `CNAME`), CORS de Kong solo con `app.` | Se corrigieron los chequeos de disponibilidad de la etapa 5 (ver 4) |
| F | **No aplica:** los archivos siguen en MinIO | Decisión A-07 |
| G | Cierre y evidencias (este documento). **Se deja el sitio `app.` en Caddy como respaldo**, no se quita | Decisión del grupo del 21/12/2026 |

**Cambio de región (hallazgo):** la cuenta de AWS pertenece a una organización con una política que **limita las regiones**. `s3:CreateBucket` se rechazó en `us-east-1` y `sa-east-1`, y se aceptó en `us-east-2`. Por eso S3 quedó en Ohio y no en São Paulo (A-04, reemplazado por A-07). Evidencia: [region-scp-2026-12-21.txt](evidencias/region-scp-2026-12-21.txt).

## 3. Cambios en producción (GCP) y cómo deshacerlos

| Cambio | Cuándo | Cómo se revierte |
|---|---|---|
| Imagen `web` `v3.0.1-369c757` → `v3.0.2-1c3d2ba`; compose y `.env` con `SITIO_API` y `ETIQUETA_WEB` | 06:23 UTC | `ETIQUETA_WEB=v3.0.1-369c757`, restaurar `~/prod.bak-c`, recrear `web` |
| `KONG_CORS_ORIGENES` (con y sin el dominio de pruebas `cloudfront.net`) | 06:32 y 06:45 UTC | Copias `~/env.bak-d` y `~/env.bak-e` |
| DNS en Namecheap: `A api`, `CNAME` de validación de ACM, `app` de `A` a `CNAME` | 21/12 | Borrar el `CNAME` de `app` y crear el `A` → `34.176.79.211` (TTL 300 s). La VM sigue sirviendo `app.` |

**Respaldo en caliente:** el contenedor `web` de la VM conserva la SPA y el sitio `app.` en Caddy, así que volver atrás es un cambio de DNS y no un despliegue. Efecto conocido: Caddy intentará renovar el certificado de `app.` y fallará mientras el DNS apunte a CloudFront. El certificado actual dura unos 90 días, así que no afecta a la entrega.

## 4. Observabilidad corregida

Con la SPA en CloudFront, `app.aurea.it.com/up` y `/api/v1/health` responden 200 con el HTML de la SPA. Los chequeos de la etapa 5 habrían dado verde falso. Se reemplazaron por `Aurea API /up` y `Aurea API /api/v1/health` (en `api.`) y `Aurea SPA en CloudFront (/)` (con comprobación de `id="root"`). La alerta **A1** pasó a «API o VM caída» y se creó la **A5** «SPA caída». Definiciones en `restaurantcloud/infra/monitoring/alertas/`. **A1 y A5 no se dispararon en pruebas**; solo A2 se disparó de verdad (etapa 5).

## 5. Evidencias

| Archivo | Qué muestra |
|---|---|
| [region-scp-2026-12-21.txt](evidencias/region-scp-2026-12-21.txt) | Las pruebas de creación de bucket por región y el rechazo de la política de la organización |
| [estado-aws-2026-12-21.txt](evidencias/estado-aws-2026-12-21.txt) | Distribución, errores 403 y 404, certificado `ISSUED`, bucket privado y su política, 95 objetos, presupuesto, cabeceras de `app.` y 403 en la lectura directa del bucket |

### Capturas (las toma el grupo; pendientes)

| Archivo | Qué debe mostrar |
|---|---|
| `captura-aws-01-presupuesto.png` | Presupuesto `aurea-presupuesto-mensual` con sus dos alertas |
| `captura-aws-02-bucket-privado.png` | Bucket con el acceso público bloqueado y la política de solo CloudFront |
| `captura-aws-03-certificado-emitido.png` | Certificado de `app.aurea.it.com` en `Issued` |
| `captura-aws-04-cloudfront.png` | Distribución `Deployed`, alias, origen con OAC y páginas de error |
| `captura-aws-05-dns-namecheap.png` | `A` de `api`, `CNAME` de `app` y `CNAME` de validación |
| `captura-aws-06-spa-desde-cloudfront.png` | El navegador en `app.aurea.it.com` con las herramientas de desarrollo: `x-cache` de CloudFront y llamadas a `api.` |

Antes de guardarlas se tapan el número de cuenta de AWS donde no haga falta y el correo del propietario.

## 6. Recursos en AWS y costo

| Recurso | Costo esperado |
|---|---|
| S3 `aurea-spa-353728888838-us-east-2` (6,0 MiB) | Centavos al mes |
| CloudFront `E2T90SO9JTQYNZ` | Dentro del nivel gratuito |
| ACM público, OAC, política de cabeceras | Gratis |
| Presupuesto `aurea-presupuesto-mensual` (US$5) | Gratis; gasto actual US$0,00 |

La cuenta es del plan gratuito (US$120 de crédito, hasta 6 meses). Si se quiere salir de las restricciones de región, hay que pasar al plan de pago desde la consola; los créditos se conservan.

## 7. Secciones del informe que alimenta

2.2.9 (multicloud y dos plataformas), 4.7 (datos y almacenamiento), 5.1 (arquitectura final), 7.6 (despliegue en dos plataformas), 9.5 (cabeceras de seguridad y HTTPS en ambas plataformas), 11.1 (costos) y Limitaciones y Trabajo futuro.

## 8. Lo que no se afirma

- **No es multicloud con alta disponibilidad.** Si cae GCP, la SPA carga pero no opera. Si cae AWS, la API sigue viva pero no hay interfaz. Son dos puntos de falla.
- **No se midió todavía el efecto de servir la SPA desde otro origen** (tiempo de carga desde Lima y costo del preflight CORS). Se mide en la etapa 6. Lo único registrado es que el preflight se cachea una hora (`Access-Control-Max-Age: 3600`).
- **La prueba de punta a punta en un navegador no la hizo Claude.** Se verificó con `curl` (código, cabeceras, CORS, login, SSE), no con la interfaz.
- **Los archivos de los usuarios (logos, comprobantes) siguen en MinIO dentro de GCP**, no en S3. Pasarlos es trabajo futuro (A-07).
- **No se probó una alerta de A1 ni de A5.**

## 9. Pendiente

| Qué | Quién |
|---|---|
| Tomar las capturas `captura-aws-01` a `06` | Grupo |
| Probar la interfaz completa en `app.aurea.it.com` (login, pago de prueba de Stripe, reportes, notificaciones, imágenes del catálogo) | Equipo de pruebas del grupo |
| Revisar por qué `/auth/me` devolvió 401 con el token del login demo (las demás rutas autenticadas respondieron bien) | Equipo de pruebas |
| Activar la verificación en dos pasos (MFA) del usuario raíz de AWS | Grupo |
| Decidir la tilde del remitente de los correos (`ÁUREA` figura en seis archivos y en el compose) | Grupo |
| Medir tiempo de carga y preflight CORS | Etapa 6 |
| Decidir si se pasa AWS a plan de pago y si GCP pasa a pago tras el 29/12 | Grupo |
| Quitar el sitio `app.` de Caddy y el respaldo de la VM (opcional, después de la sustentación) | Claude, si se decide |
