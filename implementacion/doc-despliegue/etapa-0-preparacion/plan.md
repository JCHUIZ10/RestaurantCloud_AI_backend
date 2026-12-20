# Plan P0 — Etapa 0: decisiones de base y preparación

**Estado:** propuesta, pendiente de aprobación del grupo · **Fecha:** 20/12/2026 · **Rama:** `betta`
**Viene de:** [00-analisis-etapas.md](../00-analisis-etapas.md) · **Alimenta:** P1 a P7, informe 7.5 y 11.2
**Acuerdos aprobados:** [acuerdos.md](acuerdos.md) — A-01 (D7 y D8: archivos y frontend en AWS), A-02 (D9: dominio propio) y A-03 (D6: bases de datos en la VM), todos del 20/12/2026.

En esta etapa no se despliega nada. Se toman las decisiones que **cuestan caro cambiar después** y se deja listo lo que necesitan las etapas siguientes: cuentas, proyecto, red, nombres, presupuesto y herramientas.

---

## 1. Criterio: decidir primero lo que no se puede cambiar barato

| Decisión | ¿Se puede cambiar después? | Se decide en |
|---|---|---|
| ID del proyecto de GCP | **No**, es permanente | P0 |
| Región de GCP y de AWS | Solo recreando todo (VM, registro, Cloud Run, buckets) | P0 |
| Nombres de los buckets | **No**, hay que crear otro y copiar | P0 |
| Dónde vive la base de datos (VM o Cloud SQL) | Requiere migrar datos y probar RLS de nuevo | P0 |
| Dónde viven los archivos (MinIO o S3) | Requiere copiar objetos y cambiar configuración | P0 |
| Dominio y nombres de host | Cambia certificados, `APP_URL`, CORS, enlaces de correo y webhooks | P0 |
| Rango de la red (VPC y subred) | Solo recreando la red y lo que cuelga de ella | P0 |
| Alcance en AWS | Define el dominio, la red y los costos | P0 |
| Tamaño de la VM | **Sí**: se apaga, se cambia el tipo y se enciende | P3 o P6, con datos |
| Servicio del laboratorio GKE | Sí, es un laboratorio aparte | P2 |
| Herramienta de la prueba de carga | Sí | P6 |

## 2. Hallazgos del código que condicionan las decisiones

1. **ms-pronóstico depende de dos piezas de la VM:** su base `db-pronostico` y ms-analítica (`ANALITICA_URL`). En Cloud Run tiene que alcanzarlas por la red privada.
2. **Kong no enruta a ms-pronóstico.** Lo llaman el núcleo, la cola y el planificador mediante `PRONOSTICO_URL` (ancla común en `docker-compose.prod.yml`). Para usar Cloud Run basta con cambiar esa variable; Kong no se toca.
3. **La base del núcleo usa `pgcrypto`, `unaccent` y `pg_trgm`, funciones `SECURITY DEFINER` y RLS con `FORCE`.** El diseño de la Etapa 9 da por hecho que la conexión de administración (`pgsql_admin`) es superusuario y salta RLS para migrar y sembrar (`04_rls_security.sql`). En Cloud SQL ese usuario **no es superusuario**, así que el camino de migraciones y semillas tendría que volver a probarse.
4. **El frontend usa JWT Bearer guardado en `localStorage`, sin cookies,** y la URL de la API sale de `VITE_API_URL` al compilar. Puede servirse desde otro origen (otra nube) sin problemas de cookies. Kong ya tiene CORS configurable (`__KONG_CORS_ORIGENES__`).
5. **Laravel ya usa el driver `s3` contra MinIO.** Pasar a Amazon S3 es configuración, no código.
6. **Los contenedores escriben logs con el driver `json-file`.** Para Cloud Logging hay que cambiarlo o leer esos archivos con el agente.
7. **En el equipo de trabajo no están instalados `gcloud` ni `aws`.** `kubectl` viene con Docker Desktop, pero GKE necesita además el complemento `gke-gcloud-auth-plugin`.

## 3. Decisiones propuestas

### D1. Cuentas y facturación

- **GCP:** hay una cuenta en uso (el bucket `rc-modelos-demo-aurea` existe). Falta confirmar qué cuenta de facturación se usa: prueba gratuita de USD 300, créditos educativos del docente o tarjeta propia.
- **AWS:** las cuentas nuevas entran al plan gratuito, con hasta USD 200 de crédito durante un máximo de 6 meses. Al terminar ese plazo la cuenta se cierra si no se pasa a pago. Para una entrega de fin de año alcanza, pero hay que saberlo.
- **Propuesta:** una sola persona es dueña de la facturación en cada nube, y el resto del grupo entra con roles limitados (D11).

### D2. Proyecto de GCP

- **Propuesta:** un **proyecto nuevo y exclusivo** para la Unidad III, por ejemplo `restaurantcloud-u3-<sufijo>`. El ID no se puede cambiar.
- **Por qué:**
  - la facturación del proyecto es justo la tabla de costos del capítulo XI, sin mezclas;
  - al final se puede apagar entero.
- El bucket de demostración actual puede quedarse donde está; ya no se usará en producción (D7).

### D3. Regiones

Es la decisión más difícil de revertir.

| Opción | GCP | AWS | A favor | En contra |
|---|---|---|---|---|
| **A. Santiago** (recomendada si la medición la confirma) | `southamerica-west1` | `sa-east-1` (São Paulo) para S3 | Probablemente la menor latencia desde Lima; datos en Sudamérica | e2-medium ~43 % más cara que en Iowa |
| B. São Paulo | `southamerica-east1` | `sa-east-1` | Ambas nubes en la misma ciudad | Precio parecido a Santiago; posiblemente más lejos de Lima |
| C. EE. UU. | `us-central1` | `us-east-1` | La más barata y con todos los servicios | Más latencia para usuarios en Perú, que es justo lo que mide el artículo |

- **Propuesta:**
  1. Medir antes de decidir (10 minutos): latencia desde Lima a cada región con `gcping.com` (GCP) y `cloudping.info` (AWS), con capturas. Esa medición **justifica la región en el informe**.
  2. Si Santiago gana, elegir la opción A.
- **Comprobación obligatoria en la región elegida:** que estén Cloud Run, Artifact Registry, GKE Autopilot y Direct VPC egress.
- **Referencia de precios** (agregador externo, verificar en la calculadora oficial): e2-medium ~USD 35/mes en Santiago frente a ~USD 24/mes en Iowa.

### D4. Red

- **VPC propia `rc-vpc`** en modo personalizado, con una subred `rc-subred-<región>` de rango `10.10.0.0/24`. No se usa la red `default`, que trae reglas amplias (SSH abierto a internet); una red propia permite documentar cada regla en 9.5.
- **IP externa estática reservada** para la VM. Si la IP cambiara al reiniciar, se romperían el DNS y el certificado.
- **Firewall mínimo:**
  - `80/443` desde internet, solo hacia la VM (por etiqueta de red);
  - **SSH solo por IAP** (rango `35.235.240.0/20`). La VM no expone el puerto 22 a internet y no hay llaves SSH que repartir; se entra con `gcloud compute ssh --tunnel-through-iap`;
  - desde la subred hacia la VM, solo los puertos que Cloud Run necesita (base de pronóstico y ms-analítica), detallados en P3.
- **Cloud Run usará Direct VPC egress** sobre la misma subred, con salida solo a IPs privadas. Es la opción que recomienda Google: no requiere conector y no tiene costo de cómputo propio.

### D5. Máquina virtual

| Parámetro | Propuesta | Motivo |
|---|---|---|
| Tipo | `e2-medium` (2 vCPU fraccionadas, 4 GiB) | El sistema midió ~1,01 GiB en reposo. Si en la prueba de carga la CPU se satura, se pasa a `e2-standard-2` (cambio sin recrear) |
| Disco | `pd-balanced` de 30 GB | Imágenes, volúmenes de las bases y logs locales |
| Sistema | Ubuntu 24.04 LTS | Soportado por Docker Engine y por el Ops Agent |
| Agente | Ops Agent instalado **al crear la VM** | Métricas de CPU, memoria y disco desde el primer día (capítulo X) |
| Respaldo del disco | Programación de snapshots diarios con retención de 7 días | Cubre 12.2 sin trabajo extra |
| Cuenta de servicio | Propia (`sa-vm`), no la predeterminada de Compute | Permisos mínimos (D11) |

### D6. Bases de datos: en la VM, no en Cloud SQL

- **Propuesta:** PostgreSQL (núcleo, analítica, pronóstico), MongoDB y Redis siguen **en contenedores dentro de la VM**.
- **Por qué:**
  - **RLS (hallazgo 3):** en Cloud SQL el usuario administrador no es superusuario. El camino probado de migraciones y semillas de la Etapa 9 tendría que rediseñarse y volver a verificarse, a 4 días de la entrega. Es exactamente el tipo de cambio drástico que hay que evitar.
  - **Lo que pide la guía:** acepta «base de datos Cloud operativa **o servicio de persistencia equivalente**». Una base en Compute Engine, con respaldo y restauración probados, cumple.
  - **Alcance:** MongoDB y Redis no tienen equivalente administrado barato en GCP. Cloud SQL solo cubriría una parte.
  - **Costo:** Cloud SQL suma desde ~USD 8/mes en la máquina más chica, que además no tiene SLA.
- **En el informe:** Cloud SQL va como **trabajo futuro justificado**, con la razón técnica (RLS y superusuario). Es un argumento defendible ante el docente.

### D7. Almacenamiento de archivos y buckets

- **Archivos de la aplicación** (logos, comprobantes, adjuntos): **Amazon S3 desde la etapa 3**, sin pasar por MinIO en producción.
  - **Por qué:** si en la etapa 3 se monta MinIO en la VM, hay que publicarlo con su propio subdominio (`FILES_DOMAIN`) y en la etapa 4 copiar todo a S3 y desmontarlo. Ir directo a S3 ahorra esa vuelta.
  - **Lo que necesita:** que la cuenta de AWS exista desde la etapa 0. MinIO sigue en desarrollo y QA.
- **Modelo de IA:** bucket **privado** de GCS en la región elegida, `<proyecto>-modelos`, de lectura solo para la cuenta de servicio de Cloud Run. En producción `MODELOS_GCS_ANONIMO=false`.
- **Respaldos:** bucket de GCS `<proyecto>-respaldos`, con regla de ciclo de vida que borra a los 30 días. Ahí van `pg_dump` y `mongodump` (etapa 7).
- **Bucket de S3:** `restaurantcloud-archivos-<sufijo>` en la región de AWS elegida, con bloqueo de acceso público activado. Los archivos se sirven con URLs firmadas, como hoy.

### D8. Segunda plataforma: alcance en AWS

Al revisar el código cambia la recomendación del análisis inicial: una réplica de ms-pronóstico en AWS necesitaría su base y ms-analítica, que viven en GCP. Habría que abrir bases entre nubes o montar una VPN, y además pagar un balanceador.

| Opción | Qué corre en AWS | Valoración |
|---|---|---|
| 1. Solo S3 | Archivos | Riesgo alto de que la guía (4.3) lo califique como **servicio auxiliar** |
| **2. S3 + frontend en S3 con CloudFront** (recomendada) | Archivos y la aplicación web que usa el cliente | **Componente funcional real.** El navegador carga la SPA desde AWS y esta llama a la API en GCP por HTTPS: un flujo entre dos nubes que se puede diagramar y medir. Costo casi nulo. No hay cookies que compartir (hallazgo 4) |
| 3. Réplica de ms-pronóstico en ECS Express Mode | Cómputo de IA | Necesita su base y ms-analítica a través de internet o VPN. ECS Express crea un balanceador de aplicaciones que se cobra aparte |
| 4. AWS App Runner | — | **Descartada:** AWS dejó de aceptar clientes nuevos el 30/04/2026 |

- **Propuesta:** la **opción 2**. En el informe se declara como «**despliegue en dos plataformas con componentes funcionales comunicados**»:
  - frontend y archivos en AWS;
  - API, microservicios, IA y datos en GCP.
  - No se presenta como multicloud activo-activo.

### D9. Dominio y nombres de host

La opción 2 de D8 pide separar desde ya el frontend y la API en dos nombres. Así la etapa 4 solo mueve el DNS de uno de ellos, sin tocar el otro.

| Host | Etapa 3 | Etapa 4 en adelante |
|---|---|---|
| `app.<dominio>` | Caddy en la VM sirve la SPA | CloudFront (S3) sirve la SPA |
| `api.<dominio>` | Caddy → Kong en la VM | Sin cambios |

- **Propuesta:** **comprar un dominio** (~USD 10–15 al año).
  - **Por qué:** CloudFront solo usa un nombre propio si hay un dominio con certificado de AWS. `sslip.io` sirve para la VM, pero no para CloudFront.
  - **Qué más permite:**
    - URLs estables para el informe;
    - webhooks de Stripe que no cambian;
    - si más adelante se quiere, SPF y DKIM para el correo.
- **Alternativa sin comprar:** `api.<ip>.sslip.io` para la API y el dominio `dxxxx.cloudfront.net` para la web. Funciona, pero las URLs son feas y cambian si se recrea la distribución.
- **Desde la etapa 3, aunque la SPA todavía esté en la VM:**
  - se compila con `VITE_API_URL=https://api.<dominio>/api/v1`;
  - Kong lleva `app.<dominio>` en sus orígenes CORS.
  - Así la etapa 4 no obliga a recompilar ni a reconfigurar.

### D10. Secretos

- **Propuesta:** **Secret Manager** como fuente única de los secretos de producción.
  - **VM:** el `.env` de producción (generado con `generar-env`) se guarda como un secreto. Al desplegar se descarga con `gcloud secrets versions access` y se escribe con permisos `600`. No vive en ningún otro lugar.
  - **Cloud Run:** recibe `PRONOSTICO_SECRETO`, `ANALITICA_SECRETO` y la contraseña de su base como variables enlazadas a Secret Manager.
  - **AWS:** las llaves del usuario IAM de S3 se guardan en el mismo `.env`, es decir, en Secret Manager.
- **Mejora opcional para el informe:** federación de identidad GCP → AWS, sin llaves fijas. Queda como trabajo futuro salvo que sobre tiempo.

### D11. Identidades y permisos mínimos

| Identidad | Roles | Para qué |
|---|---|---|
| Dueño (1 integrante) | Propietario del proyecto y de la facturación | Administración y costos |
| Demás integrantes | `viewer` + `iap.tunnelResourceAccessor` + `logging.viewer`; `artifactregistry.writer` y `run.developer` para quien despliegue | Ver, entrar por IAP y publicar sin ser dueños |
| `sa-vm` (cuenta de servicio de la VM) | `artifactregistry.reader`, `logging.logWriter`, `monitoring.metricWriter`, `secretmanager.secretAccessor` (solo el secreto del `.env`), `storage.objectCreator` (solo el bucket de respaldos) | Descargar imágenes, enviar logs y métricas, leer su configuración y subir respaldos |
| `sa-pronostico` (Cloud Run) | `storage.objectViewer` (solo el bucket de modelos), `secretmanager.secretAccessor` (solo sus secretos) | Leer el modelo y sus secretos |
| `sa-gke-lab` (nodos del laboratorio) | `artifactregistry.reader`, `logging.logWriter`, `monitoring.metricWriter` | Descargar la imagen del laboratorio |
| AWS: usuario `rc-app-s3` | Política limitada a `s3:GetObject`, `PutObject` y `DeleteObject` sobre su bucket | Que Laravel suba y firme archivos |
| AWS: usuario o rol de despliegue | Escritura en el bucket de la SPA e invalidación de CloudFront | Publicar el frontend |

### D12. Convenciones de nombres, versiones y etiquetas

- **Prefijo de recursos:** `rc-`. Por ejemplo `rc-vm-prod`, `rc-vpc`, `rc-subred-<región>` y `rc-registro` (repositorio de Artifact Registry).
- **Etiquetas en cada recurso de GCP:** `app=restaurantcloud`, `entorno=prod|lab` y `etapa=e1…e7`.
  - **Por qué:** el informe de facturación se puede filtrar por etiqueta. Así el capítulo XI muestra el costo de cada etapa, y en particular el del laboratorio GKE, sin estimarlo a mano.
- **Versión de las imágenes:** `v3.0.0-<commit7>` para la entrega de la Unidad III, con el tag de git `v3.0.0` en el mismo commit.
  - Las correcciones posteriores suben el último número.
  - `latest` nunca se usa.

### D13. Presupuesto y alertas

Estimación mensual en la región de Santiago con la arquitectura propuesta. Son cifras orientativas y se confirman con la calculadora oficial al ejecutar P0:

| Recurso | Costo mensual aproximado |
|---|---|
| VM e2-medium (24 h) | ~USD 35 |
| Disco 30 GB, snapshots e IP estática | ~USD 8–10 |
| Cloud Run (escala a cero) | ~USD 0–5 |
| Artifact Registry (~4 GB) | ~USD 0,5 |
| Laboratorio GKE (unas horas) | Pocos dólares de nodos; la tarifa de gestión la cubre el crédito mensual de USD 74,40 de GKE (un clúster Autopilot o zonal) |
| Cloud Logging y Monitoring | Dentro del uso gratuito a este volumen |
| AWS: S3 y CloudFront | ~USD 0–2 |
| Dominio | ~USD 10–15 al año |
| **Total** | **~USD 50–60 al mes**, sobre todo la VM |

- **Presupuesto en GCP:** USD 60 al mes, con alertas al 50, 90 y 100 % al correo del dueño.
- **En AWS:** alerta de presupuesto equivalente.
- **Ahorro posible:** apagar la VM cuando no se use. Entonces solo se paga disco e IP, pero las URLs dejan de responder. Se decide según cuándo deban estar disponibles para el docente.

### D14. Herramientas en el equipo de trabajo

- Google Cloud CLI (`gcloud`) con `gke-gcloud-auth-plugin`.
- AWS CLI v2.
- `kubectl`: ya instalado con Docker Desktop.
- `k6`: se instala en la etapa 6.

## 4. Arquitectura que resulta de estas decisiones

```mermaid
flowchart LR
  U[Usuario en Perú] -->|HTTPS app.dominio| CF[AWS CloudFront]
  CF --> S3W[(S3: SPA compilada)]
  U -->|HTTPS api.dominio| C
  subgraph GCP [GCP · región elegida · rc-vpc]
    subgraph VM [VM rc-vm-prod · Docker Compose]
      C[Caddy TLS] --> K[Kong] --> API[Núcleo Laravel]
      K --> AN[ms-analítica] & NO[ms-notificaciones]
      API --- PG[(PostgreSQL núcleo)] & R[(Redis)]
      AN --- PGA[(PG analítica)]
      NO --- MG[(MongoDB)]
      PGP[(PG pronóstico)]
    end
    API -->|PRONOSTICO_URL HTTPS| CR[Cloud Run ms-pronóstico]
    CR -->|Direct VPC egress| PGP & AN
    CR --> GM[(GCS modelos privado)]
    AR[Artifact Registry] -.imágenes.-> VM & CR
    SM[Secret Manager] -.secretos.-> VM & CR
    VM -.respaldos.-> GR[(GCS respaldos)]
    VM -.logs y métricas.-> OBS[Cloud Logging / Monitoring]
  end
  API -->|URLs firmadas| S3A[(S3: archivos)]
  U -->|descarga firmada| S3A
```

El laboratorio GKE (etapa 2) va aparte: un clúster temporal en la misma región, que se borra al terminar.

## 5. Cambios de código que estas decisiones implican

Se ejecutan en las etapas indicadas; aquí solo se registran para que nada sorprenda:

| Cambio | Etapa |
|---|---|
| Crear `docker-compose.registro.yml` (imágenes del registro en vez de `build:`) | 1 |
| Kong se queda con la imagen pública y la configuración montada (opción A del manual): sigue en la VM, no va a Cloud Run ni a GKE | 1 |
| Override para GCP: publicar `db-pronostico` y ms-analítica **solo en la IP interna** de la VM; MinIO opcional (perfil) cuando se usa S3; logs hacia Cloud Logging | 3 |
| `PRONOSTICO_URL` hacia la URL de Cloud Run; `MODELOS_REPOSITORIO` hacia el bucket privado y `MODELOS_GCS_ANONIMO=false` | 3 |
| Caddy con dos sitios (`app.` y `api.`); orígenes CORS de Kong con `app.<dominio>`; SPA compilada con `VITE_API_URL` | 3 |
| Variables de S3 en `.env.production.example` (sin `AWS_ENDPOINT`, `AWS_USE_PATH_STYLE_ENDPOINT=false`) | 3 |
| `verificar-despliegue.sh`: aceptar puertos publicados solo en la IP interna | 3 |
| Publicación de la SPA en S3 e invalidación de CloudFront (script) | 4 |

## 6. Lista de ejecución de la etapa 0

Una vez aprobado este plan:

1. [ ] Medir latencias desde Lima (GCP y AWS) y guardar capturas → fijar regiones (D3).
2. [ ] Instalar `gcloud`, `gke-gcloud-auth-plugin` y AWS CLI (D14).
3. [ ] Crear el proyecto de GCP, vincular la facturación y crear el presupuesto con alertas (D2, D13).
4. [ ] Habilitar las APIs: Compute, Artifact Registry, Cloud Run, Secret Manager, IAM, Logging, Monitoring, Container (GKE) e IAP.
5. [ ] Crear la red `rc-vpc`, la subred, la IP estática y las reglas de firewall (D4).
6. [ ] Crear las cuentas de servicio y asignar los roles; agregar a los integrantes (D11).
7. [ ] Crear los buckets de modelos (y subir el modelo vigente) y de respaldos (D7).
8. [ ] Crear o confirmar la cuenta de AWS, la alerta de presupuesto, el bucket de archivos con acceso público bloqueado y el usuario `rc-app-s3` (D7, D11).
9. [ ] Comprar el dominio, o confirmar la alternativa sin dominio (D9).
10. [ ] Escribir `cierre.md` con lo hecho, las capturas y el costo inicial.

Los recursos que cobran por existir (la VM y el clúster GKE) **no** se crean en esta etapa.

## 7. Evidencias para el informe

- Capturas de la medición de latencia por región → justificación de la región (7.5).
- Proyecto, presupuesto y alertas → 11.1 y 11.2.
- Red, firewall y cuentas de servicio con sus roles → 9.4 y 9.5.
- Esta tabla de decisiones → 7.5 (estrategia), 11.2 (decisiones de costo) y 2.2.9 (tipo de despliegue en dos plataformas).

## 8. Preguntas para el grupo

1. **Facturación:** ¿con qué cuenta se paga GCP (prueba gratuita, créditos educativos o tarjeta)? ¿Hay cuenta de AWS o se crea una?
2. **Dominio:** ¿se compra uno, o se usa la alternativa sin dominio?
3. **AWS:** ¿están de acuerdo con la opción 2 de D8 (archivos y frontend en AWS)?
4. **Disponibilidad:** ¿la aplicación debe estar encendida todo el tiempo hasta la sustentación, o se puede apagar la VM fuera de las pruebas?
5. **Integrantes:** ¿cuántos necesitan acceso, y quién despliega?
