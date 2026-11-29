# Capítulo VIII: Implementación y pruebas (antes Capítulo V)

## 8.1 Implementación (Corregir y ampliar)
- **Correcciones obligatorias:**
  - Título: cambiar `CAPTIULO V` → **`CAPÍTULO VIII`**.
  - Unificar versión de Laravel según `restaurantcloud/apps/api/composer.json`: **PHP `8.3` / Laravel `13.17` / Octane `2.21`**.
  - Corregir pie de Figura 8: `Ejemplo del uso del rsl` → **`Ejemplo del uso de RLS`**.
- **Tecnologías nuevas incorporadas en Unidad II:**
  - Python `3.12`, FastAPI, SQLAlchemy 2 Core, Alembic, `scikit-learn 1.7.2`, `skops 0.13.0`, `holidays 0.109`, `pyjwt[crypto]`.
  - Node.js `22`, TypeScript `5.9`, Fastify `5.12`, MongoDB (`mongodb 7.8`), `jose`.
  - Kong `3.9.1`, Caddy `2.8.4`, Vitest, Recharts `2.15.4`, Playwright.

## 8.2 Pruebas funcionales y regresión (Corregir)
- Usar [`../07-pruebas-y-evidencias/resumen-regresion-y-suites.md`](../07-pruebas-y-evidencias/resumen-regresion-y-suites.md) para reportar los resultados reales con fecha de PHPUnit, `pytest` (`ms-analitica`, `rc_pronostico`, `ms-pronostico`), `vitest` (`ms-notificaciones`, `apps/web`).
- Reemplazar la Tabla 94 antigua por [`../07-pruebas-y-evidencias/casos-prueba-ampliados.csv`](../07-pruebas-y-evidencias/casos-prueba-ampliados.csv) que incluye las columnas separadas **«Datos de entrada»** y **«Resultado obtenido»**.

## 8.3 Pruebas de integración (3.1-9 — `LISTO PARA REDACTAR`)
- Documentar los 4 scripts de humo (`smoke-analitica.sh`: 38, `smoke-pronostico.sh`: 108, `smoke-gateway.sh`: 138, `smoke-notificaciones.sh`: 129) y `verificar-despliegue.sh` (**413 comprobaciones** + cierre de 11 puertos internos + `X-Forwarded-For`).
- Incluir capturas de las pantallas nuevas (`../07-pruebas-y-evidencias/capturas-ui/`).
