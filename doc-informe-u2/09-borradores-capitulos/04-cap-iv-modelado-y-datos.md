# Capítulo IV: Modelado del negocio y diseño de datos

## 4.1 Procesos del negocio (Agregar)
- Insertar el diagrama exportado [`../03-diagramas/exportados/05-proceso-negocio-reposicion-ia.png`](../03-diagramas/exportados/05-proceso-negocio-reposicion-ia.png) («Pronóstico y reposición de insumos»), destacando que la decisión final recae siempre en el administrador.

## 4.2 Modelado funcional (Ampliar)
- Incorporar las historias/casos de uso nuevos desde [../../context/cu.md](../../context/cu.md):
  - `CU-ADMIN-14`: Flujo de caja, auditoría de turnos y gastos.
  - `CU-ADMIN-13`: Reportes de ventas y desempeño.
  - `CU-ADMIN-07` (`HU-016` / `HU-023`) y `CU-PROP-08`: Pronóstico de demanda y reposición de insumos (niveles 0–3 y reserva mínima 35 %).
  - `CU-TRANS-01`: Notificaciones del sistema en tiempo real.

## 4.3 Modelo conceptual/lógico y 4.4 Diccionario de datos (Corregir y ampliar)
- **Corrección de forma:** Cambiar `Fica_Compra` → **`Ficha_Compra`** en la Tabla 77 y en el índice de tablas.
- **Núcleo PostgreSQL (48 tablas reales):** Actualizar con las tablas agregadas (`outbox_entrega`, `solicitud_pronostico`, `recomendacion_reposicion`, flujo de caja, políticas de reserva) y señalar el **retiro** de `notificacion` (Etapa 7) y `snapshot_stock_diario` (Etapa 8.A).
- **Datos propios de los 3 microservicios** (fuente exacta en `doc-2u/servicios/*.md`):
  - `ms-analitica` (PostgreSQL): `evento_procesado`, `venta`, `venta_item`, `anulacion`, `producto_visto`, `serie_venta_diaria`.
  - `ms-pronostico` (PostgreSQL): `modelo_version`, `ejecucion`, `prediccion` (permisos solo `SELECT`/`INSERT` para `pronostico_app`).
  - `ms-notificaciones` (MongoDB): colección `notificaciones` con validador `$jsonSchema` estricto e índice TTL (`expira_en`, 30 días).

## 4.5 Migraciones, seeders y scripts (Corregir por completo)
- Reemplazar el texto antiguo («13 migraciones») por la arquitectura real consolidada:
  - **Núcleo Laravel:** **9 scripts SQL** en `restaurantcloud/apps/api/database/sql/` (`01_` a `09_`) + **2 migraciones** activas en `database/migrations/`, validados por `scripts/schema-check.sh`.
  - **Servicios Python (`ms-analitica` y `ms-pronostico`):** migraciones versionadas con **Alembic** ejecutadas por contenedores efímeros con usuario administrador, mientras las apps corren con usuarios sin DDL (`analitica_app`, `pronostico_app`).
  - **`ms-notificaciones`:** script idempotente `src/esquema.ts` (`notificaciones-migraciones`) que aplica validador e índices en MongoDB.

## 4.6 Arquitectura inicial (Limpiar)
- **Eliminar la Figura 9** (diagrama duplicado) y dejar una transición clara hacia la arquitectura distribuida del **Capítulo V**.
