# Capítulo VI: Integración de Inteligencia Artificial (Nuevo — 3.1-7 y 3.3)

Fuente principal consolidada: [`../06-protocolo-ia/resumen-protocolo-experimental.md`](../06-protocolo-ia/resumen-protocolo-experimental.md), [../../model-ia/CONTRATO.md](../../model-ia/CONTRATO.md) y [../../doc-2u/03-prediccion-en-locales-nuevos.md](../../doc-2u/03-prediccion-en-locales-nuevos.md).

## 6.1 Objetivo funcional
Pronosticar la demanda diaria por plato para los próximos 7 días y sugerir la reposición de insumos a 3, 5 o 7 días (`CU-ADMIN-07` y `CU-PROP-08`), incorporando incertidumbre cuantílica (`P90 − P50`).

## 6.2 Modelo elegido
- **`HistGradientBoostingRegressor`** (regresión cuantílica P50 y P90, `scikit-learn 1.7.2`, serializado con `skops 0.13.0`), compartido con entrenamiento mediante el paquete `rc_pronostico` para garantizar cero sesgo entre entrenamiento e inferencia.
- Comparado contra *baseline* ingenuo estacional y media móvil de 4 semanas.

## 6.3 Entradas y salidas (`CONTRATO.md v0.3`)
- **Entradas:** `jornada_actual`, lista de platos activos, cierres futuros del local (`JornadaOperativaService`) y serie continua de 365 días desde `ms-analitica`; variables de rezago, medias móviles, día de semana y feriados (`holidays==0.109`).
- **Salidas:** `P50`, `P90`, `metodo` (`modelo`, `baseline` o `sin_historial`), `nivel` (0–3) y `dias_con_ventas`.

## 6.4 Datos (reales y sintéticos)
- **Stuttgart (real, público):** 765 días × 7 platos (DOI, licencia y SHA-256 verificados en `model-ia/dataset/stuttgart/FICHA.md`).
- **ÁUREA (sintético reproducible):** 730 días × 20 platos generados con `python -m app.sinteticos generar --perfil aurea_v1 --semilla 2026`.

## 6.5 Persistencia y trazabilidad
- En `ms-pronostico`: `modelo_version` (SHA-256, métricas, estado `vigente`), `ejecucion` y `prediccion` (solo inserción).
- En Laravel: `solicitud_pronostico` y `recomendacion_reposicion` (guarda `consumo_previsto`, `margen_seguridad`, `stock_al_calcular`, `prioridad`, `estado` y auditoría `decidido_por` / `decidido_en`).

## 6.6 Manejo de errores y niveles (0 a 3)
- Niveles progresivos para locales nuevos: 0 (sin ventas), 1 (< 28 días), 2 (≥ 28 días sin modelo), 3 (modelo propio; reserva mínima 35 % en días `baseline`).
- Respaldo automático al *baseline* si el artefacto `.skops` falla verificación; `503`/`504` controlado si `ms-pronostico` o `ms-analitica` no responden.

## 6.7 Protección de datos y 6.8 Revisión humana
- Ninguna tabla ni evento hacia la IA contiene nombres de comensales, DNI, RUC ni tarjetas.
- **La IA nunca compra automáticamente:** el administrador acepta, ajusta o descarta cada sugerencia (`PATCH /reposiciones/{id}` o lote atómico) y prellena la ficha de compra (`CU-ADMIN-06`). Incluir capturas de [`../07-pruebas-y-evidencias/capturas-ui/`](../07-pruebas-y-evidencias/capturas-ui/).
