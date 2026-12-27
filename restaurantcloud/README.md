# RestaurantCloud: estructura de aplicaciones

Este directorio es el punto de entrada de la plataforma y contiene sus componentes desplegables.

```text
apps/api                  API modular en Laravel; único escritor de la base principal (MySQL o MariaDB).
apps/web                  SPA React 18 + TypeScript (Vite); consume REST `/api/v1` y SSE.
services/analitica        Reportes de ventas y series para el pronóstico (FastAPI, base propia).
services/pronostico       Pronóstico de demanda y reposición (FastAPI, base propia).
services/notificaciones   Avisos en vivo por SSE (Node.js, MongoDB).
infra                     Docker, Kong, bases de datos y despliegue (hosting, AWS y GCP).
scripts                   Preparación del entorno y pruebas.
docs                      Guías de operación y reglas de negocio.
```

## Reglas de organización

- Cada dominio de `apps/api/app/Domains` conserva sus acciones, reglas, DTOs, Policies, eventos y persistencia. No crear módulos técnicos globales para lógica de negocio.
- Las rutas HTTP son delgadas y versionadas bajo `/api/v1`; las reglas críticas se ejecutan en acciones o servicios transaccionales.
- MySQL no tiene seguridad por filas (RLS): cada consulta de la API debe filtrar por la empresa del usuario autenticado. El frontend nunca suministra la empresa.
- Las mutaciones críticas registran eventos en Outbox, que los envía firmados (HMAC) a analítica y notificaciones.
- Cada microservicio usa su propia base y no escribe en la principal. En el hosting, pronóstico guarda sus resultados por una API privada de Laravel.
- El frontend se organiza por dominio en `src/modules`; las piezas reutilizables van en `shared` o `components`.

## Puesta en marcha

Laravel vive en `apps/api` y React/Vite en `apps/web`. No instalar dependencias ni generar código en la raíz del repositorio. La instalación local está en el [README principal](../README.md) y la del hosting en [infra/hosting](infra/hosting/README.md).
