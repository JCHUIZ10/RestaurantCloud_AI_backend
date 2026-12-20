# 01 - Informe técnico final

**Archivo:** `producto-documento/PRODUCTO - UNIDAD III - APLICACIONES EN LA NUBE - OFICIAL .docx` (hay un espacio antes de `.docx`; usar el nombre exacto).
**Plan de correcciones:** `producto-documento/Plan_Correccion_Mejora_Informe_Unidad_III.docx`.
**Guía:** secciones 4.1 (contenido obligatorio) y 4.4 (investigación) del PDF de la guía.

## Hecho
- Pies de tabla y figura con campos de Word (SEQ/REF); índices automáticos.
- CU verificados: 49 implementados, 8 retirados; HU001 a HU049 y RF01 a RF39 renumerados.
- Diccionario de datos (4.4) de 28 tablas sobre el esquema real; modelo lógico vigente por módulos (4.3.3, Figuras 8 a 15).
- Estructura vacía de los capítulos nuevos, con marcadores.
- **3.3 Matriz de trazabilidad final** (Tabla 8): 55 filas; 51 implementadas, 3 parciales, 1 pendiente de despliegue.
- RF02 corregido a OTP de 10 minutos (el código usa 600 s).

## Pendiente (en el orden propuesto)
1. **Correcciones de coherencia** (sin despliegue):
   - Reescribir el criterio 4 de HU005 (la baja definitiva no existe; solo suspender y reactivar).
   - Corregir en la Tabla 96 los CU de la Unidad I que ya no coinciden con la numeración actual.
   - Resolver la inconsistencia de Stripe Billing entre 1.9.3 y la Tabla 1 (contrastar con el código antes de decidir).
   - Crear el esqueleto de: guía de uso (8.1.4), anexos, declaración de autenticidad y cierre.
   - Quitar de `context/cu.md` los 8 CU retirados.
   - Al final: actualizar cifras de suites de pruebas y el cuadro de hitos; retirar el capítulo XV.
2. **Redacción sin GCP** (11.2, 12.1, 13.6, Trabajo futuro): se hará tras conversar las decisiones de máquinas y despliegue.
3. **Secciones [PENDIENTE DESPLIEGUE]:** Tabla de costos, 7.2 a 7.6, 4.7, 6.6, 8.4, capítulos X a XII, 12.2 y 13.5.
4. **Marco teórico** 2.2.9 a 2.2.11 y **artículo** 14.1 y 14.2: se dejan para el final.

## Limitaciones conocidas
- Las Figuras 9 y 15 ocupan una página completa con texto pequeño; se pueden pasar a horizontal.
- De las columnas ya documentadas en el diccionario solo se verificó que existen, no cada CHECK.
- Se documentan 28 de las 48 tablas; las 20 de soporte no están (unas 15 páginas si se quisieran).
- Los modelos de la Unidad I (`producto-documento/modelo-bd-1u`) se conservan como diseño original.
