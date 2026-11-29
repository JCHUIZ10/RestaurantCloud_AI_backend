# ADR-003: `ms-pronostico` en Python/FastAPI con `rc_pronostico` y `HistGradientBoosting`

- **Estado:** Aceptada
- **Contexto:** La guía exige integrar IA en un flujo real de RestaurantCloud AI (pronóstico de demanda / reposición de insumos). Entrenar modelos dentro de una petición HTTP o mezclar librerías ML en PHP es inviable.
- **Decisión:** Separar el entrenamiento reproducible (`model-ia/` en cuadernos Jupyter con `scikit-learn 1.7.2` y `skops 0.13.0`) del servicio de inferencia (`ms-pronostico` en Python/FastAPI). Ambos comparten únicamente el paquete `rc_pronostico` para garantizar paridad exacta de variables, calendario (`holidays==0.109`) y reglas de respaldo. El modelo publicado (`HistGradientBoosting` cuantil P50/P90) se almacena en Cloud Storage (`gs://rc-modelos-demo-aurea`) y el núcleo Laravel calcula la reposición (`P50 × receta + reserva (P90 − P50) − stock`) sujeta a decisión humana.
- **Alternativas descartadas:** Llamar a un chatbot/LLM externo (no modela series tabulares de demanda ni cuantiles P90); entrenar en línea en cada petición (latencia y riesgo de fuga temporal).
- **Consecuencias:** El servicio es *stateless* respecto al modelo (ideal para Cloud Run), conserva trazabilidad auditable (`modelo_version`, `ejecucion`, `solicitud_pronostico`) y degrada a *baseline* si falta historial o falla el artefacto.
