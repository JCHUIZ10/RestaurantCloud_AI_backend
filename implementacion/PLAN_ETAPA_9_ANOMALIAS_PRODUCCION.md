# Etapa 9: cerrar las anomalías antes de producción

## Contexto
Las fases A–E (RLS con el rol `rc_app`) están en `betta`, sin push. Quedan dudas antes de producción.
Al leer la evidencia de los dos humos fallidos se vio la causa:

- La base de analítica de desarrollo solo tiene ventas de **hoy** (las crea `smoke-analitica`), sin histórico.
- Gateway (6 fallos): el periodo 10/11–09/12 tiene 0 cuentas. Es falta de datos.
- Pronóstico (21 fallos): `smoke-pronostico.sh` mira `max(fecha_operativa)` **incluyendo hoy**, cree que el
  histórico está al día y no lo completa; ÁUREA queda en nivel 0 y el resto cae en cascada.
  `qa-preparar.sh/.ps1` tienen la misma comprobación. Es un error de los scripts, no de RLS (falta confirmarlo
  repitiendo los humos).

Resultado buscado: humos en verde, las rutas HTTP probadas bajo RLS, la API sin credenciales de superusuario
y una lista corta de comprobaciones previas al despliegue ejecutadas.

Un commit por paso, sin `Co-Authored-By`, sin push. Rutas relativas a `restaurantcloud/`.

## 1. Humos de gateway y pronóstico
- En `scripts/smoke-pronostico.sh`, `scripts/qa-preparar.sh` y `.ps1`: calcular el último día con
  `and fecha_operativa <= ayer`. El cargador (`services/analitica/app/sinteticos/cargador.py`,
  `ultimo_dia_cargado`) ya lo hace así y completa el histórico.
- Ejecutar `smoke-pronostico.sh` (carga el histórico en la base de desarrollo) y después `smoke-gateway.sh`.
- Si algo sigue fallando, investigarlo antes de continuar.

## 2. Las pruebas HTTP de toda la suite bajo `rc_app`
Hoy la suite corre como `saas_admin` y no detecta una ruta sin contexto.
- En `apps/api/tests/TestCase.php`, un modo opcional (`RLS_HTTP=1`): sobrescribir `call()` para que cada
  petición limpie `app.*`, haga `SET LOCAL ROLE rc_app` y al terminar restaure rol y contexto. Reutiliza la
  técnica de `tests/Feature/RlsAislamientoTest.php`. Los datos de prueba se siguen creando como `saas_admin`.
- `docker exec -e RLS_HTTP=1 restaurantcloudIA_api php artisan test --compact`
- Cada fallo se clasifica: hueco real (se envuelve con `App\Support\ContextoBd`) o artefacto de la prueba.
- No cubre jobs, comandos ni servicios llamados directamente desde una prueba.

## 3. Bloqueo huérfano del scheduler
`apps/api/routes/console.php` usa `withoutOverlapping()`, cuyo bloqueo dura 24 h si el proceso muere a medias.
Poner caducidad: 5 minutos en las dos tareas de cada minuto y 60 en las diarias.

## 4. Sacar las credenciales de `saas_admin` del contenedor `api`
- Servicio de un solo uso `migraciones` en `docker-compose.yml` y `.prod.yml`, siguiendo el patrón de
  `analitica-migraciones`. Es el único con `DB_ADMIN_*`; `api` depende de él con `service_completed_successfully`.
- `infra/docker/entrypoint.sh`: rol `migrar` (en desarrollo instala Composer si falta, porque correrá antes que
  `api`); quitar la migración del rol `api`; permitir ejecutar un comando suelto.
- `test-db-reset.sh`, `schema-check.sh` y `qa-preparar.sh/.ps1`: sus `migrate` y `db:seed` pasan a
  `docker compose run --rm migraciones ...`.

## 5. Comprobaciones previas al despliegue
- `scripts/verificar-despliegue.sh`: fallar si el rol de la API es superusuario o tiene `BYPASSRLS`, o si el
  contenedor `api` tiene `DB_ADMIN_PASSWORD`.
- QA desde volumen vacío (`qa-reiniciar` **borra los datos de QA**: confirmar antes de ejecutarlo).
- Comparar con `EXPLAIN ANALYZE` los reportes de caja y administración como `saas_admin` y como `rc_app`.
- A mano en el navegador (lo hace el usuario): login, registro, comprobante QR y PDF, empresa suspendida,
  carta pública, propietario con dos sedes.

## Fuera de alcance
- Que una empresa suspendida pueda iniciar sesión no es un fallo: el propietario debe poder entrar a
  regularizar el pago (`TenantContext` solo le deja «Mi suscripción»).
- Despliegue en GCP y push.
- Las secciones del informe que aún dicen «diferido» (decisión aparte).

## Verificación
Suite completa normal y con `RLS_HTTP=1`; `RlsAislamientoTest`; `test-db-reset.sh`; `schema-check.sh`;
los 4 humos; `qa.sh` desde cero; `verificar-despliegue.sh`; pint sobre los PHP tocados.
