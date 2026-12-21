# Plan P3 — Etapa 3: VM y Cloud Run (en curso)

**Estado:** en ejecución desde el 20/12/2026 · **Rama:** `betta`
**Acuerdos que aplican:** A-01 (S3 desde esta etapa), A-02 (dominio), A-03 (bases en la VM), A-05 (red)

Este archivo registra lo hecho y lo decidido mientras se levanta el sistema. Se completa con el plan formal al cerrar la etapa.

## Hecho el 20/12/2026

| Paso | Resultado |
|---|---|
| VM `rc-vm-prod` creada | e2-medium, Debian 12, disco de 30 GB, IP `34.176.79.211`. [Evidencia](../etapa-0-preparacion/evidencias/vm-rc-vm-prod-2026-12-20.txt) |
| Docker y Compose instalados | Docker 29.10.2 y Compose v5.8.1 con `restaurantcloud/infra/vm/instalar-docker.sh`. [Evidencia](../etapa-0-preparacion/evidencias/docker-en-vm-2026-12-20.txt) |
| Archivos copiados | `/opt/restaurantcloud`: `docker-compose.prod.yml`, `docker-compose.registro.yml`, `infra/` (Kong, Caddy, Postgres y Mongo) y `scripts/generar-env.sh` |
| `.env` de producción | Generado en la VM con `generar-env.sh produccion`, permisos 600, 56 de 63 claves con valor. **Los secretos nunca pasaron por el repositorio ni por esta conversación.** El compose lo valida y resuelve las cinco imágenes del registro |

## Decisiones tomadas al preparar el `.env`

1. **`SITIO=https://app.aurea.it.com`.** En esta etapa el Caddy de la VM atiende la SPA y la API en el mismo sitio (`/api/*`), porque el `Caddyfile` tiene un único sitio y la SPA usa rutas relativas. Por eso **`api.aurea.it.com` no se usa todavía**: se agrega en la etapa 4, cuando `app.` pase a CloudFront y la API necesite su propio nombre (ver A-02 y P1, sección 3).
2. **Archivos en el mismo origen.** Se quitó `FILES_DOMAIN` y `AWS_URL` apunta a `https://app.aurea.it.com/restaurantcloud`, la modalidad de QA donde MinIO va tras Caddy. Es provisional: A-01 lo reemplaza por S3 cuando exista la cuenta de AWS.
3. **Script de generación:** `scripts/generar-env.sh` acepta ahora `RC_IMAGEN_API` para usar la imagen publicada y no compilar (en la VM no hay código fuente).

## Pendiente antes de levantar el sistema

- **DNS en Namecheap:** registro `A` de `app` hacia `34.176.79.211`. Sin él Caddy no obtiene el certificado.
- **SMTP:** `MAIL_MAILER=log` deja los correos, con los códigos de recuperación de contraseña, **en el log del servidor**. Eso incumple la regla de CU-AUTH-02 (sin códigos en logs). Hay que fijar un proveedor SMTP antes de abrir el sistema a usuarios.
- **Stripe y ApiPeru** (`STRIPE_*` y `APIDEV_TOKEN`): vacíos. Con `APIDEV_MOCK=false` las consultas de documento fallarán.
- **Puertos para Cloud Run (A-05):** `docker-compose.prod.yml` solo publica 80 y 443. Falta publicar `db-pronostico` (5434) y `analitica` (8001) en la IP interna `10.10.0.2`.
- **Respaldo de las bases** (A-03) y su bucket.

## Sistema levantado en la VM (20/12/2026)

`docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml up -d --no-build`, con las imágenes `v3.0.0-ed8ff77` descargadas del registro.

- **Contenedores:** los 11 servicios con *healthcheck* quedaron `healthy` (bases, Redis, MinIO, Kong, `api`, `analitica`, `pronostico`, `notificaciones` y `web`). `queue` y `scheduler` están en marcha (sin *healthcheck*). Las 5 tareas únicas (4 migraciones y `minio-init`) terminaron con código 0.
- **Gateway:** el núcleo responde 200 a través de Kong dentro de la red del compose. La API no registra errores.
- **Recursos:** ~1,8 GB de 3,9 GB de RAM en uso (sin *swap*), disco 7,3 GB de 30 GB. Los contenedores más pesados: Kong ~189 MB, `pronostico` ~196 MB y `api` ~179 MB.
- **Caddy sin certificado:** reintenta con Let's Encrypt y falla con `NXDOMAIN`, porque `app.aurea.it.com` todavía no tiene registro `A`. Es el comportamiento esperado hasta crear el DNS.
- **No verificado:** el acceso desde internet (no hay HTTPS), el inicio de sesión y los datos semilla. Se prueban cuando el dominio apunte a la VM.

## HTTPS en app.aurea.it.com (21/12/2026)

- Registro A de app en Namecheap hacia 34.176.79.211 (TTL automático). Resuelve desde el DNS local, Google y Cloudflare.
- Caddy había fallado con NXDOMAIN antes de que existiera el registro y espera más entre reintentos. Se **reinició solo el contenedor web** para que reintentara; obtuvo el certificado de Let's Encrypt en ~10 s.
- Verificado desde fuera de GCP: la SPA y sus rutas responden 200 con TLS válido, `/up` llega al núcleo por Kong y HTTP redirige a HTTPS. [Evidencia](verificacion-https-2026-12-21.txt).
- **Lección para la guía:** al crear el DNS con Caddy ya en marcha, reiniciar web evita esperar el reintento. Conviene crear el registro **antes** de levantar el sistema.

## Preparación de Cloud Run (20/12/2026)

- **Bucket del modelo:** el bucket de demostración `rc-modelos-demo-aurea` ya no existe (404 en todo Google Cloud), así que el compose apuntaba a un destino inexistente. Se creó `gs://eloquent-optics-510915-b3-modelos` (southamerica-west1, privado, acceso uniforme, prevención de acceso público) y se subieron los 26 archivos de `model-ia/repositorio/modelos` (dos locales, con su `vigente.json`).
- **Cuenta `rc-pronostico`:** sin claves; `storage.objectViewer` solo sobre ese bucket y `secretmanager.secretAccessor` solo sobre sus tres secretos.
- **Puertos en la VM:** `5434` (db-pronostico) y `8001` (analitica) publicados solo en `10.10.0.2` con el override `restaurantcloud/infra/vm/docker-compose.puertos.yml`. El firewall `rc-permitir-run-a-datos` los limita a `10.10.1.0/26`.
- **Secretos (Secret Manager, southamerica-west1):** `rc-pronostico-database-url` (apunta a `10.10.0.2:5434`), `rc-pronostico-secreto`, `rc-analitica-secreto`. Los valores se leyeron en la VM y pasaron por una tubería directa a Secret Manager; no se mostraron ni se guardaron en disco.
- **Servicio desplegado (20/12/2026):** `rc-pronostico`, revisión `rc-pronostico-00002-lhk`, imagen `pronostico:v3.0.0-ed8ff77`, URL `https://rc-pronostico-bq6q362jga-tl.a.run.app`. 1 vCPU, 1 GiB, 0 a 2 instancias, concurrencia 20, Direct VPC egress `private-ranges-only` por `rc-subred-run`, sonda de arranque en `/health` y cuenta `rc-pronostico`. Acceso sin autenticación de Google; las rutas `/interno` exigen la firma HMAC (sin firma responde 401).
- **Verificado:** `/health` responde `bd: ok` y `repositorio: ok` (llega a la base de la VM por la red privada y lee el bucket con su cuenta). El primer despliegue falló porque Git Bash convirtió `/health` en `C:/Program Files/Git/health`; se repitió desde PowerShell.
- **Núcleo apuntado a Cloud Run (20/12/2026):** `docker-compose.prod.yml` ahora lee `PRONOSTICO_URL` del `.env` (valor por defecto `http://pronostico:8002`, para local). En la VM el `.env` apunta a la URL de Cloud Run y `api`, `queue` y `scheduler` se recrearon; desde `api` se comprobó que `/health` de Cloud Run responde `ok`. El contenedor `pronostico` de la VM se apagó y quedó bajo el perfil `local`. El override pasó a llamarse `restaurantcloud/infra/vm/docker-compose.nube.yml` (puertos 5434 y 8001 en la IP interna, más el perfil).
- **Datos de ejemplo y pruebas (20/12/2026):** la base estaba vacía (3 planes y el administrador SaaS). Se cargó `LocalAureaDemoSeeder` (1 empresa, 1 local, 8 usuarios) con `docker compose run --rm migraciones php artisan db:seed --class=LocalAureaDemoSeeder --database=pgsql_admin --force` y el historial sintético con `carta:exportar | python -m app.sinteticos generar --perfil aurea_v1 --semilla 2026`: 730 días (20/12/2024 al 19/12/2026), 14 507 filas diarias en `venta_diaria_producto`. En la VM e2-medium tardó unos 10 minutos (el script de QA estima 4).
- **Resultado de las pruebas por el sitio público:** login correcto de las 5 cuentas demo y del administrador SaaS. `POST /api/v1/admin/pronosticos` con 5 días devolvió nivel 3, 20 platos y 140 filas, todas con `metodo = modelo`: recorre Caddy, Kong, Laravel, la firma HMAC, Cloud Run, el modelo del bucket y ms-analítica. Primera llamada 13,5 s (arranque en frío de Cloud Run); la siguiente, 1 s.
- **Decisión del grupo (21/12/2026):** las claves del administrador SaaS (`admin-saas2026`) y de las cuentas demo se dejan como están en el repositorio, porque el sitio es solo para la demostración. Riesgo aceptado: cualquiera que conozca el repositorio puede entrar con rol `admin_saas`. Conviene cambiarlas si el sitio sigue publicado después de la defensa.
- **Respaldos y restauración (20/12/2026):** hechos por adelantado. Bucket de respaldos con retención de 30 días, `respaldar.sh` diario por systemd, snapshots diarios del disco y una restauración probada (0 diferencias en las 3 bases PostgreSQL). Todo el proceso está en [etapa-7-operacion-cierre/respaldos.md](../etapa-7-operacion-cierre/respaldos.md).
- **Correo, Stripe y ApiPeru (21/12/2026):** los valores se copiaron del `.env` local (Gmail y Stripe) y de `apps/api/.env` (token de ApiPeru) al `.env` de la VM con un archivo temporal que se borró de las dos máquinas; no pasaron por el chat ni por ningún documento. El `.env` conserva permisos 600. Se decidió dejar estos secretos en el `.env` de la VM, igual que las claves de las bases, y usar Secret Manager solo para lo que corre en Cloud Run (que necesita que se los inyecten).
  - **SMTP:** `MAIL_MAILER=smtp`, `smtp.gmail.com:587` con una cuenta de Gmail y su contraseña de aplicación (guardada sin espacios). El remitente es la propia cuenta, porque Gmail reescribe el «From» con la cuenta autenticada; `no-reply@aurea.it.com` ya no se usa. Con esto los códigos de recuperación dejan de ir al log. Se recrearon `api`, `queue` y `scheduler` (también `analitica` y `notificaciones`, que usan las mismas variables) y todo quedó sano. Un correo de prueba enviado con `Mail::raw` desde el contenedor `api` salió sin error; la recepción en la bandeja la confirma una persona.
  - **Stripe:** claves de **prueba** (`sk_test_`, `pk_test_`). El secreto del webhook queda **vacío** porque el valor local (10 caracteres) no era un secreto real: falta registrar en Stripe un endpoint con la URL de producción y copiar el secreto que entregue.
  - **ApiPeru:** token cargado y `APIDEV_MOCK=false`. **Probado el 20/12/2026:** consulta de un RUC público (el de la SUNAT) desde el contenedor `api` de la VM: `exito=true`, `origen=api_peru`, modo mock desactivado.
  - **Límite de Gmail para la demo:** unos 500 correos por día y remitente fijo; para producción real haría falta un proveedor transaccional.
- **Webhook de Stripe: no aplica (20/12/2026).** `RegistroController::stripeWebhook` solo valida la firma y registra el evento; no cambia ningún dato. El cobro inicial y las renovaciones se hacen directamente con `paymentIntents` confirmados en el servidor, y los reintentos y la suspensión los ejecuta `suscripciones:procesar-cobros` en el `scheduler`. Por eso `STRIPE_WEBHOOK_SECRET` queda vacío y no se registra endpoint en Stripe.
- **Clave pública de Stripe: ya está disponible (20/12/2026).** El frontend no la lleva en el JavaScript: el backend la entrega con el SetupIntent (`stripe_public_key`, tomada de `STRIPE_KEY` del `.env` de la VM, que tiene valor). Una primera comprobación de los archivos JS del sitio no la encontró y se publicó una imagen web nueva por error; se comprobó que no hacía falta, se volvió a la imagen `v3.0.0-ed8ff77` y se borró la etiqueta nueva.
- **Correo SMTP:** el correo de prueba de Gmail llegó (confirmado el 20/12/2026).
- **Recuperación de contraseña (CU-AUTH-02) probada de punta a punta el 20/12/2026.** Se cambió temporalmente el correo del propietario demo al de una cuenta real del grupo y se recorrió el flujo desde el sitio publicado. La cola registró `CodigoRecuperacionMail` (21:15, enviado en 2 s) y `PasswordActualizadaMail` (21:16, enviado en 1 s), sin errores en la API ni en la cola, y la contraseña cambió en la base de datos. Al terminar se restauró el correo `propietario@aurea.local` y la contraseña demo publicada. El código no aparece en los registros.
- **Pendiente:** pago de prueba con la tarjeta de prueba de Stripe desde el registro de una empresa.
