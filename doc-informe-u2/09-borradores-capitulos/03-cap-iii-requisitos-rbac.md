# Capítulo III: Ingeniería del Software y Requisitos

## 3.1 Requerimientos funcionales nuevos (Agregar)
Incorporar los requerimientos funcionales cerrados en la Unidad II (ver matriz completa en [`../01-trazabilidad-y-cambios/matriz-trazabilidad.csv`](../01-trazabilidad-y-cambios/matriz-trazabilidad.csv)):
- **Reportes analíticos (`CU-ADMIN-13`):** Resumen de ventas con comparativo, ventas por hora punta, ranking con matriz de ingeniería de menú y desempeño de mozos.
- **Pronóstico de demanda (`CU-ADMIN-07` / `CU-PROP-08`):** Generar pronóstico por plato a 3, 5 o 7 días, mostrar nivel de madurez del local (niveles 0–3) y exportar lista de compra sugerida (Excel/PDF).
- **Reposición asistida:** Calcular sugerencia por insumo (`P50 × receta + reserva (P90 − P50) − stock`), aceptar/ajustar/descartar individualmente o en lote y prellenar ficha de compra (`CU-ADMIN-06`).
- **Notificaciones en tiempo real (`CU-TRANS-01`):** Bandeja paginada por rol/usuario, contador de no leídas/críticas y entrega en vivo por SSE.

## 3.1.2 Requerimientos no funcionales (Agregar con valores reales)
- **Rendimiento:** Reportes analíticos en `< 0,1 s`; pronóstico completo en ÁUREA en `~1,6 s`; entrega de avisos SSE en `~0,6 s`–`3 s`.
- **Resiliencia y disponibilidad:** El POS sigue cobrando aunque caiga `ms-analitica`, `ms-pronostico` o `ms-notificaciones` (pausas automáticas en `outbox_entrega`, `503`/`504` controlado y respaldo a *baseline*).
- **Seguridad:** JWT RS256 (vida 10 min, máx. 15 min), firmas HMAC-SHA256 en `/interno/*`, puertos internos cerrados tras Caddy.
- **Eficiencia:** Stack completo de 15 contenedores en `~1,01 GiB` RAM en reposo.

## 3.2 Usuarios y permisos — RBAC (Ampliar)
Conservar la matriz RBAC de la Unidad I y agregar las filas de Unidad II:

| Funcionalidad | `propietario` | `admin_local` | `cajero` | `mozo` | `cocina` | `admin_saas` |
|---|---|---|---|---|---|---|
| Reportes de ventas (`CU-ADMIN-13`) | Sí (`X-Local-Id`) | Sí (su sede) | No | No | No | No |
| Pronóstico y reposición (`CU-ADMIN-07`) | Sí (multi-sede `CU-PROP-08`) | Sí (su sede, con plan IA) | No | No | No | No |
| Bandeja y campana SSE (`CU-TRANS-01`) | Sí (empresa) | Sí (su sede) | Sí (su sede) | Sí (su sede + personales) | Sí (su sede) | No (`403`) |
