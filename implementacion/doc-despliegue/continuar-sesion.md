# Continuar la sesión de despliegue — estado al 22/12/2026

Este documento sirve para retomar el trabajo en un chat nuevo. Pégalo al inicio o pide que lo lea. No contiene contraseñas, claves ni tokens.

## 1. Quién y qué

- **Proyecto:** RestaurantCloud AI / «Áurea». Curso *Aplicaciones en la Nube*, ciclo IX. Repositorio local `j:\proyectos_git\RestaurantCloud_AI_backend`, rama `betta` (varios commits **sin push**; no hacer push sin que se pida).
- **Tarea:** despliegue en la nube para la **Unidad III (semana 16), entrega el 24/12/2026**. La prueba gratuita de GCP **termina el 29/12/2026**.
- **Documentos guía:** `producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf` y `producto-documento/Plan_Correccion_Mejora_Informe_Unidad_III.docx`.
- **Carpeta de trabajo:** `implementacion/doc-despliegue/` (README con el estado, `00-analisis-etapas.md`, una carpeta por etapa con `plan.md`, `cierre.md` y `evidencias/`, y `etapa-0-preparacion/acuerdos.md` con los acuerdos A-01 a A-07).
- **Regla del proyecto:** ninguna etapa se ejecuta sin su plan aprobado; el plan se escribe al cerrar la anterior (README, sección 1).

## 2. Cómo trabajar con el usuario (acordado)

- **Commits:** solo cuando el usuario lo pida; **sin línea `Co-Authored-By`**; el mensaje describe lo hecho. No hacer push.
- **Confirmación antes de actuar:** lo de solo lectura se ejecuta libre. Antes de crear algo que cueste, cambiar IAM, firewall o producción, o borrar, nombrar los recursos y **terminar el mensaje con la pregunta en un párrafo aparte**.
- **Secretos:** nunca escribir ni pegar contraseñas, claves o tokens en el repositorio, en las evidencias, en los documentos ni en la conversación. Enmascarar campos tipo JWT (`jwt`, `token`). Mover secretos entre la VM y Secret Manager sin imprimirlos y borrar los temporales.
- **Correos reales:** no escribirlos en documentos del repositorio (en las evidencias van como `<correo-del-propietario>`).
- **Capturas:** cuando haya una oportunidad, decir al usuario qué captura tomar con el **nombre exacto de archivo**; revisar que no tengan datos sensibles antes del commit.
- **Idioma y tono:** español, directo, sin adornos. Terminar cada mensaje con una pregunta concreta cuando haga falta una decisión.
- Detener solo los procesos que se hayan iniciado.
- Los comandos lentos (suites) se parten en trozos independientes y se corren a la vez, sin saltarse ninguna prueba ni sobrecargar el equipo.
- Las cuentas demo públicas mantienen sus contraseñas (decisión del usuario).

## 3. Estado de las etapas

| Etapa | Estado |
|---|---|
| 0 Preparación | Ejecutada en la práctica; **falta `etapa-0-preparacion/cierre.md`** y confirmar la verificación en dos pasos (MFA) del usuario raíz de AWS |
| 1 Artifact Registry | Cerrada |
| 2 GKE (laboratorio) | Cerrada; el clúster `lab-aurea` se borró |
| 3 VM + Cloud Run | En producción; **falta el pago de prueba de Stripe del usuario** y escribir `cierre.md` |
| 4 AWS (SPA) | **Cerrada** el 21/12 (commit `fc1a48f`), con pendientes del grupo |
| 5 Seguridad y observabilidad | Cerrada; pendientes H3 (correos y rol de los integrantes para IAM; propuesto Visor) y H4 (MFA del propietario de GCP) |
| 6 Pruebas técnicas | **En ejecución.** Plan P6 aprobado el 22/12. Hechos S1/S2, T1, T3, T4, T5 y M8; faltan T2, T6 y el cierre (ver 3.1) |
| 7 Operación y costos | Parcial (respaldos y restauración adelantados); falta el plan P7, tabla de costos, restauración de snapshot y MongoDB, prueba de reversión por etiqueta |

Commits recientes (rama `betta`, locales): mediciones de la etapa 6 · `5d31d68` registro de la publicación y del corte · `68462b4` arreglo de seguridad y plan P6 · `e5efcd9` guía para testers · `fc1a48f` cierre etapa 4.

### 3.1 Etapa 6: dónde quedó

Plan: `etapa-6-pruebas-tecnicas/plan.md` (métricas M1–M8, pruebas T1–T6, bloques A–F).

**Arreglo de seguridad publicado (22/12, 08:22 UTC).** `POST /auth/seleccionar-cuenta` abría sesión sin contraseña; ahora exige el `temp_token` del login. Productos sin sede responde 422 en vez de 500. API en producción: `api:v3.0.3-68462b4`. 18 comprobaciones en verde (`evidencias/publicacion-api-v3.0.3-2026-12-22.txt`). La publicación causó **502 durante unos 75 s** porque Kong conservó la IP del contenedor anterior; se resolvió con `kong reload` (procedimiento en la sección 10 del plan).

**Mediciones hechas (22/12), en `etapa-6-pruebas-tecnicas/evidencias/`:**

| Prueba | Resultado | Archivo |
|---|---|---|
| T1 carga, 10/25/40×3 usuarios | p50 77–81 ms · p95 141–155 ms · 3,2 / 8,1 / 13,0 peticiones/s · 0 % de 5xx · ningún 429 | `k6-resumenes.txt`, `k6-corrida-*.json` |
| M8 uso de la VM | CPU máx. 35,3 % · memoria máx. 47,3 % | `m8-vm-durante-carga.txt` |
| T3 SPA (30 cargas), p50 | Carga completa: CloudFront 487 ms, VM 925 ms (p95 1 034 y 977) · HTML: 239 y 167 ms | `t3-spa.csv`, `t3-t4-resumen.txt` |
| T4 preflight CORS, p50 | `OPTIONS` 51 ms · `GET` 59 ms | `t4-cors.csv` |
| T5 disponibilidad (26 h) | `/api/v1/health` 99,935 % · `/up` 99,924 % · SPA 100 % | `t5-disponibilidad.txt` |

**Antes de usar esas cifras en el informe:**
- T5: revisar cómo cuenta Google los chequeos (55 000 puntos en 26 h es más de lo esperado) y el fallo de `/up` del 21/12 a las 12:58 UTC. La ventana incluye el corte de la publicación.
- T1: no mide la capacidad máxima; se quedó bajo el límite de Kong. Los tiempos no incluyen DNS, TCP ni TLS.
- Para la disponibilidad y la carga se midió desde un solo equipo en Perú.

**Falta, en este orden:**
1. **T2, pronóstico en Cloud Run** (ya aprobado en el plan; se preguntó al usuario cuándo lanzarlo): 5 muestras en frío con 20 min sin uso entre ellas y 20 en caliente; unas 2 h; crea unos 25 pronósticos demo; el equipo encendido y nadie usando «Predicción». El guion **no está escrito todavía**.
2. **T6, suites y pruebas de humo en QA local.** Núcleo: 794/797; los 3 fallos de `AdminFlujoCajaTest` ya existían sin el arreglo, parecen depender de la hora y **hay que repetirlos de día**. Web: 360/360. Faltan ms-analítica, ms-pronóstico, `rc_pronostico`, ms-notificaciones, `verificar-despliegue.sh` y los 4 humos.
3. `resultados.md` (tablas y gráficos), `cierre.md`, README y escribir el plan P7.

**Guiones:** `restaurantcloud/scripts/carga/` (`carga-aurea.js`, `correr.sh`, `medir-spa-cors.py`).

Las evidencias de T1, T3, T4, T5 y M8, las dos capturas, los guiones y este documento quedaron confirmados el 22/12.

## 4. Arquitectura en producción

**URLs:** `https://app.aurea.it.com` (SPA) y `https://api.aurea.it.com` (API).

**AWS** (cuenta del plan gratuito, US$120 de crédito, región de trabajo `us-east-1`; la cuenta está dentro de una organización con política que **limita las regiones**: S3 solo permite `us-east-2`):
- S3 `aurea-spa-353728888838-us-east-2` (privado, solo lectura desde CloudFront por OAC `EBH0YAXXKORK1`).
- CloudFront distribución `E2T90SO9JTQYNZ` (`d3qouvt6cyk1y2.cloudfront.net`), alias `app.aurea.it.com`, 403 y 404 → `index.html`; política de cabeceras propia `58f3e835-155a-4e5b-ada4-634b9f49903b`.
- ACM `us-east-1`, certificado de `app.aurea.it.com` emitido.
- Presupuesto `aurea-presupuesto-mensual` (US$5, alertas al 80 % real y 100 % previsto).
- Usuario IAM `rc-admin` (AdministratorAccess) configurado en el equipo con `aws configure`.
- AWS CLI v2 instalada en `%LOCALAPPDATA%\Programs\Amazon\AWSCLIV2` (agregar al PATH de la sesión).
- Publicar la SPA: desde `restaurantcloud/`, `DISTRIBUCION_ID=E2T90SO9JTQYNZ bash infra/aws/publicar-spa.sh` (con Git Bash y la CLI en el PATH).

**GCP** (proyecto `eloquent-optics-510915-b3`, número `929243525639`, región `southamerica-west1`, cuenta de facturación en soles):
- VM `rc-vm-prod` (e2-medium, IP 34.176.79.211, `/opt/restaurantcloud`), Docker Compose: `docker-compose.prod.yml` + `docker-compose.registro.yml` + `docker-compose.nube.yml`. Variables en `.env`: `ETIQUETA=v3.0.0-ed8ff77`, `ETIQUETA_API=v3.0.3-68462b4` (copia previa en `~/respaldo-api-v303`), `ETIQUETA_WEB=v3.0.2-1c3d2ba`, `SITIO_API=https://api.aurea.it.com`, `KONG_CORS_ORIGENES=https://app.aurea.it.com`, `LOG_CHANNEL=stderr`.
- Caddy (TLS) → Kong 3.9.1 → núcleo Laravel (`apps/api`), `ms-analitica`, `ms-notificaciones`; PostgreSQL ×3, MongoDB, Redis y MinIO en la VM; RLS con FORCE.
- Cloud Run `rc-pronostico` (ms-pronóstico), Artifact Registry `rc-registro`, buckets de modelos y respaldos, Secret Manager (3 secretos).
- Observabilidad: Ops Agent, métricas basadas en logs, chequeos de disponibilidad (`Aurea API /up`, `Aurea API /api/v1/health`, `Aurea SPA en CloudFront (/)`), panel «Áurea · Operación», alertas A1 (API o VM caída), A2 (login bloqueado; **la única disparada de verdad**), A3, A4 y A5 (SPA caída).
- **Respaldo en caliente:** el contenedor `web` de la VM conserva la SPA y el sitio `app.` en Caddy. Reversión de la SPA: en Namecheap borrar el `CNAME` de `app` y crear `A app → 34.176.79.211`.
- DNS en **Namecheap** (Advanced DNS): `A api`, `CNAME app` (→ CloudFront, TTL 300), `CNAME` de validación de ACM. Hay que operar los cambios de DNS el usuario.

## 5. Particularidades técnicas que ahorran tiempo

- **gcloud en PowerShell:** `$env:Path += ";C:\Users\chuiz\AppData\Local\Google\Cloud SDK\google-cloud-sdk\bin"`. El usuario hace `gcloud auth login` por su cuenta.
- **Scripts a la VM:** `gcloud compute ssh/scp` con PuTTY no reenvía stdin ni acepta `~/` como destino. Escribir scripts con **saltos de línea LF** (`sed -i 's/\r$//'`), copiarlos con `scp` a la ruta completa `rc-vm-prod:/home/escorpioyvirgo18_gmail_com/<archivo>` (`--zone=southamerica-west1-a --tunnel-through-iap`) y ejecutar `bash ~/script.sh; rm -f ~/script.sh`. Los scripts creados con `Set-Content -Encoding ascii` en PowerShell traen CRLF y fallan.
- **Git Bash en Windows:** convierte rutas como `/index.html` o `/web/dist`; usar `MSYS_NO_PATHCONV=1`. `aws` en Windows no lee `file:///tmp/...`: usar `cygpath -m "$TEMP"`.
- **Monitoring y Logging por REST** (`Invoke-RestMethod` con `Authorization: Bearer $(gcloud auth print-access-token)` y `X-Goog-User-Project`); PowerShell 5.1 pierde las tildes si se envía JSON sin UTF-8: enviar los bytes con `application/json; charset=utf-8`. El host de un chequeo de disponibilidad no se puede modificar: hay que crear uno nuevo.
- **PowerShell:** `bash` apunta a WSL sin distribución; usar la herramienta Bash (Git Bash) para scripts de shell. Docker Desktop debe estar encendido para construir imágenes.
- **Publicar solo la API:** `APP_VERSION=v3.0.x bash infra/registro/publicar-imagenes.sh api` (con `PROYECTO`), cambiar `ETIQUETA_API` en la VM, `up -d --no-build --no-deps api queue scheduler`, **`docker exec restaurantcloud-kong-1 kong reload`** y comprobar `/up` desde fuera.
- **Pruebas del núcleo en local:** contenedores `restaurantcloudIA_db`, `_redis`, `_minio` y `_api`; `docker exec restaurantcloudIA_api vendor/bin/phpunit`. Se pueden correr en paralelo clonando `restaurantcloud_test` como plantilla y dando a cada parte su base y su `REDIS_PREFIX` (borrarlas al terminar).
- **Los tokens:** el login entrega `token` (núcleo) y `jwt` (ms-analítica y ms-notificaciones, ~10 min). Que `/auth/me` dé 401 con `jwt` es lo correcto, no un fallo.
- Git avisa de LF→CRLF: es inofensivo.
- **La clave pública de Stripe no se compila en la SPA:** la entrega la API (`stripe_public_key`).
- **Nombre de marca:** el remitente de los correos usa `ÁUREA` en seis archivos y en el compose; el usuario comentó que «AUREA no lleva tilde». Decisión pendiente.

## 6. Pendientes, por responsable

**Del usuario / grupo**
- Capturas de la etapa 6: `captura-pru-01-k6-resumen.png` y `captura-pru-02-panel-durante-carga.png` **ya están** (revisadas, sin datos sensibles). En la del panel, los 23 errores 5xx y la disponibilidad de 98,3 % en la última hora son del **corte al publicar la API**, no de la carga: hay que decirlo al usarla. Falta `captura-pru-03-cloud-run-latencia.png` (métricas de `rc-pronostico`, **después** de T2).
- Opcional: si llegó un correo de la alerta A1 por el corte del 22/12 a las 03:22 (Lima), guardar `captura-obs-10-alerta-A1.png` en la carpeta de capturas de la etapa 5.
- Capturas de la etapa 4: `captura-aws-01-presupuesto.png` a `captura-aws-06-spa-desde-cloudfront.png` (descripción en `etapa-4-segunda-plataforma/cierre.md`, sección 5).
- Pago de prueba con Stripe (tarjeta `4242 4242 4242 4242`, registro del propietario) → luego se verifica el cobro y la suscripción en la base.
- Equipo de pruebas: recorrer `pruebas-funcionales-testers.md`. No coincidir con la carga ni con T2.
- MFA del usuario raíz de AWS y del propietario de GCP; correos y rol de los integrantes para el IAM de GCP; decisión de la tilde; decisión de pasar AWS y GCP a plan de pago tras el 29/12.

**De Claude**
1. Terminar la etapa 6 (sección 3.1).
2. Etapa 7: plan P7, tabla de costos (GCP y AWS, etiqueta `app=restaurantcloud`), restauración de snapshot y de MongoDB, prueba de reversión por etiqueta de imagen, y confirmar el día de la entrega que GKE sigue apagado y las URL responden.
3. Cierres de las etapas 0 y 3 (`cierre.md`).
4. Opcionales: ocultar `X-Powered-By`; revisar los dos buckets de App Engine; excluir los logs ruidosos de MongoDB; `X-Request-Id` en el log de acceso de Kong.

## 7. Qué NO afirmar en el informe (limitaciones ya registradas)

- No es multicloud con alta disponibilidad: dos puntos de falla (GCP y AWS).
- De las alertas solo A2 se disparó de verdad (comprobado); A1, A3, A4 y A5 están configuradas y no se afirma que se probaran, salvo que aparezca evidencia de A1 por el corte del 22/12. Los 5xx de la etapa 5 fueron simulados.
- Los archivos de los usuarios siguen en MinIO dentro de GCP, no en S3 (A-07, trabajo futuro).
- La trazabilidad por `X-Request-Id` llega hasta Kong.
- Solo se afirman medidas técnicas sobre la Ley 29733; el texto legal no se verificó.
- La prueba de punta a punta en un navegador la hace el equipo de pruebas, no Claude.

## 8. Cómo retomar

1. Leer `implementacion/doc-despliegue/README.md` y `etapa-6-pruebas-tecnicas/plan.md`.
2. `git status` y `git log --oneline -5`: el árbol debe estar limpio y el último commit ser el de las mediciones de la etapa 6.
3. Comprobar que producción responde (`https://app.aurea.it.com/`, `https://api.aurea.it.com/up`).
4. Siguiente paso: **T2** (acordar el momento con el usuario) y luego T6.
