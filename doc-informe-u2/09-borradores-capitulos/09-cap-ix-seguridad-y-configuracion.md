# Capítulo IX: Seguridad y configuración (Nuevo — 3.1-12)

> **Criterio de autenticidad (Sección IX de la guía):** Documentar estrictamente lo implementado y verificado. El resto del capítulo corresponde al 29/11/2026; la sección 9.2 se actualizó al 10/12/2026 con la Etapa 9 (RLS en el núcleo), verificada en el entorno local. No se ha desplegado en la nube.

## 9.1 Variables de entorno y secretos (`LISTO PARA REDACTAR`)
- Ningún secreto real se versiona en Git (`.env*.example` con plantillas en 9 grupos; claves de prueba Stripe retiradas de `phpunit.xml`).
- Scripts `scripts/generar-env.sh` y `generar-env.ps1` generan `APP_KEY`, contraseñas aleatorias, secretos HMAC y par de llaves RSA (`php artisan jwt:claves`) sin intervención manual.
- Uso previsto de **Secret Manager** e IAM en GCP para el despliegue productivo.

## 9.2 Aislamiento multiempresa (`LISTO PARA REDACTAR` · verificado en entorno local)
- **En los 3 microservicios:**
  - `analitica_app` y `pronostico_app` operan en PostgreSQL sin privilegios DDL (verificado `permission denied` ante `UPDATE`/`DELETE` en `ejecucion` y `prediccion`).
  - `notificaciones_app` opera en MongoDB con rol propio limitado (`find`, `insert`, `update`, `remove`) sobre `notificaciones` sin poder saltarse el `$jsonSchema` estricto.
  - Todas las consultas en `ms-analitica` y `ms-notificaciones` filtran obligatoriamente en la capa de datos por `empresa_id` y `local_id` del JWT (verificado por pruebas de aislamiento cruzado).
- **En el núcleo Laravel (aislamiento en dos capas):**
  - **Primera capa:** la aplicación filtra por empresa y sede.
  - **Segunda capa, Row-Level Security de PostgreSQL:** políticas en 42 tablas con `FORCE ROW LEVEL SECURITY`. Sin contexto de empresa o sede, la base no devuelve filas.
  - La API, la cola y el scheduler se conectan con el rol `rc_app` (sin superusuario, sin `BYPASSRLS` y sin ser dueño de tablas). El administrador de la base se reserva para migraciones y semillas.
  - Cada solicitud fija su contexto dentro de una transacción (`TenantContext`; `ContextoBd` para rutas públicas, cola y comandos).
- **Evidencia (10/12/2026):** `RlsAislamientoTest` comprueba que un propietario no lee, modifica ni inserta datos de otra empresa aunque la consulta no filtre; la suite completa del núcleo pasa (759 pruebas).
- **Corrección respecto a la versión anterior:** antes de la Etapa 9 las políticas estaban definidas pero **no se aplicaban**, porque la API se conectaba como superusuario.
- **Límites a declarar:** no se ha probado en producción ni medido su efecto en el rendimiento; el contenedor `api` conserva las credenciales de administrador para migrar; el acceso público de una sede alcanza las tablas de esa sede, no solo el documento consultado.

## 9.3 Control de acceso a las APIs (`LISTO PARA REDACTAR`)
- **Borde y Proxy:** Solo Caddy publica `80`/`443` y sobrescribe `X-Forwarded-For {remote_host}` (verificado en `verificar-despliegue.sh`).
- **API Gateway (Kong):** Valida firma RS256, `exp` (≤ 15 min), aplica *rate-limiting* (120/min) y responde `404` ante `/interno` y `/health`.
- **Microservicios:** Validación doble de JWT (`iss`, `aud`, `rol`, `modulos`, `X-Local-Id` solo para propietario) y autenticación servidor-a-servidor en `/interno/*` mediante **HMAC-SHA256** (`X-Timestamp` con tolerancia de ±5 min y `X-Firma` sobre bytes exactos).
