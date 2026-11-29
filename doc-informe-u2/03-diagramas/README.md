# Diagramas del Informe — Unidad II (`03-diagramas/`)

Todos los diagramas del informe se mantienen **versionados como texto editable** en [`fuentes/`](fuentes/) (notación Mermaid) y se exportan a **PNG y SVG** en [`exportados/`](exportados/) para insertarse directamente en Word sin pérdida de resolución.

## Catálogo de diagramas

| Archivo fuente | Diagrama | Capítulo del informe |
|---|---|---|
| `01-arquitectura-distribuida.mmd` | Arquitectura distribuida completa (Caddy, Kong, Laravel, 3 microservicios, datos, síncrono vs. asíncrono) | Cap. V (5.1) — reemplaza Fig. 7 y Fig. 9 |
| `02-secuencia-pronostico-reposicion.mmd` | Secuencia completa de pronóstico IA y reposición asistida | Cap. V (5.4) y Cap. VI |
| `03-secuencia-reportes-kong-jwt.mmd` | Secuencia de autenticación JWT RS256 y consulta de reportes por Kong | Cap. V (5.4) y Cap. IX |
| `04-secuencia-notificaciones-sse.mmd` | Secuencia de publicación Outbox HMAC, persistencia MongoDB y flujo SSE | Cap. V (5.4) y Cap. VIII |
| `05-proceso-negocio-reposicion-ia.mmd` | Flujo funcional de negocio «Pronóstico y reposición de insumos» | Cap. IV (4.1) |
| `06-arquitectura-objetivo-nube.mmd` | Arquitectura objetivo de despliegue y migración a GCP | Cap. VII (7.5 Plan de Migración) |
