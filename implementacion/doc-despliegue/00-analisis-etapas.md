# Análisis de etapas de despliegue — Unidad III

**Fecha:** 20/12/2026 · **Rama:** `betta`
**Base:** guía del docente `producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf` (secciones III, IV y anexo del plan de migración), `producto-documento/Plan_Correccion_Mejora_Informe_Unidad_III.docx`, `context/plan_seguimiento.md` y `context/plan_etapa_8_nube.md`.

Este documento dice **cuántas etapas de despliegue hay que hacer y qué se espera de cada una**. Lo que se hace entre una etapa y otra (los planes) está en el [README](README.md) de esta carpeta.

---

## 1. Antes de empezar

### 1.1 El plazo

El plan de corrección fija la entrega para el **24/12/2026**. Al 20/12 quedan 4 días. Si la fecha se mantiene, las etapas 1 a 4 deben salir en uno o dos días, y la observabilidad (etapa 5) conviene dejarla configurada al montar la VM (etapa 3) en lugar de dejarla para el final.

### 1.2 Huecos encontrados en el repositorio

| Hueco | Dónde | Por qué importa |
|---|---|---|
| Falta `docker-compose.registro.yml` | El manual de Artifact Registry lo cita, pero no está en el repositorio | Es lo que permite usar las imágenes del registro en la VM sin compilar allí |
| No hay manifiestos de Kubernetes | `restaurantcloud/infra/k8s/` está vacía | El laboratorio de GKE los necesita |
| ms-pronóstico no es independiente | `restaurantcloud/docker-compose.prod.yml`: usa su propia base `db-pronostico` y llama a ms-analítica | En Cloud Run tiene que llegar a la red de la VM, y el núcleo tiene que llamarlo por `PRONOSTICO_URL` (Kong no lo enruta). El plan de migración lo describe como independiente y no lo es del todo |
| El modelo de la demostración está en un bucket público | `rc-modelos-demo-aurea` con `MODELOS_GCS_ANONIMO=true` | En producción el plan exige un bucket privado con acceso por IAM |

---

## 2. Las etapas

Son **8 etapas**: una de preparación (0), tres de despliegue en GCP que siguen el orden propuesto por el grupo (1 a 3), la segunda plataforma (4) y tres que la guía exige sobre el sistema ya desplegado (5 a 7).

### Etapa 0 – Decisiones y preparación (no se despliega nada)

- **Qué se decide** (el README de `entregables-u3/04-codigo-y-despliegue/` pide fijarlo antes de ejecutar):
  - **Región:** la misma para el registro, la VM y Cloud Run, para no pagar tráfico entre regiones.
  - **Máquina:** el plan de migración propone una `e2-medium`; en QA el sistema midió ~1 GiB de memoria.
  - **Dominio:** Caddy necesita uno para el certificado TLS; un `sslip.io` sirve.
  - **Presupuesto:** con una alerta de facturación.
  - **Segunda plataforma** y su alcance.
- **Qué se prepara:** el proyecto de GCP, los roles IAM de los integrantes y los huecos de código de 1.2.
- **Alimenta en el informe:** 7.5 (planificado frente a ejecutado) y 11.2 (decisiones de costo).

### Etapa 1 – Artifact Registry

- **Qué pide la guía:** imágenes etiquetadas y publicadas en el registro (3.1-6, 3.2 y la demostración 3.4-4).
- **Qué se espera:**
  - un repositorio Docker en GCP;
  - las imágenes `api`, `web`, `analitica`, `pronostico` y `notificaciones`, más `kong` si se usa la opción B del manual;
  - etiquetas inmutables de versión + commit, sin `latest`;
  - una política de limpieza;
  - el rol `artifactregistry.writer` para quien publica y `reader` para la VM, Cloud Run y GKE.
- **Evidencia:** la salida de `gcloud artifacts docker images list` y una captura de la consola.
- **Alimenta:** 7.2, 12.1 (procedimiento de publicación) y parte de 9.4.

### Etapa 2 – Laboratorio GKE

- **Qué pide la guía:** desplegar **un** servicio con Pods, Deployment y Service, sin migrar toda la solución (3.1-11).
- **Qué se espera:** manifiestos versionados en `restaurantcloud/infra/k8s/` que usen las imágenes de la etapa 1, la salida de `kubectl get pods,svc`, una petición que responda, y **borrar el clúster** al terminar, dejándolo anotado.
- **Decisión pendiente, qué servicio llevar:**
  - El frontend es el más simple, pero muestra poco.
  - Un microservicio con su base, Secret, ConfigMap y sondas de salud muestra más Kubernetes y sigue acotado.
- Solo depende de la etapa 1, así que puede ir antes o después de la 3.
- **Alimenta:** 7.4 y el costo del clúster en 11.1.

### Etapa 3 – Producción en GCP: VM + Cloud Run (estado deseado de la Unidad II)

- **3A – VM en Compute Engine.**
  - **Qué hace:** corre `docker-compose.prod.yml` con imágenes del registro. Caddy da HTTPS con el dominio, solo se abren los puertos 80 y 443 en el firewall y el SSH es con llave.
  - **Datos:** se cargan los de demostración.
  - **Pruebas:** se corren `verificar-despliegue.sh` y los cuatro humos contra la URL real.
- **3B – Cloud Run para ms-pronóstico**, con una cuenta de servicio de solo lectura sobre el bucket **privado** del modelo.
  - Decisión técnica más delicada: cómo llega Cloud Run a `db-pronostico` y a ms-analítica dentro de la VM. La salida directa a la VPC hacia la IP interna, con el firewall restringido, es lo más directo.
  - Además, el núcleo tiene que apuntar `PRONOSTICO_URL` a la URL de Cloud Run (Kong no enruta a ms-pronóstico; corregido en P0).
- **Qué se espera:** una URL pública donde el flujo central se complete sin tocar la base a mano (guía 4.2), y el pronóstico funcionando desde la nube. Con esto queda cubierto lo que faltaba de la semana 11: registro, PaaS/serverless y GKE.
- **Decisión pendiente:** PostgreSQL en contenedor dentro de la VM o Cloud SQL. La guía pide una «base de datos Cloud operativa o servicio de persistencia equivalente». La VM cumple; Cloud SQL se defiende mejor, pero cuesta más.
- **Alimenta:** portada (URL), 4.7, 5.1, 6.6, 7.3, 7.5, 9.1, 9.4 y 9.5.

### Etapa 4 – Segunda plataforma (AWS)

- **Por qué S3 es buena elección:** Laravel ya usa el driver `s3` contra MinIO (`AWS_ENDPOINT` y `use_path_style_endpoint` en `restaurantcloud/apps/api/config/filesystems.php`). Pasar a S3 es sobre todo cambiar la configuración:
  - quitar el endpoint de MinIO;
  - crear un usuario IAM con una política limitada a ese bucket;
  - copiar los objetos que ya existen (`aws s3 sync`);
  - comprobar que las URLs firmadas funcionan.
- **El riesgo, según la guía (4.3):** pide «desplegar **componentes funcionales** en dos plataformas» y que el informe distinga entre multicloud real, despliegue en dos plataformas y **servicio auxiliar**. S3 solo, como almacenamiento, puede leerse como servicio auxiliar.
- **Recomendación inicial:** S3 para los archivos **más** un componente de cómputo en AWS, por ejemplo una réplica de ms-pronóstico en ECS Fargate.
- **Recomendación actualizada en P0 (20/12/2026):** la réplica de ms-pronóstico no conviene, porque necesitaría su base y ms-analítica, que viven en GCP. La propuesta pasa a ser **S3 para los archivos + el frontend (SPA) en S3 con CloudFront**, que llama a la API en GCP. Además, los archivos van a S3 desde la etapa 3, sin pasar por MinIO en producción. Detalle en [etapa-0-preparacion/plan.md](etapa-0-preparacion/plan.md), decisiones D7 y D8.
- **Alimenta:** 2.2.9, 7.6, la arquitectura final con la plataforma secundaria y 4.7.

### Etapa 5 – Seguridad y observabilidad sobre el entorno desplegado

- **Seguridad:**
  - mover los secretos del `.env` de la VM a Secret Manager, o justificar por qué no;
  - revisar el IAM de mínimo privilegio en GCP y AWS;
  - tratar los datos personales según la Ley N.° 29733.
- **Observabilidad:**
  - llevar los logs de la VM a Cloud Logging (Ops Agent);
  - armar un dashboard en Cloud Monitoring con latencia, errores 5xx, CPU, memoria y la cola outbox;
  - crear una verificación de disponibilidad (uptime check) y **al menos una alerta que se haya disparado de verdad**;
  - mostrar cómo se sigue una petición con `X-Request-Id`.
- **Alimenta:** el capítulo IX y el capítulo X completo (demostración 4.5-4 y 4.5-5).

### Etapa 6 – Pruebas técnicas y mediciones

- **Qué se espera:**
  - una prueba de carga reproducible (por ejemplo con k6) contra la URL real: p50, p95, tasa de errores y rendimiento;
  - la disponibilidad observada;
  - el arranque en frío de Cloud Run;
  - volver a correr todas las suites y anotar la fecha.
- **Reglas de la guía (4.4):** las métricas se definen **antes** de medir, las de la nube van **separadas** de las del modelo, y ningún resultado puede ser inventado.
- **Orden:** conviene hacerla **después** de la etapa 4, para medir la arquitectura final una sola vez.
- **Alimenta:** 8.2, 8.3, 8.4, la Tabla 110 / 13.5 y los resultados del artículo.

### Etapa 7 – Operación, recuperación, costos y cierre

- **Respaldo:** `pg_dump` y `mongodump` hacia un bucket, y **una restauración probada**. *Adelantado el 20/12/2026 durante la etapa 3; ver [respaldos.md](etapa-7-operacion-cierre/respaldos.md).*
- **Reversión:** volver a la versión anterior por etiqueta de imagen, y probarlo.
- **Costos:** una tabla con lo que registre la facturación de GCP y AWS.
- **Al cerrar:** confirmar que el clúster de GKE está apagado y que las URLs funcionan el día de la entrega (punto 12 de la guía: recursos utilizados y optimización de costos; las URLs y capturas son la sección 5.3).
- **Alimenta:** los capítulos XI y XII, los manuales técnico y de despliegue, y las evidencias en `entregables-u3/06-evidencias/despliegue/`.

---

## 3. Resumen

| Etapa | Qué cubre de la guía | ¿Despliega? |
|---|---|---|
| 0 Preparación | Anexo de migración (estrategia, costos) | No |
| 1 Artifact Registry | 3.1-6, 3.2 | Sí |
| 2 GKE | 3.1-11 | Sí, y luego se borra |
| 3 VM + Cloud Run | 3.1-10, 4.1-7/8, 4.2 | Sí (principal) |
| 4 AWS | 4.2, 4.3 (dos plataformas) | Sí |
| 5 Seguridad + observabilidad | 4.1-9, 4.1-10 | Configura |
| 6 Pruebas técnicas | 4.1-11, 4.4 | Mide |
| 7 Operación + costos | 4.1-12, 4.1-13 | Prueba y cierra |
