# Acuerdos de la etapa 0 — Despliegue de la Unidad III

**Proyecto:** RestaurantCloud AI (Áurea) · **Curso:** Aplicaciones en la Nube
**Origen:** [plan.md](plan.md) (Plan P0) · **Registro iniciado:** 20/12/2026

Este documento registra las decisiones que el grupo **aprobó** durante la planificación del despliegue, con el contexto, las alternativas evaluadas y la justificación de cada una. Sirve como respaldo de lo que el informe técnico final declara en los capítulos de migración, despliegue en dos plataformas, seguridad y costos.

Cada acuerdo sigue el mismo formato: contexto, alternativas, decisión, justificación, consecuencias y sección del informe donde se usa. Si un acuerdo se cambia, no se borra: se marca como reemplazado y se agrega uno nuevo que explique el motivo.

---

## Resumen

| N.º | Acuerdo | Fecha | Estado |
|---|---|---|---|
| A-01 | La segunda plataforma (AWS) aloja los archivos de la aplicación y el frontend | 20/12/2026 | Aprobado; **la parte de archivos la reemplaza A-07** (21/12/2026) |
| A-02 | Se compra un dominio propio, con un nombre de host para el frontend y otro para la API | 20/12/2026 | Aprobado |
| A-03 | Las bases de datos se ejecutan en contenedores dentro de la VM, sin servicios administrados (Cloud SQL ni equivalentes) | 20/12/2026 | Aprobado |
| A-04 | Regiones: GCP en Santiago (`southamerica-west1`) y los buckets de S3 en São Paulo (`sa-east-1`) | 20/12/2026 | Aprobado; Direct VPC egress confirmado, GKE Autopilot confirmado en Santiago (20/12/2026); **la región de AWS la reemplaza A-07** (21/12/2026) |
| A-05 | Red: VPC propia con plan de direcciones para todas las etapas, subred exclusiva para Cloud Run, SSH solo por IAP y tres reglas de firewall | 20/12/2026 | Aprobado |
| A-06 | Se reutiliza el proyecto de GCP existente, financiado con la prueba gratuita (US$200, hasta el 29/12/2026), y se graba la evidencia antes de que termine | 20/12/2026 | Aprobado |
| A-07 | En AWS solo va la SPA (S3 + CloudFront), con S3 en `us-east-2`; los archivos siguen en MinIO dentro de GCP. Modifica A-01 (archivos) y A-04 (región de AWS) | 21/12/2026 | Aprobado |
| A-08 | GCP no pasa a cuenta de pago: el proyecto se detiene al terminar la prueba, el 29/12/2026. Resuelve lo pendiente de A-06 | 22/12/2026 | Aprobado |

Las demás decisiones del Plan P0 (secretos, permisos, presupuesto) siguen como **propuesta** hasta que el grupo las apruebe. Se agregarán aquí con su número cuando ocurra.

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
- **Dominio comprado el 20/12/2026: `aurea.it.com`.** Nombres de host resultantes: `app.aurea.it.com` (frontend) y `api.aurea.it.com` (API). Es un dominio de segundo nivel bajo `it.com`, no un `.com` propio, así que el DNS lo administra el registrador donde se compró.
- **Verificación pendiente:** el 20/12/2026, poco después de la compra, `aurea.it.com` aún respondía con un `CNAME` a `cname-for-dropped-domains.it.com` (la página de dominios liberados), es decir, la compra no se reflejaba en el DNS público. Puede ser demora normal de propagación; se vuelve a consultar antes de crear registros. La compra era de pocos minutos antes, así que lo esperable es demora de propagación. **Registrador: Namecheap** (cuenta del grupo, con sesión iniciada al momento de la compra). Falta confirmar en su panel (Advanced DNS) que permite crear registros `A` y `CNAME` en subdominios, los que pide A-05.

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

---

## A-04. Regiones de despliegue

**Fecha:** 20/12/2026 · **Estado:** aprobado; GKE Autopilot y Direct VPC egress se prueban en la práctica · **Decisión del plan:** D3

### Contexto

La región es de las decisiones más difíciles de revertir: el registro de imágenes, la VM, Cloud Run, los buckets y la red se crean dentro de una región, y cambiarla obliga a recrearlos. El producto lo usan personas en Perú, y el artículo del curso mide tiempos de respuesta en la nube, por lo que la distancia a la región influye en los resultados.

### Alternativas evaluadas

Se midió el tiempo de conexión TCP (un viaje de ida y vuelta) desde una conexión doméstica en Perú, con dos corridas el 20/12/2026. El procedimiento, los datos completos y las limitaciones están en [evidencias/latencia-regiones-2026-12-20.md](evidencias/latencia-regiones-2026-12-20.md), y el script para repetirla en [evidencias/medir-latencia-regiones.sh](evidencias/medir-latencia-regiones.sh).

| Opción | GCP | AWS (S3) | Latencia medida (mediana) | Resultado |
|---|---|---|---|---|
| **A. Santiago + São Paulo** | `southamerica-west1` | `sa-east-1` | GCP ~70 ms · AWS ~102 ms | **Elegida** |
| B. São Paulo en ambas | `southamerica-east1` | `sa-east-1` | GCP ~107–119 ms · AWS ~102 ms | Descartada: ~40–50 ms más que Santiago, con precio parecido |
| C. Estados Unidos | `us-central1` | `us-east-1` | GCP ~160–167 ms · AWS ~102 ms | Descartada: más del doble de latencia hacia GCP, que aloja la API |

### Decisión

- **Google Cloud:** región `southamerica-west1` (Santiago, Chile), zona `southamerica-west1-a`. En esta región van la VM, Cloud Run, Artifact Registry, los buckets de GCS y el laboratorio GKE.
- **AWS:** región `sa-east-1` (São Paulo) para los buckets de S3. CloudFront no tiene región, porque sirve desde los puntos de presencia más cercanos al usuario.
- **Excepción obligatoria:** el certificado de AWS Certificate Manager para CloudFront debe crearse en `us-east-1`, porque CloudFront solo acepta certificados emitidos allí. No es una elección del grupo.

### Justificación

1. **Menor latencia hacia la API.** Santiago tiene ~70 ms frente a ~160 ms de Iowa, es decir, ~55 % menos. Una primera petición HTTPS hace 2 o 3 viajes de ida y vuelta, por lo que la diferencia que percibe el usuario es de unos 200–300 ms.
2. **Coherencia con el artículo.** Las métricas de latencia que se publiquen se miden en la región más cercana a los usuarios, no en una elegida por precio.
3. **AWS desempata por cercanía a la VM.** Desde Perú, São Paulo y Virginia del Norte empatan (~102 ms). El núcleo en Santiago sube los archivos a S3, y São Paulo está en el mismo continente.
4. **Datos en Sudamérica.** Archivos y bases quedan en la región, lo que simplifica la explicación sobre datos personales (Ley N.° 29733) en 9.5.
5. **El sobrecosto es acotado.** La e2-medium cuesta unos USD 11 al mes más en Santiago que en Iowa (~USD 35 frente a ~USD 24, según un agregador externo que se verifica en la calculadora oficial).

### Disponibilidad de servicios en la región

Verificada el 20/12/2026 en la documentación oficial de Google y con la CLI `gcloud` sobre el proyecto (salida en [evidencias/verificar-region-2026-12-20.txt](evidencias/verificar-region-2026-12-20.txt)):

| Servicio | Estado | Observación |
|---|---|---|
| Compute Engine, `e2-medium` | **Confirmado con `gcloud`** | Disponible en las tres zonas de Santiago (`-a`, `-b` y `-c`), todas activas. Cuotas del proyecto: 24 vCPU E2 y 8 IP estáticas |
| Cloud Run | **Confirmado con `gcloud`** | Santiago figura entre las regiones, con **precios de nivel 2** (más altos que el nivel 1 de Iowa). Con escala a cero y el uso de la demostración, el efecto en el costo es pequeño, y se registra en 11.1 |
| Artifact Registry | **Confirmado con `gcloud`** | `southamerica-west1` figura entre las ubicaciones. Cloud Storage responde por medición (ver evidencia de latencia) |
| GKE (API) | **Confirmado con `gcloud`** | La API devuelve versiones y canales válidos para Santiago |
| GKE Autopilot | **Pendiente** | Los precios (SKU) de Autopilot existen para Santiago, pero ni la documentación ni la API lo listan por región. Se confirma al crear el clúster en la etapa 2 |
| Direct VPC egress de Cloud Run | **Confirmado por despliegue** | El 20/12/2026 se desplegó la imagen de ejemplo con `--network=rc-vpc --subnet=rc-subred-run --vpc-egress=private-ranges-only`: la revisión quedó lista con la interfaz de red en `rc-subred-run` y respondió HTTP 200. Servicio borrado después. Evidencia: [prueba-direct-vpc-egress-2026-12-20.txt](evidencias/prueba-direct-vpc-egress-2026-12-20.txt) |

**Plan alternativo si GKE Autopilot falla en Santiago** (Direct VPC egress ya no lo necesita): el laboratorio GKE (que es independiente del resto) puede crearse en `southamerica-east1`, sin afectar la VM ni Cloud Run. Si fallara Direct VPC egress, el respaldo es un conector de acceso a VPC (Serverless VPC Access) en la misma región, con la misma subred reservada. En ambos casos el acuerdo se actualiza con una nota y el motivo.

### Consecuencias

- Todos los recursos de GCP se crean en `southamerica-west1`. Las etiquetas y los nombres lo reflejan.
- El precio de Cloud Run en nivel 2 y de la VM se registra en el capítulo de costos (11.1).
- El informe cita la medición de latencia como justificación (7.5), con sus limitaciones: un solo punto de medición y una sola franja horaria.
- La latencia entre la VM (Santiago) y S3 (São Paulo) se mide en la etapa 6, junto con el resto de métricas de la nube.

### Dónde se usa en el informe

7.5 (estrategia de migración), 7.6 (despliegue en dos plataformas), 9.5 (datos personales), 11.1 y 11.2 (costos y decisiones), y 13.5 (contexto de las métricas en la nube).

---

## A-05. Diseño de red

**Fecha:** 20/12/2026 · **Estado:** aprobado · **Decisión del plan:** D4

### Contexto

Los rangos de direcciones y las subredes no se pueden cambiar sin recrear lo que depende de ellos. Además, Cloud Run (ms-pronóstico) debe llegar por red privada a dos servicios que están dentro de la VM: la base `db-pronostico` y ms-analítica, sin exponerlos a internet. La guía pide en seguridad «reglas de firewall mínimas» y evidencia de permisos mínimos (anexo del plan de migración y 4.1-9).

### Alternativas evaluadas

| Aspecto | Alternativa | Resultado |
|---|---|---|
| Red | Usar la red `default` | Descartada. Crea una subred en cada región y trae reglas amplias, como SSH abierto a todo internet. No permite documentar cada regla |
| Red | **VPC propia en modo personalizado** | **Elegida** |
| Acceso a la VM | Puerto 22 abierto con llaves SSH | Descartada. Expone el puerto a internet y exige repartir llaves |
| Acceso a la VM | **SSH por IAP (túnel de Google)** | **Elegida** |
| Cloud Run a la VM | Conector de acceso a VPC (Serverless VPC Access) | Descartada como primera opción. Google recomienda Direct VPC egress; el conector queda como respaldo |
| Cloud Run a la VM | **Direct VPC egress** | **Elegida** |
| Salida a internet | Cloud NAT | Descartada. La VM tiene IP pública propia, y Google advierte que Cloud NAT con Direct VPC egress puede sumar 30 segundos o más al arranque en frío |
| DNS | Cloud DNS o Route 53 | Descartada. Basta el DNS del registrador del dominio |

### Decisión

**Red:** VPC `rc-vpc` en modo personalizado, con el espacio de direcciones de todas las etapas reservado desde ahora:

| Rango | Nombre | Uso | Se crea en |
|---|---|---|---|
| `10.10.0.0/24` | `rc-subred-vm` | La VM de producción | Etapa 0 |
| `10.10.1.0/26` | `rc-subred-run` | Salida de Cloud Run (Direct VPC egress) | Etapa 0 |
| `10.10.16.0/20` | `rc-subred-gke` | Nodos del laboratorio GKE | Etapa 2 (reservado) |
| `10.20.0.0/16` | Secundario de `rc-subred-gke` | Pods del laboratorio | Etapa 2 (reservado) |
| `10.30.0.0/20` | Secundario de `rc-subred-gke` | Servicios del laboratorio | Etapa 2 (reservado) |

**Direcciones públicas:** una IP externa estática regional (`rc-ip-api`) para la VM, en el nivel de red Premium.

**Firewall:** entrada denegada por defecto, con tres reglas:

| Regla | Origen | Destino | Puertos |
|---|---|---|---|
| `rc-permitir-web` | `0.0.0.0/0` | Etiqueta `rc-web` (VM) | TCP 80 y 443, UDP 443 |
| `rc-permitir-ssh-iap` | `35.235.240.0/20` (IAP de Google) | Etiqueta `rc-ssh` (VM) | TCP 22 |
| `rc-permitir-run-a-datos` | `10.10.1.0/26` (`rc-subred-run`) | Etiqueta `rc-datos` (VM) | TCP 5434 y 8001 |

**Cloud Run:** Direct VPC egress sobre `rc-subred-run`, con `--vpc-egress=private-ranges-only` y una sonda de arranque HTTP sobre `/health`.

**AWS:** S3 y CloudFront no usan VPC, así que no hay red que diseñar. El bucket de archivos bloquea el acceso público y el de la SPA solo acepta lecturas de CloudFront (Origin Access Control).

### Justificación

1. **Cada regla es intencional y documentable.** Una red propia parte de cero: nada está permitido salvo las tres reglas, y cada una se explica en 9.5.
2. **Sin SSH público ni llaves.** El acceso por IAP se controla con IAM (rol `iap.tunnelResourceAccessor`), queda registrado y se revoca quitando el rol.
3. **El firewall puede decir exactamente «solo Cloud Run».** Al darle a Cloud Run su propia subred, la regla de acceso a los datos se limita a ese origen, en lugar de abrirla a toda la red.
4. **Defensa en dos capas para las bases.** Docker publica `db-pronostico` y ms-analítica solo en la IP interna de la VM (cambio de la etapa 3), y el firewall limita el acceso a la subred de Cloud Run. Ninguna base queda alcanzable desde internet.
5. **No hay que rediseñar después.** El espacio del laboratorio GKE queda reservado y sin choques con las redes internas de Docker (`172.x`).
6. **Dimensionamiento de la subred de Cloud Run.** Google exige como mínimo un `/26` y cada instancia ocupa 4 direcciones: 64 direcciones alcanzan para 16 instancias, muy por encima de lo que se configura para ms-pronóstico.

### Consecuencias

- **Arranque más lento en Cloud Run.** Conectar una instancia a la VPC puede demorar su inicio. Se mitiga con la sonda de arranque y se mide en la etapa 6 (arranque en frío).
- **Limitaciones conocidas de Direct VPC egress:** no admite el registro de reglas de firewall para su tráfico ni muestra el nombre de la revisión en los VPC Flow Logs. Se activa el registro en las reglas de SSH y de acceso a los datos, y la limitación se anota en 9.5.
- **Cambiar la subred de Cloud Run** exige un despliegue nuevo, pero no recrear el servicio.
- **Quién puede invocar a Cloud Run** (entrada abierta protegida por el secreto HMAC que ya usa el servicio, o solo interna) no depende de este acuerdo. Se decide y se prueba en el plan P3.
- **DNS:** un registro `A` de `api.` hacia `rc-ip-api`; `app.` pasa de `A` (etapa 3) a `CNAME` hacia CloudFront (etapa 4); y los `CNAME` de validación del certificado de AWS. Se confirma al comprar el dominio que el registrador permite estos registros.

### Dónde se usa en el informe

5.1 (arquitectura final, con la red), 7.3 (Cloud Run), 7.6 (despliegue en dos plataformas), 9.4 y 9.5 (cuentas de servicio, firewall, IAP y HTTPS) y 10 (registros de firewall como evidencia).

---

## A-06. Proyecto de GCP reutilizado y financiado con la prueba gratuita

**Fecha:** 20/12/2026 · **Estado:** aprobado · **Decisión del plan:** D1 y D2

### Contexto

El plan proponía un proyecto nuevo y exclusivo para la Unidad III. El grupo ya tiene un proyecto con la facturación de la prueba gratuita de Google Cloud, y es la única fuente de financiamiento disponible. Un proyecto nuevo tendría que vincularse a esa misma cuenta de facturación, sin ventaja real.

### Decisión

- Se usa el proyecto `eloquent-optics-510915-b3` (nombre `AplicacionesNube2026`, creado el 07/10/2026), con la cuenta `<correo-del-propietario>` y la cuenta de facturación `<cuenta-de-facturacion>`, que factura en soles (PEN).
- **Financiamiento:** prueba gratuita con **US$200 de crédito y vigencia hasta el 29/12/2026** (9 días restantes al 20/12/2026).
- **Presupuesto:** `rc-presupuesto-mensual`, S/ 220 (≈ US$60), con alertas al 50, 80 y 100 %. Solo avisa; un presupuesto no consume ni quita créditos.
- **Limpieza previa:** se eliminaron la red `vpc1` (con sus subredes y su regla de firewall) y el presupuesto `Presupuesto-UNS-GB`, que no tenían carga asociada. Quedan los buckets de App Engine y la red `default`, sin uso.

### Justificación

1. Es el proyecto con la facturación activa; crear otro no aporta financiamiento.
2. Estaba casi vacío (sin VMs, clústeres, Cloud Run ni repositorios), así que no hay recursos ajenos que proteger.
3. El tiempo es la restricción real: con 4 días hasta la entrega (24/12) no conviene gastarlos en reconfigurar cuentas.

### Consecuencias

- **La prueba termina el 29/12/2026.** Los recursos se detienen y, si no se pasa a cuenta de pago (con tarjeta), se pierden. La entrega (24/12) cae dentro de la vigencia; la sustentación puede caer fuera.
- **Medida:** antes del 29/12 se graba la evidencia (capturas, videos y salidas de comandos) y el grupo decide si pasa a pago o deja caducar. Queda pendiente esa decisión.
- **Costos por etiquetas:** como el proyecto no es exclusivo, la tabla de costos del capítulo XI se filtra por la etiqueta `app=restaurantcloud`.
- **Prioridad de las etapas:** con 9 días de crédito se prioriza lo que exige la guía (Artifact Registry, VM, Cloud Run, AWS mínimo) y el laboratorio GKE se hace corto y se borra al terminar.

### Dónde se usa en el informe

11.1 y 11.2 (costos y financiamiento), 7.5 (estrategia de despliegue) y 12 (riesgos: vencimiento de la prueba).

---

## A-07. En AWS solo la SPA, con S3 en `us-east-2`

**Fecha:** 21/12/2026 · **Estado:** aprobado · **Plan:** [P4](../etapa-4-segunda-plataforma/plan.md), decisiones D-4.1 y D-4.3 · **Modifica:** A-01 (archivos) y A-04 (región de AWS)

### Contexto

- **Región:** la cuenta de AWS (`353728888838`, plan gratuito) está dentro de una organización de AWS con una política que limita las regiones. El 21/12/2026, `s3:CreateBucket` fue rechazado en `us-east-1` y `sa-east-1` y aceptado en `us-east-2`. Evidencia: [region-scp-2026-12-21.txt](../etapa-4-segunda-plataforma/evidencias/region-scp-2026-12-21.txt). Con esta cuenta, la región `sa-east-1` de A-04 no es posible.
- **Archivos:** la etapa 3 dejó los archivos en MinIO dentro de la VM, como solución provisional. Moverlos a S3 exige un usuario IAM, copiar objetos, cambiar las variables del núcleo y volver a probar subidas y descargas, a 3 días de la entrega.

### Alternativas evaluadas

| Alternativa | Resultado |
|---|---|
| **A. Solo la SPA en S3 + CloudFront** | **Elegida** |
| B. SPA y archivos en S3 (A-01 completo) | Descartada para esta entrega: más trabajo y riesgo, y los archivos quedarían en Ohio, fuera de Sudamérica (debilita el argumento de A-04 sobre la Ley 29733) |

### Decisión

- En AWS se despliega **solo la SPA**: S3 en `us-east-2`, servida por CloudFront en `app.aurea.it.com`. El certificado sigue en `us-east-1`, como exige CloudFront.
- Los archivos siguen en MinIO dentro de la VM de GCP (Santiago), servidos por Caddy en `api.aurea.it.com`.

### Justificación

1. Cumple la guía 4.3: AWS sirve un componente funcional (la aplicación web) que se comunica con la API en GCP por HTTPS.
2. `us-east-2` es la única región probada que la cuenta permite. Para la SPA no influye, porque CloudFront sirve desde el punto de presencia más cercano (hay uno en Lima).
3. Los datos de negocio y los archivos se quedan en Sudamérica.

### Consecuencias

- Los archivos en S3 pasan a **trabajo futuro**.
- El informe declara «despliegue en dos plataformas con componentes funcionales comunicados» y sus limitaciones: dos puntos de falla, y un viaje extra de preflight CORS que se mide en la etapa 6.

### Dónde se usa en el informe

2.2.9, 4.7, 5.1, 7.6, 11.1 y Trabajo futuro.

---

## A-08. GCP se detiene al terminar la prueba gratuita

**Fecha:** 22/12/2026 · **Estado:** aprobado · **Resuelve:** la decisión pendiente de A-06 (D5 del plan P7)

### Decisión

El proyecto de GCP no pasa a cuenta de pago. Se deja que la prueba gratuita termine el 29/12/2026.

### Consecuencias

- **La API y las bases dejan de funcionar.** `app.aurea.it.com` puede seguir cargando desde AWS, pero sin iniciar sesión ni mostrar datos.
- La entrega (24/12) cae dentro del plazo. **Una sustentación o una revisión posterior al 29/12 no podrá usar las URLs:** haría falta un video grabado antes o el entorno QA local.
- El panel, las métricas y los registros de GCP tampoco se podrán consultar. Lo que no esté guardado como evidencia se pierde.
- Los respaldos y los snapshots están en el mismo proyecto. Solo queda a salvo lo descargado: el respaldo del 23/12 (UTC).

### Antes del 29/12

| Tarea | Responsable |
|---|---|
| Grabar un video del flujo central en las URLs reales, y del panel de observabilidad | Grupo |
| Descargar un último respaldo de las bases | Claude, cuando el grupo lo pida |
| Informar al docente de la fecha hasta la que funcionan las URLs, también en el informe | Grupo |

### Dónde se usa en el informe

Portada (vigencia de las URLs), 11.2 (límites) y Limitaciones.
