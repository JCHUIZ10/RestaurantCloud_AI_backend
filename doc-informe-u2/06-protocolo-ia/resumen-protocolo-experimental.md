# Protocolo Experimental y Resultados de IA (`06-protocolo-ia/`)

Insumo consolidado para los **Capítulos VI (Integración de IA)** y **X (Investigación en desarrollo)** del informe de Semana 11, a partir de [../../model-ia/DECISIONES.md](../../model-ia/DECISIONES.md), [../../model-ia/CONTRATO.md](../../model-ia/CONTRATO.md) y `model-ia/resultados/`.

---

## 1. Pregunta y objetivo refinados (`10.1`)

- **Pregunta:** ¿En qué medida un modelo tabular de *gradient boosting* cuantil (`HistGradientBoostingRegressor`, P50 y P90) entrenado con rezagos, medias móviles y calendario supera al pronóstico ingenuo estacional (y a la media móvil de 4 semanas) para predecir la demanda diaria por plato a horizontes de 2 a 8 días en restaurantes?
- **Objetivo:** Implementar, evaluar sin fuga de datos y desplegar un servicio de pronóstico por plato (`ms-pronostico`) que alimente la reposición sugerida de insumos (`CU-ADMIN-07`) con reserva de incertidumbre (`P90 − P50`) y trazabilidad auditable bajo revisión humana.

## 2. Datasets (`10.3`)

| Dataset | Tipo | Origen y trazabilidad | Tamaño / Periodo | Tratamiento especial |
|---|---|---|---|---|
| **Stuttgart** (referencia científica) | **Real, público** | [model-ia/dataset/stuttgart/FICHA.md](../../model-ia/dataset/stuttgart/FICHA.md) (DOI, licencia y SHA-256 verificados en cuaderno 01) | 765 días × 7 platos, 5 cierres, 22 feriados | Días cerrados marcados como dato faltante (`NaN`), nunca como `0` (D-05) |
| **ÁUREA** (demo y control) | **Sintético reproducible** | Generador `app.sinteticos` (`perfil=aurea_v1`, `semilla=2026`, `carta:exportar`) | 730 días × 20 platos (2024-11-18 a 2026-11-17, 39 036 ventas en carga inicial) | Sin datos personales de comensales; exporta demanda verdadera esperada (`--verdad`) para control experimental |

## 3. Protocolo experimental y prevención de fuga (`10.4`)

- **Horizonte operativo (D-03):** Pronóstico desde mañana con datos hasta ayer (`h = 2` a `8` días en operativo).
- **Sin fuga por horizonte:** En un corte `c`, una fila `(d, h)` solo entra al entrenamiento si `d + h ≤ c`; todo historial posterior al corte se descarta antes de calcular rezagos y medias móviles.
- **Evaluación con origen móvil (*rolling origin*):** 52 cortes semanales por fuente (cuaderno 05), ejecutando el conjunto de prueba **una sola vez** con la configuración congelada del ajuste (32 configuraciones en cuaderno 04: `loss="quantile"`, `learning_rate=0.05`, `max_iter=200`, `max_leaf_nodes=15`, `min_samples_leaf=50`, `random_state=2026`).
- **Puerta de calidad D-17 (`07_entrenar_y_publicar.ipynb`):** Un modelo candidato solo actualiza `vigente.json` si su `MAE` supera al ingenuo estacional en las últimas 8 semanas.

## 4. Resultados verificados del modelo (`10.5` — Métricas ML)

### Horizonte operativo (`h = 2` a `8` días)

| Fuente | Predictor | `n` | `MAE` | `RMSE` | `MASE` | `WAPE` | Sesgo | Cobertura `P90` |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| **Stuttgart (real)** | **Modelo (HistGradientBoosting)** | 2 520 | **4,850** | **7,159** | **0,794** | **0,268** | -0,813 | **86,1 %** |
| Stuttgart (real) | Ingenuo estacional | 2 520 | 6,241 | 9,152 | 1,028 | 0,345 | 0,000 | 82,8 % |
| Stuttgart (real) | Media del mismo día (4 sem.) | 2 520 | 5,095 | 7,399 | 0,836 | 0,282 | -0,099 | 82,8 % |
| **ÁUREA (sintético)** | **Modelo (HistGradientBoosting)** | 7 240 | **5,450** | **7,559** | **0,758** | **0,260** | -0,933 | **86,3 %** |
| ÁUREA (sintético) | Ingenuo estacional | 7 240 | 7,470 | 10,292 | 1,038 | 0,356 | 0,019 | 83,4 % |
| ÁUREA (sintético) | Media del mismo día (4 sem.) | 7 240 | 5,926 | 8,161 | 0,824 | 0,282 | 0,004 | 83,4 % |

- **Reducción de error frente al ingenuo estacional:** **−22,3 %** en Stuttgart (significativo en 7 de 7 platos) y **−27,0 %** en ÁUREA (significativo en 16 de 20 platos frente a la media de 4 semanas).
- **Puerta de publicación D-17 (`publicacion_modelos.md`):** Stuttgart (`5,2338` vs `6,2208` ingenuo, aprobada), ÁUREA (`4,8698` vs `6,3682` ingenuo, aprobada; candidato sabotaje `10,0582` rechazado).
- **Gráficos listos para el informe:** Todos los `.png` generados están en `model-ia/resultados/figuras/` (e.g., `stuttgart_mae_por_h.png`, `stuttgart_serie_ejemplo.png`, etc.).

## 5. Limitaciones conocidas (transparencia científica)

1. **Demanda censurada:** Los días con platos agotados subestiman la demanda real observada; queda documentado como limitación para abordar en trabajo futuro.
2. **Cobertura `P90` (86,1 % vs 90 % objetivo):** Ligera subcobertura por sesgo negativo leve; se compensa en reposición con reserva mínima del 35 % en días `baseline`.
3. **Promociones futuras:** No forman parte de las variables de entrada de la versión 1 del modelo (D-12).
