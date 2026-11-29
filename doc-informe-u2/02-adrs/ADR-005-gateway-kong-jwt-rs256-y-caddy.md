# ADR-005: API Gateway Kong DB-less + JWT RS256 del núcleo + Caddy

- **Estado:** Aceptada
- **Contexto:** Con 4 servicios HTTP (núcleo + 3 microservicios), el frontend necesita un punto de entrada único, políticas de *rate-limiting*, CORS centralizado y autenticación sin acoplar los microservicios a la sesión Redis de Laravel.
- **Decisión:**
  1. Usar **Kong 3.9.1** en modo **DB-less** (`kong.yml.plantilla` generada al arrancar) como API Gateway interno que enruta `/api/v1/*`, bloquea `/interno` y `/health` (404), aplica CORS y límites (120 req/min a analítica y notificaciones) y valida JWT.
  2. Emitir en Laravel (`App\Support\JwtRs256`) un **JWT RS256** de vida corta (10 min, máx. 15 min) renovable sin rotar la sesión (`POST /auth/token-servicios`), validado doblemente por Kong y por cada microservicio con la clave pública.
  3. Colocar **Caddy 2.8.4** delante de Kong en despliegue (`docker-compose.prod.yml`) para servir la SPA, gestionar TLS automático en producción y sobrescribir `X-Forwarded-For` (`{remote_host}`).
- **Consecuencias:** La superficie pública se reduce a los puertos `80`/`443` de Caddy (11 puertos internos aislados) y los microservicios verifican `empresa_id`, `local_id`, `rol` y `modulos` sin consultar la BD del núcleo.
