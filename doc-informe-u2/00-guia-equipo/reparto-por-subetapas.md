# Reparto de trabajo por sub-etapas de la Etapa 10

Este reparto permite que el equipo de documentación avance **en paralelo desde hoy**, sin bloquearse por el despliegue final en GCP (Etapa 8 parte 2).

## Línea A — Trabajo inmediato (sin dependencia de GCP)

| Sub-etapa | Entregable en `doc-informe-u2/` | Estado |
|---|---|---|
| **10.0A** | Actualización de `producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx` | Cerrada |
| **10.0B** | Carpeta `doc-informe-u2/`, Índice Maestro y mapas de fuentes | Cerrada |
| **10.1** | OpenAPI (4 servicios) + Postman + Matriz de trazabilidad + Bitácora `git log` + 5 ADRs | Cerrada |
| **10.2** | Diagramas Mermaid exportados a PNG/SVG + Capturas UI (`5B.5`, `6.5`, `7.6`) a 1280/768/360 px | Cerrada |
| **10.3** | Borradores Capítulos I–IV, Portada e Índices, Tabla 94 ampliada | Cerrada |
| **10.4** | Borradores Capítulos V–VI, VII (7.1 y 7.5), VIII–XI, Plan Migración, Protocolo IA y Plan S16 | Cerrada (salvo espacios `[PENDIENTE GCP]`) |

## Línea B — Dependencia externa (Etapa 8 parte 2 en GCP)

Cuando se ejecuten en GCP los pasos pendientes de la Etapa 8:
1. Subir imágenes a **Artifact Registry** → guardar capturas en `07-pruebas-y-evidencias/evidencias-gcp/` y completar sección **7.2**.
2. Desplegar `ms-pronostico` en **Cloud Run** → guardar URL/capturas y completar sección **7.3**.
3. Ejecutar laboratorio en **GKE** (`restaurantcloud/infra/k8s/`) → guardar manifiestos y capturas `kubectl get pods,svc` y completar sección **7.4** + Anexos.

## Línea C — Diferida (Etapa 9)

- La creación del rol `rc_app` sin `BYPASSRLS` en PostgreSQL del núcleo Laravel (**Etapa 9**) queda diferida para después de la Unidad II.
- En el **Capítulo IX** se reporta con exactitud lo implementado hoy; en el **Capítulo XI** (`08-plan-semana-16/`) se programa su ejecución para la Semana 16.

## Cierre — Sub-etapa 10.5

- Unificar borradores en el `.docx` oficial del informe.
- Regenerar automáticamente los índices (general, tablas y figuras).
- Verificar numeración correlativa, citas de figuras/tablas y Declaración de Autenticidad (Sección IX).
