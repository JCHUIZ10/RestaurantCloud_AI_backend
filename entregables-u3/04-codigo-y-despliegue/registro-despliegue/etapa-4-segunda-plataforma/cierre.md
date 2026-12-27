# Cierre de la etapa 4 — Segunda plataforma (AWS)

**Fecha:** 21/12/2026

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
| Previo (etapa 0) | AWS CLI v2, cuenta, usuario `rc-admin`, presupuesto `aurea-presupuesto-mensual` (US$5) | Ninguno |
| A | Certificado de `app.aurea.it.com` emitido (validación por CNAME en Namecheap) | Ninguno |
| B | Código: `ARG VITE_API_URL`, sitio `{$SITIO_API}` en Caddy, `publicar-spa.sh` | Se quitó del script la clave de Stripe: la entrega la API (`stripe_public_key`) y no se compila |
| C | Imagen `web:v3.0.2-1c3d2ba` desplegada en la VM; `api.aurea.it.com` con certificado de Caddy | Sin desvío. Se corrigió además la codificación de los acentos del compose de la VM |
| D | OAC, política de cabeceras propia, distribución de CloudFront, política del bucket, SPA publicada (95 objetos, 6,0 MiB) | Se ajustó el script de invalidación |
| E | Alias y certificado en CloudFront, cambio de DNS (`app` pasa de `A` a `CNAME`), CORS de Kong solo con `app.` | Se corrigieron los chequeos de disponibilidad de la etapa 5 (ver 4) |
| F | **No aplica:** los archivos siguen en MinIO | Se mantienen en la misma nube que la API |
| G | Cierre y evidencias (este documento). **Se deja el sitio `app.` en Caddy como respaldo**, no se quita | Decisión del grupo del 21/12/2026 |

**Cambio de región (hallazgo):** la cuenta de AWS pertenece a una organización con una política que **limita las regiones**. `s3:CreateBucket` se rechazó en `us-east-1` y `sa-east-1`, y se aceptó en `us-east-2`. Por eso S3 quedó en Ohio y no en São Paulo. Evidencia: [region-scp-2026-12-21.txt](evidencias/region-scp-2026-12-21.txt).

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

Las capturas de la consola están en `evidencias/` (`captura-aws-01` a `06`).

## 6. Recursos en AWS y costo

| Recurso | Costo esperado |
|---|---|
| S3 `aurea-spa-353728888838-us-east-2` (6,0 MiB) | Centavos al mes |
| CloudFront `E2T90SO9JTQYNZ` | Dentro del nivel gratuito |
| ACM público, OAC, política de cabeceras | Gratis |
| Presupuesto `aurea-presupuesto-mensual` (US$5) | Gratis; gasto actual US$0,00 |

La cuenta es del plan gratuito (US$120 de crédito, hasta 6 meses). Si se quiere salir de las restricciones de región, hay que pasar al plan de pago desde la consola; los créditos se conservan.

## 8. Alcance y limitaciones

- No es multicloud con alta disponibilidad: si cae GCP, la interfaz carga pero no opera; si cae AWS, la API sigue activa sin interfaz.
- Los archivos de los usuarios siguen en MinIO dentro de GCP; llevarlos a S3 es trabajo futuro.
- En las pruebas solo se disparó la alerta A2; A1 y A5 quedan configuradas.
- El efecto de servir la interfaz desde otro origen se midió en la etapa 6.
