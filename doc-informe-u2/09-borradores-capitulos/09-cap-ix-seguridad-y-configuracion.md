# Capítulo IX: Seguridad y configuración (Nuevo — 3.1-12)

> **Criterio de autenticidad (Sección IX de la guía):** Documentar estrictamente lo implementado y verificado al 29/11/2026. La Etapa 9 (`rc_app` sin `BYPASSRLS` en Laravel) queda diferida para la Unidad III / Semana 16 y **no** debe presentarse como completada.

## 9.1 Variables de entorno y secretos (`LISTO PARA REDACTAR`)
- Ningún secreto real se versiona en Git (`.env*.example` con plantillas en 9 grupos; claves de prueba Stripe retiradas de `phpunit.xml`).
- Scripts `scripts/generar-env.sh` y `generar-env.ps1` generan `APP_KEY`, contraseñas aleatorias, secretos HMAC y par de llaves RSA (`php artisan jwt:claves`) sin intervención manual.
- Uso previsto de **Secret Manager** e IAM en GCP para el despliegue productivo.

## 9.2 Aislamiento multiempresa (`DIFERIDO POST-U2` en núcleo · `LISTO` en microservicios)
- **Lo ya verificado en los 3 microservicios:**
  - `analitica_app` y `pronostico_app` operan en PostgreSQL sin privilegios DDL (verificado `permission denied` ante `UPDATE`/`DELETE` en `ejecucion` y `prediccion`).
  - `notificaciones_app` opera en MongoDB con rol propio limitado (`find`, `insert`, `update`, `remove`) sobre `notificaciones` sin poder saltarse el `$jsonSchema` estricto.
  - Todas las consultas en `ms-analitica` y `ms-notificaciones` filtran obligatoriamente en la capa de datos por `empresa_id` y `local_id` del JWT (verificado por pruebas de aislamiento cruzado).
- **Estado real en el núcleo Laravel:** Las políticas RLS están definidas en `restaurantcloud/apps/api/database/sql/04_rls_security.sql`, pero la migración de la conexión de la API a un rol sin `BYPASSRLS` (`rc_app`, **Etapa 9**) queda planificada para la Semana 16.

## 9.3 Control de acceso a las APIs (`LISTO PARA REDACTAR`)
- **Borde y Proxy:** Solo Caddy publica `80`/`443` y sobrescribe `X-Forwarded-For {remote_host}` (verificado en `verificar-despliegue.sh`).
- **API Gateway (Kong):** Valida firma RS256, `exp` (≤ 15 min), aplica *rate-limiting* (120/min) y responde `404` ante `/interno` y `/health`.
- **Microservicios:** Validación doble de JWT (`iss`, `aud`, `rol`, `modulos`, `X-Local-Id` solo para propietario) y autenticación servidor-a-servidor en `/interno/*` mediante **HMAC-SHA256** (`X-Timestamp` con tolerancia de ±5 min y `X-Firma` sobre bytes exactos).
