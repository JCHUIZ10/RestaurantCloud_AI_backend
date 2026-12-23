# Plan P0 — Etapa 0: decisiones de base y preparación

**Estado:** propuesta, pendiente de aprobación del grupo · **Fecha:** 20/12/2026 · **Rama:** `betta`
**Viene de:** [00-analisis-etapas.md](../00-analisis-etapas.md) · **Alimenta:** P1 a P7, informe 7.5 y 11.2
**Acuerdos aprobados:** [acuerdos.md](acuerdos.md) — A-01 (D7 y D8: archivos y frontend en AWS), A-02 (D9: dominio propio), A-03 (D6: bases de datos en la VM), A-04 (D3: regiones), A-05 (D4: red) y A-06 (D1 y D2: proyecto y créditos de prueba), todos del 20/12/2026.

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

- **GCP (confirmado el 20/12/2026):** se usa la **prueba gratuita** de la cuenta `<correo-del-propietario>`, con **US$200 de crédito** y **9 días restantes** (hasta el 29/12/2026). La cuenta de facturación `<cuenta-de-facturacion>` factura en **soles (PEN)**.
  - Un presupuesto con alertas no consume ni quita créditos; solo avisa. Los créditos terminan por tiempo (29/12) o por gasto.
  - Al terminar la prueba los recursos se detienen. Seguir exige pasar a cuenta de pago (con tarjeta) o aceptar que se pierdan. Hay que decidirlo antes del 29/12 y, mientras tanto, **grabar la evidencia** (A-06).
- **AWS:** las cuentas nuevas entran al plan gratuito, con hasta USD 200 de crédito durante un máximo de 6 meses. Al terminar ese plazo la cuenta se cierra si no se pasa a pago. Para una entrega de fin de año alcanza, pero hay que saberlo.
  - **Confirmado el 21/12/2026:** cuenta `353728888838`, plan gratuito con **US$120** de crédito, con regiones limitadas por una política de la organización (ver paso 8 de la sección 6).
- **Propuesta:** una sola persona es dueña de la facturación en cada nube, y el resto del grupo entra con roles limitados (D11).

### D2. Proyecto de GCP

- **Decisión (cambió el 20/12/2026):** se **reutiliza** el proyecto existente `eloquent-optics-510915-b3` (nombre `AplicacionesNube2026`, creado el 07/10/2026), porque es el que tiene la facturación de la prueba gratuita. Ver A-06.
- **Inventario antes de usarlo:** estaba casi limpio. Sin VMs, clústeres, Cloud Run ni repositorios de imágenes; solo dos buckets de App Engine (`appspot.com`, EE. UU.) y las cuentas de servicio por defecto. Había una red `vpc1` (2 subredes, 1 regla de firewall, sin instancias) y un presupuesto de S/ 40; **ambos se borraron** a pedido del grupo. Queda la red `default`, que no se usa.
- **Costo de esta decisión:** el proyecto no es exclusivo, así que la tabla de costos del capítulo XI se filtra por etiquetas (`app=restaurantcloud`, D12) y no por proyecto.
- El bucket de demostración actual (`rc-modelos-demo-aurea`) puede quedarse donde está; ya no se usará en producción (D7).

### D3. Regiones

Es la decisión más difícil de revertir. Se tomó con una medición propia, no con suposiciones: [evidencias/latencia-regiones-2026-12-20.md](evidencias/latencia-regiones-2026-12-20.md) (20/12/2026, dos corridas, script reproducible).

**Latencia de red medida desde Perú** (mediana de la primera corrida, un viaje de ida y vuelta):

| GCP | ms | AWS | ms |
|---|---|---|---|
| **southamerica-west1 (Santiago)** | **~70** | **sa-east-1 (São Paulo)** | **~102** |
| southamerica-east1 (São Paulo) | ~107–119 | us-east-1 (Virginia del Norte) | ~102 |
| us-east1 / us-east4 | ~141–156 | us-east-2 (Ohio) | ~118 |
| us-central1 (Iowa) | ~160–167 | mx-central-1 (Querétaro) | ~134 |
| northamerica-south1 (Querétaro) | ~181–182 | us-west-2 (Oregón) | ~174 |

**Propuesta para GCP: `southamerica-west1` (Santiago), zona `southamerica-west1-a`.**

- **Latencia:** ~55 % menor que en Iowa (70 frente a 160 ms por viaje). Una primera petición HTTPS hace 2 o 3 viajes, así que la diferencia para el usuario es de unos 200–300 ms. El artículo mide justamente tiempos de respuesta en la nube.
- **Costo:** la e2-medium cuesta ~USD 35 al mes en Santiago frente a ~USD 24 en Iowa (agregador externo; se verifica en la calculadora oficial). Son ~USD 11 al mes más, que se aceptan a cambio de la latencia.
- **Servicios (verificado el 20/12/2026 en la documentación oficial de Google):**
  - **Confirmado:** `e2-medium` está en las tres zonas de Santiago, y Cloud Run está disponible, pero con **precios de nivel 2** (más altos que los de Iowa). Con escala a cero el efecto es pequeño y se registra en 11.1.
  - **Confirmado con `gcloud` (20/12/2026, [salida](evidencias/verificar-region-2026-12-20.txt)):** `e2-medium` en las zonas -a, -b y -c, Artifact Registry, Cloud Run y la API de GKE (versiones y canales) en Santiago.
  - **Direct VPC egress confirmado** el 20/12/2026 con un despliegue de prueba en Cloud Run (sección 6, paso 5).
  - **Pendiente:** GKE Autopilot. Ni la documentación ni la API lo listan por región; se confirma al crear el clúster de la etapa 2. Detalle y plan alternativo en el acuerdo A-04.

**Propuesta para AWS: `sa-east-1` (São Paulo) para los buckets de S3.**

- **Latencia:** desde Perú, São Paulo y Virginia empatan (~102 ms). El desempate es la distancia a la VM: el núcleo sube los archivos a S3 desde Santiago, y São Paulo está en el mismo continente.
- **Ubicación de los datos:** archivos y bases quedan en Sudamérica, lo que simplifica la explicación sobre datos personales (Ley N.° 29733) en 9.5.
- **Costo:** el almacenamiento en São Paulo es más caro por GB, pero el volumen de la demostración es de megabytes; la diferencia es de centavos.
- **CloudFront no tiene región:** sirve la SPA desde los puntos de presencia más cercanos al usuario.
- **Excepción obligatoria:** el certificado de AWS Certificate Manager para CloudFront **debe crearse en `us-east-1`**, porque CloudFront solo acepta certificados de esa región. No es una elección del grupo y se documenta así.

| Opción | GCP | AWS (S3) | Resultado |
|---|---|---|---|
| **A. Santiago + São Paulo** | `southamerica-west1` | `sa-east-1` | **Propuesta** |
| B. São Paulo en ambas | `southamerica-east1` | `sa-east-1` | ~40–50 ms más de latencia que Santiago, con precio parecido |
| C. EE. UU. | `us-central1` | `us-east-1` | La más barata, pero más del doble de latencia desde Perú |

### D4. Red

**Criterio:** los rangos de direcciones y las subredes no se pueden cambiar sin recrear lo que cuelga de ellos. Por eso se reserva desde ahora el espacio de **todas** las etapas, incluido el laboratorio GKE, aunque algunas subredes se creen más adelante.

#### VPC y plan de direcciones

- **VPC propia `rc-vpc`** en modo personalizado. No se usa la red `default`: trae una subred en cada región y reglas amplias, como SSH abierto a todo internet. Con una red propia cada regla es intencional y se puede documentar en 9.5.
- **Plan de direcciones** (todo en `southamerica-west1`):

| Rango | Nombre | Uso | Se crea en |
|---|---|---|---|
| `10.10.0.0/24` | `rc-subred-vm` | La VM de producción (y otras VMs, si hicieran falta) | Etapa 0 |
| `10.10.1.0/26` | `rc-subred-run` | Salida de Cloud Run hacia la VPC (Direct VPC egress) | Etapa 0 |
| `10.10.16.0/20` | `rc-subred-gke` | Nodos del laboratorio GKE | Etapa 2 (reservado) |
| `10.20.0.0/16` | Rango secundario de `rc-subred-gke` | Pods del laboratorio | Etapa 2 (reservado) |
| `10.30.0.0/20` | Rango secundario de `rc-subred-gke` | Servicios del laboratorio | Etapa 2 (reservado) |

- **Por qué estos tamaños:**
  - **Subred de Cloud Run:** Google exige que la subred de Direct VPC egress sea como mínimo `/26`, y cada instancia ocupa 4 direcciones. Una `/26` (64 direcciones) alcanza para 16 instancias, muy por encima del máximo que se configurará para ms-pronóstico.
  - **Subred propia para Cloud Run:** permite que el firewall diga exactamente «solo Cloud Run puede llegar a la base de pronóstico», en lugar de abrirlo a toda la red.
  - **Sin choques con Docker:** ningún rango coincide con las redes internas de Docker en la VM (`172.17.0.0/16` y las de Compose, en `172.x`).

#### Direcciones públicas

- **IP externa estática** regional (`rc-ip-api`) para la VM, en el nivel de red **Premium** (el predeterminado):
  - **Estática:** si la IP cambiara al reiniciar la VM, se romperían el DNS de `api.<dominio>` y el certificado.
  - **Premium:** el tráfico entra a la red de Google en el punto más cercano al usuario y viaja por la red de Google hasta Santiago. El nivel Standard es más barato en tráfico de salida, pero viaja por internet público. Con el volumen de la demostración, la diferencia de costo es mínima.
- **Sin Cloud NAT:**
  - la VM tiene IP pública propia;
  - Cloud Run sale a internet por su camino normal (ver más abajo).
  - Google advierte que Direct VPC egress combinado con Cloud NAT puede sumar 30 segundos o más al arranque en frío.

#### Reglas de firewall

Todo lo que no está permitido queda bloqueado por la regla implícita de la VPC (denegar entrada).

| Regla | Dirección | Origen | Destino (etiqueta de red) | Puertos | Para qué |
|---|---|---|---|---|---|
| `rc-permitir-web` | Entrada | `0.0.0.0/0` | `rc-web` (la VM) | TCP 80, TCP 443, UDP 443 | HTTP (redirige a HTTPS), HTTPS y HTTP/3 de Caddy |
| `rc-permitir-ssh-iap` | Entrada | `35.235.240.0/20` (IAP de Google) | `rc-ssh` (la VM) | TCP 22 | Administración por túnel IAP |
| `rc-permitir-run-a-datos` | Entrada | `10.10.1.0/26` (`rc-subred-run`) | `rc-datos` (la VM) | TCP 5434 y TCP 8001 | Cloud Run hacia `db-pronostico` y ms-analítica |

- **SSH solo por IAP:**
  - el puerto 22 no está abierto a internet;
  - el acceso se controla con IAM (rol `iap.tunnelResourceAccessor`) y queda registrado;
  - se entra con `gcloud compute ssh rc-vm-prod --tunnel-through-iap`, sin llaves que repartir.
- **Puertos 5434 y 8001:** en la VM, Docker solo los publica en la IP **interna** (`10.10.0.x`), nunca en la pública (cambio de código de la etapa 3). La regla de firewall es una segunda barrera.
- **Registro de reglas:** se activa el registro en `rc-permitir-run-a-datos` y `rc-permitir-ssh-iap`. Sirve de evidencia para seguridad y observabilidad, y no afecta las reglas web, que generarían mucho volumen.

#### Cloud Run en la red

- **Direct VPC egress** sobre `rc-subred-run`, con `--vpc-egress=private-ranges-only`:
  - solo el tráfico hacia direcciones privadas (la VM) pasa por la VPC;
  - el resto (el bucket del modelo, otras APIs de Google) sale por el camino normal de Cloud Run.
- **Arranque:** Google advierte que la conexión a la VPC puede demorar el arranque de una instancia nueva y recomienda una **sonda de arranque HTTP**. Se configura sobre `/health` de ms-pronóstico. El efecto en el arranque en frío se mide en la etapa 6.
- **Cambiar la subred** de Cloud Run exige un despliegue nuevo, pero no recrear el servicio.
- **Quién puede llamar a Cloud Run** (entrada abierta protegida por el secreto HMAC que ya usa el servicio, o entrada solo interna) no depende del plan de direcciones. Se decide y se prueba en P3.

#### AWS

S3 y CloudFront son servicios sin VPC, así que en AWS no hay red que diseñar. La seguridad se hace con políticas:
- el bucket de archivos bloquea el acceso público;
- el bucket de la SPA solo acepta lecturas de CloudFront (Origin Access Control).

#### DNS

Se usa el DNS del registrador donde se compre el dominio. Basta con:
- un registro `A` de `api.` hacia la IP estática;
- un registro `A` de `app.` en la etapa 3, que en la etapa 4 pasa a ser un `CNAME` hacia CloudFront;
- los `CNAME` de validación del certificado de AWS.

No se agrega Cloud DNS ni Route 53: serían una pieza más sin beneficio para este alcance. Si el registrador no permite registros `CNAME` en subdominios, se revisa al comprar.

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

- **Prefijo de recursos:** `rc-`. Por ejemplo `rc-vm-prod`, `rc-vpc`, `rc-subred-vm`, `rc-subred-run`, `rc-ip-api` y `rc-registro` (repositorio de Artifact Registry).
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

- **Presupuesto en GCP (creado el 20/12/2026):** `rc-presupuesto-mensual`, **S/ 220 al mes** (≈ US$60, porque la cuenta factura en soles; USD no fue aceptado), alcance solo el proyecto, alertas al 50, 80 y 100 %. Solo avisa: no limita el gasto. El presupuesto anterior `Presupuesto-UNS-GB` (S/ 40) se eliminó.
- **Tiempo, no dinero, es el límite real:** la prueba termina el 29/12/2026 (A-06). Los US$200 alcanzan para lo planeado.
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

1. [x] Medir latencias desde Perú hacia GCP y AWS (20/12/2026, [evidencia](evidencias/latencia-regiones-2026-12-20.md)) → regiones propuestas en D3, pendientes de aprobación.
2. [x] Instalar `gcloud`, `gke-gcloud-auth-plugin` y AWS CLI (D14). **`gcloud` 596.0.1 instalado y con sesión iniciada (20/12/2026).** El complemento de GKE se instaló en la etapa 2. **AWS CLI v2 2.44.5 instalada el 21/12/2026** con `winget` (en `%LOCALAPPDATA%\Programs\Amazon\AWSCLIV2`), configurada con el usuario `rc-admin` y la región `us-east-1`.
3. [x] Proyecto y facturación: se reutiliza `eloquent-optics-510915-b3` (D2, A-06). Presupuesto `rc-presupuesto-mensual` de S/ 220 creado (D13).
4. [x] APIs habilitadas el 20/12/2026: Budget, Cloud Run, Kubernetes Engine, Secret Manager y Resource Manager, además de las que ya estaban (Compute, Artifact Registry, IAM, Logging, Monitoring, IAP). `evidencias/verificar-region.sh` ejecutado, con la salida en [verificar-region-2026-12-20.txt](evidencias/verificar-region-2026-12-20.txt) (D3, A-04). Valores por defecto de `gcloud`: región, zona, `artifacts/location` y `run/region` en Santiago.
5. [~] **Red creada el 20/12/2026** (`rc-vpc`, `rc-subred-vm`, `rc-subred-run`, IP `rc-ip-api` = 34.176.79.211 y las tres reglas, con registro en SSH y datos). **Prueba de Direct VPC egress superada y servicio borrado ([evidencia](evidencias/prueba-direct-vpc-egress-2026-12-20.txt)).** Texto original: crear la red `rc-vpc`, las subredes `rc-subred-vm` y `rc-subred-run`, la IP estática `rc-ip-api` y las tres reglas de firewall (D4). `rc-subred-gke` queda reservada para la etapa 2. **Prueba de Direct VPC egress:** desplegar en Cloud Run la imagen de ejemplo `us-docker.pkg.dev/cloudrun/container/hello` con `--network=rc-vpc --subnet=rc-subred-run --vpc-egress=private-ranges-only`, comprobar que arranca y borrarla. No cuesta (escala a cero) y confirma el requisito antes de depender de él.
6. [~] Cuenta `rc-vm-prod` creada el 20/12/2026 con tres roles mínimos ([evidencia](evidencias/cuenta-servicio-rc-vm-prod-2026-12-20.txt)). Faltan la cuenta de Cloud Run (se crea en la etapa 3, con lectura del bucket del modelo), la del bucket de respaldos y agregar a los integrantes (D11).
7. [x] Buckets de modelos (con el modelo vigente subido) y de respaldos creados el 20/12/2026 (D7). Detalle en `etapa-3-vm-cloudrun/plan.md`.
8. [~] Crear o confirmar la cuenta de AWS, la alerta de presupuesto, el bucket de archivos con acceso público bloqueado y el usuario `rc-app-s3` (D7, D11). **Avance del 21/12/2026** (hecho sin plan de la etapa 4 aprobado; se registra en [P4](../etapa-4-segunda-plataforma/plan.md), sección 1):
   - **Cuenta:** `353728888838`, plan gratuito con US$120 de crédito. Está dentro de una organización de AWS ajena al grupo, con una política que **limita las regiones**: S3 permite `us-east-2` y rechaza `us-east-1` y `sa-east-1` (P4, hallazgo 1).
   - **Usuario `rc-admin`** con `AdministratorAccess` para la CLI, creado por el grupo. La MFA del usuario raíz queda pendiente.
   - **Presupuesto `aurea-presupuesto-mensual`:** US$5 al mes, alertas al 80 % (real) y 100 % (previsto) al correo del propietario.
   - **Bucket de archivos y `rc-app-s3`:** no se crean. Dependen de la decisión D-4.1 de P4.
9. [~] Dominio comprado: **`aurea.it.com`** (A-02). Falta confirmar que el DNS público lo refleje y qué registros permite el registrador.
10. [ ] Escribir `cierre.md` con lo hecho, las capturas y el costo inicial.

Los recursos que cobran por existir (la VM y el clúster GKE) **no** se crean en esta etapa.

## 7. Evidencias para el informe

- Capturas de la medición de latencia por región → justificación de la región (7.5).
- Proyecto, presupuesto y alertas → 11.1 y 11.2.
- Red, firewall y cuentas de servicio con sus roles → 9.4 y 9.5.
- Esta tabla de decisiones → 7.5 (estrategia), 11.2 (decisiones de costo) y 2.2.9 (tipo de despliegue en dos plataformas).

## 8. Preguntas para el grupo

1. **Facturación:** GCP está respondido (prueba gratuita, US$200, hasta el 29/12). Falta: ¿hay cuenta de AWS o se crea una? ¿El grupo pasará a cuenta de pago después del 29/12 o se graba la evidencia y se deja caducar?
2. **Dominio:** ¿se compra uno, o se usa la alternativa sin dominio?
3. **AWS:** ¿están de acuerdo con la opción 2 de D8 (archivos y frontend en AWS)?
4. **Disponibilidad:** ¿la aplicación debe estar encendida todo el tiempo hasta la sustentación, o se puede apagar la VM fuera de las pruebas?
5. **Integrantes:** ¿cuántos necesitan acceso, y quién despliega?
