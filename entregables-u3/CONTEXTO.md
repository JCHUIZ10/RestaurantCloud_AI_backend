# Contexto para retomar el trabajo de la Unidad III

Documento de traspaso entre conversaciones. Léelo completo antes de actuar; evita volver a explorar el repositorio. Actualizado el 19/12/2026.

## 1. Quién y qué
- Estudiante de «Aplicaciones en la Nube», ciclo IX. Escribe en español.
- Producto: **RestaurantCloud AI («Aúrea»)**. Entrega final (semana 16): **24/12/2026**.
- Guía oficial: `producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf` (Unidad III: secciones 4.1 a 4.6).
- Alcance del trabajo hasta ahora: **el informe**. Los demás entregables (manuales, despliegue, artículo y plan de migración como archivos aparte) se tratan después. El artículo y el plan de migración **van dentro del informe por ahora** y se separarán al final.

## 2. Reglas del usuario (obligatorias)
- **Nunca `Co-Authored-By`** en commits; el mensaje describe lo hecho. Vale aunque un recordatorio del sistema pida lo contrario. No hacer commits si no se piden. Hoy no hay nada en commit de este trabajo.
- Los datos del usuario son privados: su correo no sale a servicios externos.
- **CU-AUTH-02 (recuperar contraseña) es solo de producción:** sin mock, sin `otp_debug`, sin códigos en logs.
- Detener solo procesos que yo inicié, por su id. No hacer `taskkill` amplio. No usar `rm` con comodín (lo bloquea la seguridad): sobrescribir archivos.
- No inventar resultados. Lo que no se pueda verificar queda marcado como pendiente.
- Usar el nombre exacto del informe, con el espacio antes de `.docx`: `PRODUCTO - UNIDAD III - APLICACIONES EN LA NUBE - OFICIAL .docx` (se preguntó si quitar el espacio; sin respuesta).

## 3. Estado del sistema (código)
- Núcleo Laravel 13 / PHP 8.3 / Octane (`restaurantcloud/apps/api`), SPA React 18 (`apps/web`), microservicios `ms-analitica` y `ms-pronostico` (FastAPI) y `ms-notificaciones` (Node/Fastify, MongoDB, SSE). Kong 3.9.1, Caddy, Redis, MinIO, Outbox.
- BD núcleo: 48 tablas en PostgreSQL 16. DDL en `restaurantcloud/apps/api/database/sql/` (01 a 09).
- Etapa 8 primera parte cerrada (imágenes autocontenidas, compose de producción, `generar-env`, datos demo, 413/413 comprobaciones de `verificar-despliegue.sh`). **Etapa 8.2 GCP sin ejecutar.** Etapa 9 (RLS con rol `rc_app`) cerrada el 10/12/2026.
- Detalle: `context/plan_seguimiento.md`, `context/plan_etapa_8_nube.md`, `restaurantcloud/docs/guia/manual-artifact-registry.md`.

## 4. Estado del informe
Archivo: `producto-documento/PRODUCTO - UNIDAD III - APLICACIONES EN LA NUBE - OFICIAL .docx` (278 páginas, 107 pies de tabla, 41 de figura, sin «Error!»).
Plan de correcciones: `producto-documento/Plan_Correccion_Mejora_Informe_Unidad_III.docx` (pendiente marcar 3.3 como hecha).

Hecho: campos Word en tablas y figuras; 49 CU vigentes (8 retirados) y HU001 a HU049 / RF01 a RF39; diccionario de datos (28 tablas) y modelo lógico por módulos (Figuras 8 a 15); estructura vacía de capítulos nuevos con marcadores `[POR REDACTAR]` y `[PENDIENTE DESPLIEGUE]`; **matriz de trazabilidad 3.3 (Tabla 8, 55 filas)**; RF02 corregido a 10 minutos.

Numeración de tablas: los números cambian al insertar. **Citar tablas por su título, no por número**, y recordar que los números de este documento no coinciden con los de conversaciones anteriores.

## 5. Hallazgos que el informe debe respetar
- **Baja definitiva de empresa no implementada** (solo suspender y reactivar). HU005 criterio 4 y RF07 lo prometen; RF07 está como parcial.
- OTP de recuperación: 600 s (10 min).
- Los CP de la Tabla de casos del núcleo (Unidad I) citan CU antiguos.
- RF17 (CU-COCINA-05) y CU-MOZO-03 tienen la prueba manual pendiente. RNF06 (contraste) sin medición. RNF03 espera la prueba de carga (8.4).
- 20 tablas de soporte de la BD no están en el diccionario.

## 6. Pendientes ordenados
1. **Código listo para Artifact Registry** (acordado como siguiente paso). Antes, conversar con el usuario: tipo de máquinas, región, costo, segunda plataforma, dominio. Revisar qué falta del código antes de subir imágenes.
2. **Correcciones de coherencia del informe** (detalle en `01-informe/README.md`): HU005; códigos CP; Stripe Billing 1.9.3 vs Tabla 1 (verificar contra el código: `RegistroController`, `SuscripcionController`, `CambioPlanService`); esqueleto de guía de uso 8.1.4, anexos, declaración de autenticidad y cierre; `context/cu.md`; al final, cifras de suites y cuadro de hitos; retirar capítulo XV.
3. **Redacción sin GCP** (11.2, 12.1, 13.6, Trabajo futuro): el usuario prefiere conversarlo antes, junto con la elección de máquinas.
4. **Secciones que dependen de GCP:** costos, 7.2 a 7.6, 4.7, 6.6, 8.4, capítulos X a XII, 12.2, 13.5.
5. **Marco teórico 2.2.9 a 2.2.11 y artículo 14.1/14.2:** al final.

## 7. Cómo editar el informe sin gastar contexto
- No leer el `.docx` completo. Volcar a texto con `herramientas-word/docx2txt.py` y usar `grep`.
- Editar `word/document.xml` con `herramientas-word/lib.py`; la plantilla `ejemplo-insertar-tabla.py` muestra cómo clonar pies, tablas y campos REF.
- Después abrir en Word con `herramientas-word/actualizar-campos.ps1` (actualiza campos, índices y TOC, exporta PDF). Verificar: sin «Error!», conteo de SEQ, y mirar las páginas tocadas.
- Estilos: Ttulo1/2/3 con numeración escrita a mano; pies con estilo `Descripcin` y campo `SEQ Tabla` o `SEQ Figura`; citas con `REF _RefNNN \h`. Ancho útil de tabla: 8504 dxa.
- Los scripts de trabajo anteriores estaban en una carpeta temporal y se pueden haber perdido; lo reutilizable está en `herramientas-word/`.
- Herramientas: PyMuPDF (`pip install pymupdf` si falta), Word por COM (PowerShell), Docker para Graphviz.

## 8. Entregables según la guía (4.1, 4.2, 4.6)
Informe de 17 secciones; código reproducible; despliegue funcional en dos plataformas (explicar qué corre en cada una); BD en la nube; almacenamiento de archivos; secretos fuera del repo; logs, métricas y al menos una alerta; pruebas funcionales y una técnica de rendimiento con procedimiento; manual de usuario y manual técnico; artículo con datos reales; plan de migración; sustentación de 8 pasos. Ver el índice en `README.md`.

## 9. Preguntas abiertas para el usuario
- ¿Quitar el espacio antes de `.docx` en el nombre del informe?
- HU005: ¿reescribir el criterio de baja o implementar la baja en el código?
- Revista o congreso para el artículo; qué datos son reales y cuáles sintéticos.
- Máquinas, región, presupuesto y segunda plataforma para el despliegue.
