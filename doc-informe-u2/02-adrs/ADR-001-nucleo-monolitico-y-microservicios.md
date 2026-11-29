# ADR-001: Núcleo transaccional en Laravel + 3 microservicios por capacidades nuevas

- **Estado:** Aceptada
- **Contexto:** El producto de la Unidad I es un monolito modular en Laravel 13 (PHP 8.3) donde salón, cocina, caja, inventario y reservas comparten transacciones ACID (por ejemplo, cobrar emite comprobante, descuenta stock y actualiza caja en una misma transacción).
- **Decisión:** Conservar el núcleo transaccional en Laravel sin fragmentarlo y extraer únicamente **capacidades nuevas** en 3 microservicios independientes (`ms-analitica`, `ms-pronostico`, `ms-notificaciones`), cada uno con su propia base de datos y comunicación exclusiva mediante API estrecha (`/interno` firmado con HMAC-SHA256) y eventos del patrón *Outbox* (`outbox_entrega`).
- **Alternativas descartadas:**
  - *Partir pedidos, caja e inventario en microservicios:* exigiría transacciones distribuidas (Sagas complejas) con riesgo directo sobre el cobro en hora punta.
  - *Mantener todo en Laravel:* no cumple el requisito de arquitectura distribuida ni aísla las consultas analíticas/ML del POS.
- **Consecuencias:** El POS sigue operando aunque un microservicio caiga (degradación controlada con pausas en `outbox_entrega`), y no existen `JOIN` ni claves foráneas entre bases.
