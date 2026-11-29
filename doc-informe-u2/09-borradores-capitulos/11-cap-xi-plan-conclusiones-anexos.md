# Capítulo XI: Plan actualizado, Conclusiones y Anexos (3.1-14)

## 11.1 Avance frente al cronograma de la Unidad I y 11.2 Tareas hasta la Semana 16
- Trasladar el contenido de [`../08-plan-semana-16/plan-actualizado-s16.md`](../08-plan-semana-16/plan-actualizado-s16.md) (incluyendo cierre de Etapa 8 GCP, Etapa 9 RLS `rc_app`, despliegue en segunda plataforma Cloud, observabilidad, pruebas de carga y artículo científico).
- Incluir un párrafo breve describiendo las prácticas de trabajo adoptadas (matriz de trazabilidad, bitácora desde `git log`, ADRs y diagramas versionados).

## Conclusiones y limitaciones (Corregir)
- Reflejar los logros reales de la Unidad II (3 microservicios comunicados vía Kong y Outbox, IA integrada con mejora de −22,3 % / −27,0 % en MAE, entorno Docker QA en `~1,01 GiB` RAM).
- Documentar las limitaciones reales: demanda censurada en platos agotados, cobertura `P90` en 86,1 %, instancia única de `ms-notificaciones` para SSE en memoria, y `rc_app` en el núcleo pendiente de Etapa 9.

## Referencias (APA)
- Agregar citas de la documentación oficial de FastAPI, Kong, Caddy, scikit-learn, `skops`, Cloud Run/GKE y el dataset de Stuttgart (DOI en `model-ia/dataset/stuttgart/FICHA.md`).

## Anexos y Declaración de Autenticidad (Sección IX)
- **Anexos listos:** README / `guia-testers.md`, OpenAPI de los 4 servicios + Colección Postman (`04-apis-y-contratos/`), Plan de Migración (`05-plan-migracion/`), capturas UI (`07-pruebas-y-evidencias/capturas-ui/`).
- **Anexos GCP (tras Etapa 8.2):** Manifiestos `infra/k8s/`, capturas de Artifact Registry, Cloud Run y `kubectl`.
- **Declaración de autenticidad (obligatoria):** Declarar explícitamente que el código, los datos (diferenciando Stuttgart real de ÁUREA sintético), las capturas y los resultados de pruebas corresponden al estado real verificable del repositorio.
