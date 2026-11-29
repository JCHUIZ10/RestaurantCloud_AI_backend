# ADR-002: `ms-analitica` en Python/FastAPI con patrón CQRS y PostgreSQL propio

- **Estado:** Aceptada
- **Contexto:** El caso de uso `CU-ADMIN-13` (reportes de ventas, horas punta, ingeniería de menú y desempeño) y la alimentación de series históricas para la IA requieren agregaciones sobre meses de ventas.
- **Decisión:** Implementar `ms-analitica` en Python 3.12 + FastAPI + SQLAlchemy Core + PostgreSQL propio (`analitica_app` sin privilegios DDL), aplicando el patrón **CQRS**: el núcleo escribe transacciones y emite `venta.registrada`, `comprobante.anulado` y `pedido.anulado`, mientras `ms-analitica` consolida agregados e idempotencia (`evento_procesado`) en su propia base.
- **Justificación tecnológica:** FastAPI ofrece tipado Pydantic, generación automática de OpenAPI y ecosistema Python nativo para analítica de series. PostgreSQL permite `generate_series` para series continuas sin huecos y bloqueos por comprobante ante eventos desordenados.
- **Consecuencias:** Los 4 reportes responden en `< 0,1 s` sin impactar la base operativa del POS, y la IA obtiene series limpias de 730 días en `0,16 s`.
