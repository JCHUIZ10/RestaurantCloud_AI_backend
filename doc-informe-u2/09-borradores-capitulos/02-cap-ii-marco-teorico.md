# Capítulo II: Marco teórico

## 2.1 Antecedentes (Corregir)
- Eliminar el texto residual **`– luego editar`** en la cita de `(Chiroque Huamanchumo, 2025)`.

## 2.2.1 a 2.2.4 (Mantener)
- Se conserva íntegro el marco conceptual de la Unidad I.

## 2.2.5 a 2.2.8 (Agregar — nuevos fundamentos teóricos de la Unidad II)

### 2.2.5 Arquitectura de microservicios, CQRS, Outbox y API Gateway
- **Microservicios:** Descomposición por capacidades de negocio con bases de datos independientes (sin *joins* ni claves foráneas entre servicios).
- **Patrón Outbox Transaccional y CQRS:** Garantiza que el núcleo publique eventos de dominio (`venta.registrada`, `comprobante.anulado`, etc.) dentro de la misma transacción ACID y que el servicio de analítica mantenga un modelo optimizado para lectura.
- **API Gateway y SSE:** Punto de entrada único (Kong) para enrutamiento, validación de JWT RS256, CORS y *rate-limiting*, más *Server-Sent Events* (SSE) para notificaciones unidireccionales en tiempo real.

### 2.2.6 Contenedores y orquestación (Docker, Artifact Registry y Kubernetes/GKE)
- **Contenedorización multietapa:** Imágenes autocontenidas e inmutables etiquetadas por versión y *commit*.
- **Registro de artefactos:** Artifact Registry en GCP como repositorio privado de imágenes Docker.
- **Orquestación en Kubernetes (GKE):** Conceptos de `Pod`, `Deployment` y `Service` para escalado y disponibilidad.

### 2.2.7 PaaS y Serverless (Cloud Run)
- Diferencia entre IaaS (VM Compute Engine), PaaS (App Engine) y Serverless basado en contenedores (**Cloud Run**), justificando este último para servicios *stateless* de inferencia como `ms-pronostico` (escala a cero).

### 2.2.8 Pronóstico de demanda con aprendizaje automático
- Series de tiempo en restaurantes (estacionalidad semanal, feriados, cierres vs. ceros reales).
- Regresión cuantílica con *Gradient Boosting* (**`HistGradientBoostingRegressor`**, cuantiles P50 y P90) frente a métodos de referencia (*baseline* ingenuo estacional y media móvil de 4 semanas) y métricas `MAE`, `RMSE`, `MASE`, `WAPE` y cobertura `P90`.
