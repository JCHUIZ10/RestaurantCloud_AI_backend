# Capítulo X: Investigación en desarrollo (3.1-13, antes 6.5)

Fuente consolidada lista para copiar tablas y cifras: [`../06-protocolo-ia/resumen-protocolo-experimental.md`](../06-protocolo-ia/resumen-protocolo-experimental.md) y [`../06-protocolo-ia/metricas-cloud-plantilla.md`](../06-protocolo-ia/metricas-cloud-plantilla.md).

## 10.1 Pregunta y objetivo refinados
- Refinar la sección `6.5.2` de Unidad I incorporando la predicción cuantílica (`P50`/`P90`) a horizontes de 2–8 días sin fuga temporal y su uso en reposición de insumos.

## 10.2 Antecedentes específicos
- Referenciar literatura de pronóstico de demanda en restaurantes/retail con *gradient boosting* y series temporales intermitentes/estacionales.

## 10.3 Dataset
- Detallar ambos conjuntos de datos: **Stuttgart** (real, público, 765 días × 7 platos) y **ÁUREA** (sintético reproducible, 730 días × 20 platos, `aurea_v1`).

## 10.4 Baseline y protocolo experimental
- Partición temporal estricta con origen móvil (*rolling origin*, 52 cortes semanales), prevención de fuga (`d + h ≤ c`), tratamiento de cierres como `NaN`, evaluación contra ingenuo estacional y media móvil de 4 semanas, y puerta de calidad D-17.

## 10.5 Métricas (separadas en dos bloques obligatorios)
1. **Métricas del modelo de IA:** Copiar las tablas de `resumen-protocolo-experimental.md` (`MAE 4,85` vs `6,24` en Stuttgart; `MAE 5,45` vs `7,47` en ÁUREA; cobertura `P90 86,1 %`) e insertar las figuras `.png` desde `model-ia/resultados/figuras/`.
2. **Métricas Cloud (separadas):** Usar `metricas-cloud-plantilla.md` con las latencias locales ya medidas (`< 0,1 s` reportes, `~1,6 s` pronóstico, `~0,6 s` SSE) y los casilleros para latencia/disponibilidad en Cloud Run (tras Etapa 8.2 / Semana 16).
