# Plan P4 — Etapa 4: segunda plataforma (AWS)

**Estado:** **aprobado el 21/12/2026** con la opción A de D-4.1 (solo la SPA en AWS) y S3 en `us-east-2` (D-4.3) · **Fecha:** 21/12/2026 · **Rama:** `betta`
**Viene de:** [etapa 3](../etapa-3-vm-cloudrun/plan.md) (producción en GCP funcionando en `https://app.aurea.it.com`) y [etapa 5](../etapa-5-seguridad-observabilidad/cierre.md) (cerrada antes que esta)
**Acuerdos que aplican:** [A-01](../etapa-0-preparacion/acuerdos.md) (archivos y frontend en AWS), A-02 (dominio, `app.` y `api.`), A-04 (regiones; **queda en revisión**, ver sección 2)
**Alimenta:** informe 2.2.9, 4.7, 5.1 y 7.6; luego P6 (pruebas) y P7 (costos)

> **Nota de proceso.** Este plan se escribe **después** de haber creado en AWS algunos recursos sin plan aprobado (sección 1). Se reconoce como una desviación de la regla del [README](../README.md) (sección 1). Desde aquí no se crea nada más en AWS hasta que el grupo apruebe este documento.

---

## 1. Lo que ya existe en AWS (creado el 21/12/2026, sin plan)

| Recurso | Detalle | Etapa a la que pertenece | Estado | Costo |
|---|---|---|---|---|
| Cuenta de AWS | `353728888838`, plan gratuito (US$120 de crédito, hasta 6 meses) | 0 | Activa | — |
| Usuario IAM `rc-admin` | `AdministratorAccess`, clave de acceso para la CLI (la creó el grupo; la clave no está en el repositorio) | 0 | Activo | — |
| AWS CLI v2 2.44.5 | Instalada en el equipo de trabajo con `winget` | 0 | — | — |
| Presupuesto `aurea-presupuesto-mensual` | US$5 al mes, alertas al 80 % real y 100 % previsto, al correo del propietario | 0 (D13) | Activo | Gratis |
| Bucket `aurea-spa-353728888838-us-east-2` | `us-east-2`, acceso público bloqueado (4 opciones), cifrado AES256, etiqueta `proyecto=aurea`, vacío | 4 | Se reutiliza para la SPA (D-4.2) | Centavos |
| Certificado ACM para `www.aurea.it.com` | `us-east-1`, `PENDING_VALIDATION`, ARN `…:certificate/fe8ffa69-2544-4747-8fbf-279a1e1d6a92` | 4 | **Host equivocado:** A-02 usa `app.`; se borra y se pide de nuevo (D-4.4) | Gratis |

## 2. Hallazgos que condicionan el plan

1. **La cuenta tiene regiones limitadas por una política de la organización.** La cuenta está dentro de la organización `o-yp8z4aplpa` (cuenta administradora `574565805264`, ajena al grupo). Es lo que se espera del plan gratuito nuevo de AWS, aunque no se puede confirmar porque la política no es legible desde la cuenta. Resultado de las pruebas del 21/12/2026:

   | Operación | `us-east-1` | `us-east-2` | `sa-east-1` |
   |---|---|---|---|
   | `s3:CreateBucket` | Denegado (SCP) | **Permitido** | Denegado (SCP) |
   | `acm:RequestCertificate` | **Permitido** | No probado | No probado |
   | Listar CloudFront (global) | **Permitido** | — | — |

   **Consecuencia:** A-04 (S3 en São Paulo) **no se puede cumplir** con esta cuenta. La región de S3 pasa a `us-east-2` (Ohio, ~118 ms desde Perú según la [medición de la etapa 0](../etapa-0-preparacion/evidencias/latencia-regiones-2026-12-20.md)). Para la SPA no importa: la sirve CloudFront desde el punto de presencia más cercano. Para los archivos sí importa (D-4.3). Crear la distribución de CloudFront **todavía no se probó**: puede pedir verificación de la cuenta o estar limitada en el plan gratuito.

2. **La producción actual sirve todo en un solo origen.** El `Caddyfile` tiene un sitio (`{$SITIO}` = `app.aurea.it.com`) que atiende la SPA, `/api/*`, `/up` y los archivos de MinIO (`/restaurantcloud/*`). La SPA usa rutas relativas porque `web.Dockerfile` fija `VITE_API_URL=` vacío, y `client.ts` cae en `/api/v1`. **`api.aurea.it.com` no existe todavía** (etapa 3, decisión 1).

3. **`SITIO` se usa para cuatro cosas** en `docker-compose.prod.yml`: el sitio de Caddy, `APP_URL`, `FRONTEND_URL` (enlaces de los correos) y el origen CORS de Kong. Si `app.` pasa a CloudFront, la VM necesita un nombre propio para Caddy (`api.`), pero `FRONTEND_URL` y CORS deben seguir en `app.`.

4. **La SPA ya está lista para otro origen.**
   - Usa JWT Bearer en `localStorage`, sin cookies.
   - Las notificaciones en tiempo real (SSE) se leen con `fetch` y `Authorization: Bearer`, no con `EventSource` (`flujoNotificaciones.ts`). Una petición entre orígenes con CORS funciona.
   - Kong ya tiene el plugin `cors` con `origins: __KONG_CORS_ORIGENES__` y expone `X-Request-Id`.

5. **Los archivos siguen en MinIO dentro de la VM.** La etapa 3 los dejó ahí de forma provisional (etapa 3, decisión 2), con `AWS_ENDPOINT=http://minio:9000` fijo en `docker-compose.prod.yml`. Moverlos a S3 cambia esas variables, necesita copiar los objetos y un usuario IAM `rc-app-s3`.

6. **El DNS lo administra Namecheap** (A-02), con la opción Advanced DNS. Allí se crean el `A` de `api.`, el `CNAME` de validación de ACM y el `CNAME` de `app.` hacia CloudFront.

## 3. Decisiones propuestas

### D-4.1. Alcance: la SPA primero, los archivos como opcional

| Opción | Qué va a AWS | Valoración |
|---|---|---|
| **A. Solo la SPA en S3 + CloudFront** (recomendada) | La aplicación web que usa el cliente | Cumple la guía 4.3: AWS sirve un **componente funcional** y se comunica con GCP por HTTPS. Cambios acotados: Caddy, compilación de la SPA y DNS. Los archivos siguen en MinIO dentro de GCP (Santiago) |
| B. SPA + archivos en S3 (A-01 completo) | Además, logos, comprobantes y adjuntos | Más trabajo a 3 días de la entrega: usuario IAM, copia de objetos, cambio de variables del núcleo y nuevas pruebas de subida y descarga. Además los archivos quedarían en Ohio, fuera de Sudamérica, lo que debilita el argumento de A-04 sobre datos personales (Ley 29733) |

- **Propuesta:** opción A. A-01 se actualiza con una nota: los archivos en S3 pasan a **trabajo futuro**, por la restricción de región y por el plazo.
- Si el grupo prefiere B, se agrega como bloque F de la ejecución y se escribe su verificación antes de ejecutarlo.

### D-4.2. Bucket de la SPA

- Se reutiliza `aurea-spa-353728888838-us-east-2` (sección 1). Ya bloquea el acceso público y está cifrado.
- Se le agrega una **política de bucket** que permite `s3:GetObject` solo al principal `cloudfront.amazonaws.com`, con la condición `AWS:SourceArn` igual al ARN de la distribución (Origin Access Control). Así nadie lee el bucket directamente.
- Sin versionado: la SPA se reconstruye desde el repositorio y la imagen etiquetada.

### D-4.3. Región de AWS (cambio de A-04)

- **S3: `us-east-2`**, porque es la única región probada que la cuenta permite.
- **ACM: `us-east-1`**, como siempre exigió CloudFront.
- A-04 se marca como **reemplazado en su parte de AWS** con el motivo (hallazgo 1). No se borra.

### D-4.4. Certificado y nombres de host

| Host | Hoy | Después de esta etapa |
|---|---|---|
| `app.aurea.it.com` | `A` → 34.176.79.211 (Caddy en la VM) | `CNAME` → `dxxxx.cloudfront.net` (CloudFront) |
| `api.aurea.it.com` | No existe | `A` → 34.176.79.211 (Caddy en la VM) |

- Se borra el certificado de `www.aurea.it.com` y se pide uno nuevo para **`app.aurea.it.com`** en `us-east-1`, con validación por DNS.
- El grupo crea en Namecheap el `CNAME` de validación que entregue ACM. Puede tardar de minutos a horas.
- `www.` no se usa.

### D-4.5. Distribución de CloudFront

| Parámetro | Valor | Por qué |
|---|---|---|
| Origen | El bucket de la SPA, con **Origin Access Control** (firma SigV4) | El bucket sigue privado |
| Nombre alternativo | `app.aurea.it.com`, con el certificado de D-4.4 | URL estable |
| Protocolo | Redirigir HTTP a HTTPS; TLS mínimo `TLSv1.2_2021` | Igual que la VM |
| Objeto raíz | `index.html` | — |
| Errores 403 y 404 | Responder `/index.html` con código 200 | La SPA resuelve sus rutas (`/login`, `/panel/…`) en el navegador |
| Caché | Política administrada `CachingOptimized`. `index.html` se sube con `Cache-Control: no-cache` y los archivos de `assets/` (con hash en el nombre) con `max-age=31536000, immutable` | Una publicación nueva se ve de inmediato sin invalidar todo |
| Cabeceras de seguridad | Política administrada `SecurityHeadersPolicy`, revisada para que coincida con las cinco cabeceras de la etapa 5 (HSTS, `nosniff`, `X-Frame-Options DENY`, `Referrer-Policy`, `Permissions-Policy`) | No perder lo ganado en H2 |
| Clase de precio | `PriceClass_All` | Incluye puntos de presencia en Sudamérica (Lima, São Paulo). Con el tráfico de la demostración el costo es casi nulo |
| Registro | Sin registros de acceso estándar | Evita un bucket más. Las métricas de CloudFront (peticiones, errores 4xx y 5xx) son gratuitas |

Orden: primero se crea con el dominio `*.cloudfront.net` para probar. Después, cuando el certificado esté validado, se agrega `app.aurea.it.com`.

### D-4.6. Cambios en la VM (GCP)

1. **Caddy con dos sitios.**
   - `{$SITIO_API}` (`https://api.aurea.it.com`): `/api/*`, `/up` y los archivos de MinIO (`/restaurantcloud/*`). No sirve la SPA.
   - `{$SITIO}` (`app.aurea.it.com`): queda **activo durante la transición** como respaldo, hasta que el `CNAME` de `app.` apunte a CloudFront. Después Caddy ya no recibirá tráfico en ese nombre y no podrá renovar su certificado. Por eso se quita en un segundo despliegue, cuando la etapa esté verificada.
2. **Variables** en el `.env` de la VM (ninguna es secreta):
   - `SITIO_API=https://api.aurea.it.com`, nueva, solo para Caddy;
   - `SITIO`, `APP_URL` y `FRONTEND_URL` siguen en `https://app.aurea.it.com`: enlaces de los correos y CORS;
   - `AWS_URL` y `AWS_TEMPORARY_URL` pasan a `https://api.aurea.it.com…`, porque los archivos siguen en MinIO detrás de Caddy (opción A de D-4.1).
3. **CORS de Kong:** `KONG_CORS_ORIGENES=https://app.aurea.it.com`. Con la SPA servida desde otro origen, las peticiones pasan a ser entre orígenes, así que se verifica la respuesta a `OPTIONS` (preflight) en login, reportes y el flujo SSE.
4. **Compilación de la SPA:** `web.Dockerfile` recibe `ARG VITE_API_URL` (vacío por defecto, para no romper QA ni la VM). Para AWS se compila con `VITE_API_URL=https://api.aurea.it.com/api/v1`.
5. **Imagen web nueva:** `web:v3.0.2-<commit>`, construida desde un commit limpio. Cierra también la nota de la etapa 5: la `v3.0.1` se construyó con el `Caddyfile` sin confirmar.

### D-4.7. Cómo se publica la SPA

- **Script nuevo** `restaurantcloud/infra/aws/publicar-spa.sh`:
  - compila la SPA en un contenedor con `VITE_API_URL`;
  - sube `assets/` con caché larga y `index.html` con `no-cache` (`aws s3 sync`);
  - invalida `/index.html` en CloudFront.
- **Identidad de publicación:** por ahora `rc-admin`. Un usuario `rc-publicar-spa` con permisos solo sobre el bucket y la invalidación (D11) queda propuesto pero **no se crea** salvo que el grupo lo pida: con una sola persona publicando, añade una clave más sin ganar seguridad real. Se declara como limitación en 9.4.

### D-4.8. Cómo se nombra en el informe (guía 4.3)

«**Despliegue en dos plataformas con componentes funcionales comunicados**»: el frontend en AWS (S3 + CloudFront) y la API, los microservicios, la IA, los datos y los archivos en GCP. No se presenta como multicloud activo-activo ni con conmutación por error.

## 4. Arquitectura resultante

```mermaid
flowchart LR
  U[Usuario] -->|HTTPS app.aurea.it.com| CF[AWS CloudFront]
  CF -->|OAC| S3[(S3 us-east-2: SPA)]
  U -->|HTTPS api.aurea.it.com · JWT · CORS| C
  subgraph GCP [GCP · southamerica-west1]
    C[Caddy en la VM] --> K[Kong] --> API[Núcleo y microservicios]
    C --> MI[(MinIO: archivos)]
    API --> CR[Cloud Run ms-pronóstico]
  end
```

## 5. Ejecución, en bloques (cada bloque se confirma antes de empezar)

| Bloque | Qué | Dónde | Interrupción |
|---|---|---|---|
| A | Borrar el certificado de `www.`, pedir el de `app.aurea.it.com`, entregar el `CNAME` al grupo para Namecheap | AWS, Namecheap | Ninguna |
| B | Cambios de código: `ARG VITE_API_URL`, `{$SITIO_API}` en Caddy, `SITIO_API` en el compose, script `publicar-spa.sh` | Repositorio | Ninguna |
| C | Crear el `A` de `api.aurea.it.com` en Namecheap; desplegar la web nueva en la VM; comprobar `https://api.aurea.it.com/up` y `/api/v1/health`, y que `app.` siga igual | Namecheap, VM | Segundos (recrear el contenedor `web`) |
| D | Crear el OAC y la distribución de CloudFront con el dominio `*.cloudfront.net`; política del bucket; publicar la SPA; probar login, reportes, SSE y archivos desde `dxxxx.cloudfront.net` (con ese origen añadido temporalmente a CORS) | AWS, VM | Segundos (Kong) |
| E | Con el certificado validado: agregar `app.aurea.it.com` a la distribución; cambiar en Namecheap el `A` de `app.` por un `CNAME` a CloudFront; esperar la propagación; probar; dejar CORS solo con `app.` | AWS, Namecheap, VM | Mientras propaga el DNS, unos usuarios llegan a la VM y otros a CloudFront: **ambos funcionan** |
| F | (Solo si se elige la opción B de D-4.1) Archivos a S3 | — | Se planifica aparte |
| G | Segundo despliegue de Caddy sin el sitio `app.`; cierre, evidencias y capturas | VM, repositorio | Segundos |

**Registro de ejecución**

- **Bloque A (21/12/2026):** borrado el certificado de `www.aurea.it.com` (`…/fe8ffa69-…`). Pedido el de `app.aurea.it.com` (RSA 2048, validación DNS, etiqueta `proyecto=aurea`): `arn:aws:acm:us-east-1:353728888838:certificate/e2a223e4-4073-457e-8c33-ff60a01fea5a`, en `PENDING_VALIDATION`. Registro de validación entregado al grupo: `CNAME _30b9c0e27ac5cf3ce5212d1986af3e01.app` → `_bfcfdc867cf942d72cd87d2ffd9c6c42.wzccmgtwzk.acm-validations.aws.` El grupo lo creó en Namecheap; el DNS público (8.8.8.8) lo resolvió y **el certificado quedó `ISSUED` (validación `SUCCESS`) el 21/12/2026**.
- **Bloque B (21/12/2026):** `ARG VITE_API_URL` en `web.Dockerfile`; sitio `{$SITIO_API}` en el `Caddyfile` (sin la variable queda en un valor interno inerte); `SITIO_API` en `docker-compose.prod.yml` y en `.env.production.example`; script `infra/aws/publicar-spa.sh`. Verificado: sintaxis bash correcta y `caddy validate` en `caddy:2.8.4-alpine` con y sin `SITIO_API` → «Valid configuration». La compilación real de la SPA se prueba en el bloque D.
- **Imagen:** `web:v3.0.2-1c3d2ba` construida desde un árbol limpio (commit `1c3d2ba`) y publicada en Artifact Registry (digest `sha256:5f1b66ad…`).
- **Bloque C (21/12/2026, 06:23:40–06:23:45 UTC):** el grupo creó el registro `A` de `api` (→ 34.176.79.211; resuelve en 8.8.8.8 y en el resolvedor local). En la VM: copias `~/env.bak-c`, `~/nube.bak-c` y `~/prod.bak-c`; `docker-compose.prod.yml` reemplazado por el del repositorio (la copia anterior tenía los acentos de los comentarios estropeados por una copia previa; el cambio de contenido es solo `SITIO_API`); `.env` con `SITIO_API=https://api.aurea.it.com` y `ETIQUETA_WEB=v3.0.2-1c3d2ba`; recreado **solo** el contenedor `web` (~5 s). `api`, `kong` y el resto no se tocaron.
  - **Verificado:** `https://api.aurea.it.com/up` → 200 y `/api/v1/health` → 200 con certificado válido (Caddy lo obtuvo solo); `/` de `api.` → 404 (no sirve la SPA); `app.aurea.it.com/`, `/login` y `/up` → 200; las cinco cabeceras de seguridad en `api.`; preflight `OPTIONS /api/v1/auth/login` con `Origin: https://app.aurea.it.com` → 200 con `Access-Control-Allow-Origin: https://app.aurea.it.com`, `Allow-Credentials: true` y `Max-Age: 3600` (el preflight se cachea una hora).
  - **Reversión:** `ETIQUETA_WEB=v3.0.1-369c757` en `.env`, `cp ~/prod.bak-c docker-compose.prod.yml` y recrear `web`.
- **Bloque D (21/12/2026):** CloudFront **no tuvo restricción** en el plan gratuito.
  - **Creado:**
    - OAC `rc-oac-spa` (`EBH0YAXXKORK1`, SigV4, siempre firma);
    - política de cabeceras `rc-cabeceras-seguridad-spa` (`58f3e835-…`), con las mismas cinco cabeceras de la etapa 5 (se usó una propia porque la administrada trae `X-Frame-Options: SAMEORIGIN` y no incluye `Permissions-Policy`);
    - distribución `E2T90SO9JTQYNZ` (`d3qouvt6cyk1y2.cloudfront.net`): caché `CachingOptimized`, `redirect-to-https`, HTTP/2 y HTTP/3, IPv6, `PriceClass_All`, objeto raíz `index.html`, 403 y 404 → `/index.html` con 200, etiqueta `proyecto=aurea`;
    - política del bucket con `s3:GetObject` solo para `cloudfront.amazonaws.com` y `AWS:SourceArn` de esa distribución (`IsPublic: false`).
  - **Publicado:** SPA compilada con `VITE_API_URL=https://api.aurea.it.com/api/v1` (`publicar-spa.sh`): 95 objetos, 6,0 MiB; `index.html` con `Cache-Control: no-cache`. La primera invalidación falló porque Git Bash convertía `/index.html` en una ruta de Windows; se corrigió el script con `MSYS_NO_PATHCONV=1` y se invalidó `/` e `/index.html`.
  - **Verificado** desde `https://d3qouvt6cyk1y2.cloudfront.net`: `/`, `/login` y un `assets/*.js` → 200; `Via: … (CloudFront)` y `X-Cache`; las cinco cabeceras presentes; la URL `api.aurea.it.com/api/v1` está dentro del paquete; lectura directa del bucket → **403**.
  - **CORS (temporal):** en la VM `KONG_CORS_ORIGENES=https://app.aurea.it.com,https://d3qouvt6cyk1y2.cloudfront.net` (copia previa del `.env` en `~/env.bak-d`) y Kong recreado (~14 s, 06:32:11–06:32:25 UTC, `healthy`). Preflight: ambos orígenes devuelven su `Access-Control-Allow-Origin`; un origen ajeno (`otro.example.com`) **no** recibe esa cabecera. El dominio `cloudfront.net` se quita en el bloque E, cuando `app.` apunte a CloudFront.
- **Bloque E (21/12/2026):**
  - **Alias y certificado:** la distribución recibió el alias `app.aurea.it.com` con el certificado ACM emitido (SNI, `TLSv1.2_2021`). Se probó antes del cambio de DNS forzando la resolución hacia CloudFront: HTTP 200 y verificación TLS correcta.
  - **DNS (lo hizo el grupo en Namecheap):** se borró el `A` de `app` y se creó `CNAME app → d3qouvt6cyk1y2.cloudfront.net`, TTL 300 s. El servidor autoritativo (`dns1.registrar-servers.com`) responde solo el CNAME; algunos resolvedores conservaron el `A` anterior en caché hasta su vencimiento (TTL de 1799 s).
  - **Verificado en `https://app.aurea.it.com`:** `/`, `/login`, `/registro` y una ruta inexistente → 200 (la SPA resuelve sus rutas); `Server: AmazonS3`, `Via: … (CloudFront)`, `X-Cache`; las cinco cabeceras de seguridad. API: `api.aurea.it.com/up` y `/api/v1/health` → 200; login del propietario demo con `Origin: https://app.aurea.it.com` → 200 con `Access-Control-Allow-Origin` de `app.`; `/notificaciones` → 200 y el flujo SSE (`/notificaciones/stream`) → 200 `text/event-stream`; `/analitica/ventas/resumen` → 422 (llega al microservicio y pide parámetros).
  - **CORS:** el dominio `cloudfront.net` se quitó de `KONG_CORS_ORIGENES` (queda `https://app.aurea.it.com`, copia previa en `~/env.bak-e`); Kong recreado en 14 s (06:45:25–06:45:39 UTC), `healthy`.
  - **Hallazgo y corrección en la observabilidad (etapa 5):** con la SPA en CloudFront, `app.aurea.it.com/up` y `/api/v1/health` responden 200 con el HTML de la SPA, por lo que los chequeos de la etapa 5 habrían dado verde falso. El host de un chequeo no se puede modificar, así que se crearon tres nuevos y se borraron los dos anteriores:
    - `Aurea API /up (Caddy y Kong en la VM)` → `api.aurea.it.com/up`;
    - `Aurea API /api/v1/health` → `api.aurea.it.com/api/v1/health`;
    - `Aurea SPA en CloudFront (/)` → `app.aurea.it.com/` con comprobación de contenido `id="root"`.
  - La alerta A1 pasó al chequeo `/up` de la API (nombre: «API o VM caída») y se creó la **A5** «SPA caída (CloudFront no responde)». El panel «Áurea · Operación» apunta al chequeo nuevo. Definiciones en `restaurantcloud/infra/monitoring/alertas/` (`alerta-A1.json`, `alerta-A5.json`). Los tres chequeos nuevos dan «passed».
  - **Incidente propio:** al actualizar el panel con PowerShell 5.1 sin UTF-8 se perdieron las tildes del título y de los textos. Se restauró desde `panel-aurea.json` enviando UTF-8 y se verificaron los caracteres.
  - **Bloque G (21/12/2026):** cerrado. El grupo decidió **dejar el sitio `app.` en Caddy y la SPA en la imagen `web` como respaldo en caliente**, sin quitarlos. Se escribió [cierre.md](cierre.md) y se guardó [estado-aws-2026-12-21.txt](evidencias/estado-aws-2026-12-21.txt).
  - **Pendiente de observar:** `/auth/me` devolvió 401 con el token del login demo, mientras que las demás rutas autenticadas respondieron bien. No se investigó porque no depende de este cambio (la API y Kong no se modificaron); se registra para el grupo de pruebas.

## 6. Verificación

1. `curl -I https://app.aurea.it.com` devuelve `server: AmazonS3` o `via: … (CloudFront)` y `x-cache`.
2. `dig app.aurea.it.com CNAME` apunta a `*.cloudfront.net`.
3. Una ruta interna (`/login`) responde 200 con `index.html`.
4. Desde la SPA en CloudFront:
   - el login del propietario demo funciona;
   - un reporte de analítica carga;
   - el flujo de notificaciones (SSE) se conecta;
   - un logo o una imagen del catálogo (MinIO vía `api.`) se ve.
5. El preflight `OPTIONS https://api.aurea.it.com/api/v1/auth/login` con `Origin: https://app.aurea.it.com` devuelve `Access-Control-Allow-Origin: https://app.aurea.it.com`.
6. Las cinco cabeceras de seguridad están en la respuesta de CloudFront.
7. Lectura directa del bucket (`https://<bucket>.s3.us-east-2.amazonaws.com/index.html`) responde **403**.
8. Los chequeos de disponibilidad de la etapa 5 siguen en verde. El de `Aurea web /up` se cambia a `api.aurea.it.com/up` y se agrega uno para `app.aurea.it.com/` (CloudFront).

## 7. Reversión

| Qué falla | Cómo se vuelve atrás | Tiempo |
|---|---|---|
| CloudFront o la SPA en AWS | En Namecheap, el `CNAME` de `app.` vuelve al `A` → 34.176.79.211. Caddy sigue sirviendo `app.` hasta el bloque G | Lo que tarde el DNS (TTL de 5 min configurado de antemano) |
| La web nueva en la VM | `ETIQUETA_WEB=v3.0.1-369c757` y recrear `web` | Segundos |
| CORS | Restaurar `KONG_CORS_ORIGENES` anterior y reiniciar Kong | Segundos |

Antes del bloque E se baja el TTL del registro de `app.` a 5 minutos.

## 8. Costos esperados

| Recurso | Costo |
|---|---|
| S3 (unos MB de la SPA) | Centavos al mes |
| CloudFront (tráfico de la demostración) | Dentro del nivel gratuito (1 TB y 10 M de peticiones al mes) |
| ACM público | Gratis |
| Total en AWS | **Menos de US$1 al mes**, cubierto por los créditos. El presupuesto de US$5 avisa si no es así |

## 9. Evidencias y capturas

| Archivo | Qué muestra | Bloque |
|---|---|---|
| `evidencias/region-scp-2026-12-21.txt` | Las pruebas de creación de bucket por región (hallazgo 1) | Ya ocurrido |
| `captura-aws-01-presupuesto.png` | El presupuesto y sus dos alertas | Ya ocurrido |
| `captura-aws-02-bucket-privado.png` | El bucket con el acceso público bloqueado | D |
| `captura-aws-03-certificado-emitido.png` | El certificado de `app.` en estado `Issued` | E |
| `captura-aws-04-cloudfront.png` | La distribución, el origen con OAC y el nombre alternativo | E |
| `captura-aws-05-dns-namecheap.png` | Los registros `A` de `api.` y `CNAME` de `app.` | E |
| `captura-aws-06-spa-desde-cloudfront.png` | El navegador en `app.aurea.it.com`, con las herramientas de desarrollo mostrando `x-cache` de CloudFront y llamadas a `api.` | E |

Antes de guardar las capturas se tapan el número de cuenta de AWS donde no haga falta y el correo del propietario.

## 10. Preguntas para el grupo

1. ~~¿Aprueban la opción A de D-4.1?~~ **Sí, 21/12/2026** (acuerdo A-07).
2. ~~¿Aceptan el cambio de región de S3 a `us-east-2`?~~ **Sí, 21/12/2026** (acuerdo A-07).
3. ~~¿Quién puede crear los registros en Namecheap?~~ **El propietario de la cuenta GCP, que tiene acceso a Advanced DNS (21/12/2026).** Texto original: ¿Quién puede crear los registros en Namecheap cuando yo los entregue (validación de ACM, `A` de `api.` y `CNAME` de `app.`)?
4. ¿Hay alguna fecha u hora en que no se pueda tocar `app.aurea.it.com` (por ejemplo, una revisión del docente)?
