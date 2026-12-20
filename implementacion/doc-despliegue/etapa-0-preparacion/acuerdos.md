# Acuerdos de la etapa 0 — Despliegue de la Unidad III

**Proyecto:** RestaurantCloud AI (Áurea) · **Curso:** Aplicaciones en la Nube
**Origen:** [plan.md](plan.md) (Plan P0) · **Registro iniciado:** 20/12/2026

Este documento registra las decisiones que el grupo **aprobó** durante la planificación del despliegue, con el contexto, las alternativas evaluadas y la justificación de cada una. Sirve como respaldo de lo que el informe técnico final declara en los capítulos de migración, despliegue en dos plataformas, seguridad y costos.

Cada acuerdo sigue el mismo formato: contexto, alternativas, decisión, justificación, consecuencias y sección del informe donde se usa. Si un acuerdo se cambia, no se borra: se marca como reemplazado y se agrega uno nuevo que explique el motivo.

---

## Resumen

| N.º | Acuerdo | Fecha | Estado |
|---|---|---|---|
| A-01 | La segunda plataforma (AWS) aloja los archivos de la aplicación y el frontend | 20/12/2026 | Aprobado |
| A-02 | Se compra un dominio propio, con un nombre de host para el frontend y otro para la API | 20/12/2026 | Aprobado |
| A-03 | Las bases de datos se ejecutan en contenedores dentro de la VM, sin servicios administrados (Cloud SQL ni equivalentes) | 20/12/2026 | Aprobado |

Las demás decisiones del Plan P0 (región, red, secretos, permisos, presupuesto) siguen como **propuesta** hasta que el grupo las apruebe. Se agregarán aquí con su número cuando ocurra.

---

## A-01. Alcance de la segunda plataforma: archivos y frontend en AWS

**Fecha:** 20/12/2026 · **Estado:** aprobado · **Decisiones del plan:** D7 y D8

### Contexto

La guía del curso exige para la semana 16 un «despliegue funcional en dos plataformas Cloud», explicando qué componente se ejecuta en cada una y cómo se comunican o cómo se comparan técnicamente (secciones 4.2 y 4.3). La sección 4.3 aclara que no basta con alojar el código en GitHub y pide distinguir entre multicloud real, despliegue en dos plataformas y uso de servicios auxiliares.

La plataforma principal es Google Cloud: núcleo Laravel, Kong, microservicios, bases de datos y el componente de IA (ms-pronóstico en Cloud Run). Había que decidir qué parte del producto se ejecuta en la segunda plataforma, AWS.

### Alternativas evaluadas

| Alternativa | Resultado de la evaluación |
|---|---|
| Solo archivos en Amazon S3 | Descartada. Un almacenamiento de objetos aislado puede calificarse como **servicio auxiliar** (guía 4.3), no como componente funcional desplegado |
| Réplica de ms-pronóstico en Amazon ECS | Descartada. El servicio depende de su base de datos (`db-pronostico`) y de ms-analítica, ambos en GCP. Habría que exponer bases de datos entre nubes o montar una VPN, y ECS Express Mode crea un balanceador de aplicaciones con costo propio |
| AWS App Runner | Descartada. AWS dejó de aceptar clientes nuevos en este servicio desde el 30/04/2026 |
| **Archivos en S3 + frontend (SPA) en S3 con CloudFront** | **Elegida** |

### Decisión

- **En AWS:**
  - **Amazon S3** guarda los archivos de la aplicación (logos, comprobantes y adjuntos);
  - **Amazon S3 con CloudFront** sirve la aplicación web (SPA en React) que usan los clientes.
- **En Google Cloud:** la API, Kong, los microservicios, la IA y las bases de datos.
- **Cuándo:** los archivos usan S3 desde el primer despliegue de producción (etapa 3). En producción no se monta MinIO, que sigue en desarrollo y QA.

### Justificación

1. **Es un componente funcional real.** El navegador del usuario carga la aplicación desde AWS, y esta consume la API en GCP por HTTPS. Hay un flujo de punta a punta entre las dos nubes, que se puede diagramar, demostrar en vivo y medir.
2. **No exige cambios de diseño en el producto.** El frontend se autentica con JWT de tipo Bearer y no usa cookies, así que puede servirse desde otro origen sin problemas de sesión. La dirección de la API se fija al compilar (`VITE_API_URL`), y Kong ya tiene CORS configurable.
3. **El almacenamiento ya es compatible con S3.** Laravel usa el driver `s3` contra MinIO; pasar a Amazon S3 es un cambio de configuración, no de código.
4. **Ir a S3 desde la etapa 3 evita trabajo repetido.** No hay que publicar MinIO con su propio subdominio y luego migrarlo.
5. **Costo casi nulo** frente a las alternativas con cómputo en AWS, que requieren un balanceador.

### Consecuencias

- El informe declara el despliegue como **«despliegue en dos plataformas con componentes funcionales comunicados»**, no como multicloud activo-activo (guía 4.3).
- **Dependencias entre nubes:** si GCP no responde, el frontend carga pero no opera. Si AWS no responde, la API sigue disponible, pero sin la interfaz web pública ni los archivos. Esto se documenta como limitación y en el plan de reversión.
- **Configuración:** las credenciales de S3 se manejan como secreto (usuario IAM con permisos limitados a su bucket) y la configuración de Kong debe incluir el origen del frontend.
- **Etapas afectadas:** la etapa 3 usa S3 para los archivos; la etapa 4 publica el frontend en S3 con CloudFront.

### Dónde se usa en el informe

2.2.9 (multicloud y despliegue en dos plataformas), 4.7 (datos y almacenamiento en la nube), 5.1 (arquitectura final), 7.6 (despliegue en dos plataformas) y 9 (secretos y permisos de AWS).

---

## A-02. Dominio propio con nombres de host separados

**Fecha:** 20/12/2026 · **Estado:** aprobado · **Decisión del plan:** D9

### Contexto

El producto desplegado necesita direcciones públicas con HTTPS que funcionen el día de la entrega y lleven instrucciones de acceso (guía 5.3). Con el acuerdo A-01, el frontend se sirve desde AWS y la API desde GCP, así que hacen falta dos nombres que apunten a nubes distintas.

### Alternativas evaluadas

| Alternativa | Resultado de la evaluación |
|---|---|
| Sin dominio: `sslip.io` para la API y el dominio por defecto de CloudFront (`dxxxx.cloudfront.net`) para el frontend | Descartada. Funciona, pero CloudFront no acepta un nombre `sslip.io` como alias. La dirección del frontend es poco presentable y cambia si se recrea la distribución |
| **Dominio propio** | **Elegida** |

### Decisión

- Se compra un dominio propio, con un costo aproximado de USD 10–15 al año.
- Se usan dos nombres de host desde el primer despliegue:

| Host | Sirve | Plataforma |
|---|---|---|
| `app.<dominio>` | Aplicación web (SPA) | En la etapa 3, la VM de GCP; desde la etapa 4, AWS CloudFront |
| `api.<dominio>` | API (Caddy → Kong → servicios) | GCP, en todas las etapas |

### Justificación

1. **Permite el acuerdo A-01:** CloudFront solo usa un nombre propio si hay un dominio con certificado emitido en AWS.
2. **URLs estables** para el informe, la sustentación y los webhooks de servicios externos (por ejemplo, Stripe).
3. **Evita cambios posteriores:**
   - el frontend se compila desde el inicio apuntando a `api.<dominio>`;
   - Kong acepta `app.<dominio>` como origen;
   - pasar el frontend a AWS en la etapa 4 consiste solo en cambiar el registro DNS de `app.`.
4. **Deja abierta la autenticación del correo transaccional** (SPF y DKIM) si más adelante se envía desde el propio dominio.

### Consecuencias

- **Costo anual:** el dominio se registra en el capítulo de costos (11.1).
- **Certificados:** dos certificados TLS. El de `api.` lo obtiene Caddy en la VM; el de `app.`, en la etapa 4, lo emite AWS Certificate Manager para CloudFront. En la etapa 3, Caddy también obtiene el de `app.`.
- **Variables que dependen del dominio:** `APP_URL`, los enlaces de los correos y los orígenes CORS. Se fijan una vez en la etapa 3.
- **Pendiente:** elegir el nombre del dominio y el registrador. Se anotará aquí cuando se compre.

### Dónde se usa en el informe

Portada (URLs de la aplicación), 7.6 (despliegue en dos plataformas), 9.5 (red, HTTPS y certificados), 11.1 (costos) y anexos (instrucciones de acceso).

---

## A-03. Bases de datos en la VM, sin servicios administrados

**Fecha:** 20/12/2026 · **Estado:** aprobado · **Decisión del plan:** D6

### Contexto

El producto usa cinco motores de datos, todos hoy en contenedores dentro de `docker-compose.prod.yml`:

| Motor | Servicio que lo usa | Qué guarda |
|---|---|---|
| PostgreSQL 16 (núcleo) | Núcleo Laravel, cola y planificador | Datos del negocio de todas las empresas (48 tablas), aislados por RLS |
| PostgreSQL 16 (analítica) | ms-analítica | Hechos de venta para reportes y para el modelo |
| PostgreSQL 16 (pronóstico) | ms-pronóstico | Solicitudes y ejecuciones de pronóstico |
| MongoDB 7 | ms-notificaciones | Bandeja de avisos |
| Redis | Núcleo Laravel | Caché, colas y límites de intentos de inicio de sesión |

La guía pide para la semana 16 una «base de datos Cloud operativa **o servicio de persistencia equivalente**, con permisos y configuración segura» (4.2). Había que decidir si las bases pasan a servicios administrados o se quedan en la máquina virtual de Compute Engine.

### Alternativas evaluadas

| Alternativa | Resultado de la evaluación |
|---|---|
| Cloud SQL para PostgreSQL (GCP) | Descartada para esta entrega. Ver justificación 1 y 2 |
| Amazon RDS o Aurora para PostgreSQL (AWS) | Descartada. Tiene la misma restricción de superusuario que Cloud SQL. Además pondría la base en otra nube que la API y sumaría latencia en cada consulta |
| Memorystore para Redis (GCP) | Descartada. Tiene un costo mínimo mensual propio, y Redis solo guarda datos temporales que se reconstruyen solos |
| MongoDB Atlas o Amazon DocumentDB | Descartadas. Atlas sería un tercer proveedor, y DocumentDB solo es compatible en parte con MongoDB. Ambas suman costo y configuración para una sola colección de avisos |
| **PostgreSQL, MongoDB y Redis en contenedores dentro de la VM** | **Elegida** |

### Decisión

- Las tres bases PostgreSQL, MongoDB y Redis se ejecutan **en contenedores dentro de la VM de Compute Engine**, con la misma configuración ya verificada en QA (`docker-compose.prod.yml`).
- No se contratan Cloud SQL, Memorystore ni servicios equivalentes de otro proveedor.
- La persistencia queda en el disco persistente de la VM, con las medidas de protección descritas en «Medidas que compensan».

### Justificación

1. **El aislamiento entre empresas depende de un superusuario que los servicios administrados no dan.**
   - **Cómo funciona hoy:** desde la Etapa 9 (10/12/2026) todas las tablas con RLS tienen `FORCE ROW LEVEL SECURITY`, así que las políticas se aplican incluso al dueño de las tablas (`04_rls_security.sql` y la migración `rls_endurecer_politicas`). La aplicación se conecta con el rol `rc_app`, sin `BYPASSRLS`. Las migraciones y semillas usan otra conexión, `pgsql_admin`, que es **superusuario** y por eso salta RLS para escribir datos de varias empresas.
   - **Qué cambia en un servicio administrado:** en Cloud SQL y en Amazon RDS el usuario administrador **no es superusuario real**. Es miembro de un rol especial del proveedor (`cloudsqlsuperuser` o `rds_superuser`).
   - **Consecuencia:** con `FORCE`, ese usuario quedaría sujeto a las políticas, y las migraciones y semillas fallarían o se comportarían distinto. Habría que comprobar si el proveedor permite otorgar `BYPASSRLS` o rediseñar las políticas, y luego volver a verificarlo todo con `RlsAislamientoTest` y `schema-check.sh`.
2. **Riesgo frente al plazo.** El cambio del punto 1 afecta la seguridad multiempresa, que es la base del producto. Hacerlo a días de la entrega pone en riesgo lo que ya está probado (759 pruebas del núcleo).
3. **La guía lo admite.** Pide una base Cloud operativa «o servicio de persistencia equivalente». Una base en Compute Engine, con permisos mínimos, sin puertos públicos y con respaldo y restauración probados, cumple ese requisito.
4. **Coherencia y paridad con QA.**
   - Las bases que se despliegan son las mismas que se probaron en QA: mismos scripts, extensiones (`pgcrypto`, `unaccent` y `pg_trgm`), roles y validaciones de MongoDB.
   - Lo que se mide en producción corresponde a lo que se probó.
   - Un servicio administrado cubriría solo PostgreSQL: MongoDB y Redis seguirían en la VM de todas formas.
5. **Costo.** La VM ya está pagada por el resto del sistema; las bases no suman costo de cómputo. Cloud SQL añadiría desde unos USD 8 al mes en su máquina más pequeña, que además no tiene acuerdo de nivel de servicio (SLA), y más por almacenamiento y respaldos.

### Medidas que compensan

Al no usar un servicio administrado, el grupo asume tareas que el proveedor haría. Se cubren así:

| Lo que daría un servicio administrado | Cómo se cubre en la VM | Etapa |
|---|---|---|
| Respaldos automáticos | Snapshots diarios del disco (retención de 7 días) y `pg_dump` y `mongodump` hacia un bucket privado de GCS (retención de 30 días) | 3 y 7 |
| Restauración | Restauración probada en un entorno limpio, con evidencia | 7 |
| Red privada | Ninguna base publica puertos a internet. Solo `db-pronostico` se publica en la IP interna de la VM, para Cloud Run, limitado por firewall a la subred | 3 |
| Usuarios con permisos mínimos | Roles ya existentes: `rc_app` sin `BYPASSRLS` en el núcleo, `pronostico_app` y el usuario de aplicación de MongoDB, separados de los administradores | Ya hecho |
| Gestión de credenciales | Contraseñas generadas al azar (`generar-env`) y guardadas en Secret Manager | 3 |
| Monitoreo | Métricas de CPU, memoria y disco con el Ops Agent, y alerta en Cloud Monitoring | 3 y 5 |

### Consecuencias

- **Punto único de falla:** si la VM cae, caen todas las bases. Se declara como limitación. La recuperación se apoya en los snapshots y los volcados (capítulo XII).
- **Mantenimiento a cargo del grupo:** actualizaciones de las imágenes de las bases y del sistema operativo.
- **Escalado:** solo vertical (máquina más grande). Suficiente para el volumen de la demostración.
- **Cloud Run** llega a `db-pronostico` por la red privada (Direct VPC egress), sin exponer la base.
- **Trabajo futuro:** migrar el PostgreSQL del núcleo a Cloud SQL. Antes habría que resolver la conexión de migraciones sin superusuario (punto 1) y verificar de nuevo el aislamiento.

### Dónde se usa en el informe

4.7 (datos y almacenamiento en la nube), 5.1 (arquitectura final), 9.2 (aislamiento multiempresa), 9.5 (red), 11.2 (decisiones de costo), 12.2 (respaldo y restauración), Limitaciones y Trabajo futuro.
