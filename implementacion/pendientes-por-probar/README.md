# Pendientes por probar

Documentos de trabajo **ya implementado** que esperan una prueba manual antes de darse por cerrados. No son trabajo pendiente: si algo falla en la prueba, se reabre; si pasa, el documento se elimina.

| Documento | Qué falta probar | Guía de prueba |
|---|---|---|
| [PLAN_PENDIENTE_COMPROBANTES_MINIO_03B.md](PLAN_PENDIENTE_COMPROBANTES_MINIO_03B.md) | Página pública, descarga del PDF, recuperación y fallo permanente | [comprobantes-digitales-pruebas-manuales.md](../../restaurantcloud/prueba-manual/comprobantes-digitales-pruebas-manuales.md) |
| [PLAN_PENDIENTE_PERSONAL_4B.md](PLAN_PENDIENTE_PERSONAL_4B.md) | Desactivar con y sin mesas, bloqueo por caja abierta, cierre de sesión del desactivado y reactivación | [personal-desactivacion-pruebas-manuales.md](../../restaurantcloud/prueba-manual/personal-desactivacion-pruebas-manuales.md) |

## Cómo se depura esta carpeta

1. Se hace la prueba manual y se marca el resultado en su guía.
2. Si salió bien: se elimina el documento de esta carpeta y su fila de la tabla. Lo vigente queda en las guías de `implementacion/` y lo diferido en `potenciales-cambios/`.
3. Si salió mal: el documento vuelve a `implementacion/` con los fallos encontrados.
