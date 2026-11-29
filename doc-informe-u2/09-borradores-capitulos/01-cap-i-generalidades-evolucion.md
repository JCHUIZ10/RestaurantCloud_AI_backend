# Capítulo I: Generalidades y evolución del producto

## 1.1 Resumen de evolución del producto (3.1-1 — Nuevo)
Copiar y adaptar la tabla de **3 columnas (Conservado / Corregido / Nuevo)** desde:
- [`../01-trazabilidad-y-cambios/bitacora-cambios-u1-a-u2.md`](../01-trazabilidad-y-cambios/bitacora-cambios-u1-a-u2.md)

Acompañar la tabla con un párrafo breve que explique cómo el sistema evolucionó sin perder estabilidad: el núcleo transaccional en Laravel (`monolito`) se conservó y los nuevos módulos analíticos, de IA y de tiempo real se construyeron como microservicios independientes (`betta`).

## 1.2 a 1.8 (Mantener con ajustes menores)
- **Resumen ejecutivo (1.2):** Agregar 1–2 frases mencionando la arquitectura distribuida (Kong + 3 microservicios) y la integración real de IA (pronóstico de demanda y reposición sugerida).
- **1.8.2 a 1.8.4 (Corrección de forma):** Cambiar «Justificación Tecnológico / Operativo / Económico» por **«Justificación Tecnológica / Operativa / Económica»**.

## 1.9 Objetivos y alcance (Corregir)
- **1.9.2 (2.º objetivo):** Corregir «agilizar la toma de y preparación de pedidos» → **«agilizar la toma y la preparación de pedidos»**. Revisar que el objetivo de API REST mencione la comunicación con microservicios.
- **1.9.3 Funcionalidades incluidas:** Renombrar a **«Funcionalidades por unidad (I, II y III)»**, separando claramente lo entregado en Semana 6 (POS, KDS, caja, inventario, reservas, carta QR, suscripción) de lo entregado en Semana 11 (reportes `CU-ADMIN-13`, pronóstico/reposición IA `CU-ADMIN-07`/`CU-PROP-08`, notificaciones SSE `CU-TRANS-01`, gateway Kong y empaquetado Docker).
- **1.9.4 Exclusiones explícitas:**
  - **Quitar** «Despliegue del motor de predicción con IA» (ya implementado en Unidad II).
  - **Aclarar Stripe:** Stripe Billing se utiliza exclusivamente para la **suscripción SaaS** de los restaurantes; lo excluido es la pasarela de cobro en línea a comensales.
