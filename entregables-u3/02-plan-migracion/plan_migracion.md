# Plan de migración a la nube: RestaurantCloud AI (Aurea)

**Curso:** Aplicaciones en la Nube · **Unidad III, semana 16** · **Actualizado:** 23/12/2026

Este plan cubre los nueve elementos que pide el anexo de la guía. Parte del plan de la Unidad II y agrega lo que ocurrió al ejecutarlo, entre el 20 y el 22 de diciembre de 2026.

**Resultado:** la API, los microservicios, la IA y los datos funcionan en Google Cloud (Santiago) y la aplicación web se sirve desde AWS. No se aplicó una sola estrategia: cada componente siguió la que le convenía (sección 3).

| Acceso | Dirección | Plataforma |
|---|---|---|
| Aplicación web | https://app.aurea.it.com | AWS |
| API | https://api.aurea.it.com | Google Cloud |

> Las direcciones funcionan hasta el 29/12/2026. Ese día termina la prueba gratuita de Google Cloud y el proyecto se detiene.

---

## 1. Inventario

### 1.1 Aplicación y datos

| Componente | Tecnología | Datos que usa |
|---|---|---|
| Núcleo (API, cola y planificador) | PHP 8.5.12 en la API (incluido en FrankenPHP) y 8.3.38 en la cola, el planificador y las migraciones; Laravel 13.17, Octane 2.21 con FrankenPHP 1.13.5 | PostgreSQL 16 (48 tablas), Redis 7, MinIO |
| Aplicación web | React 18, TypeScript y Vite | Archivos estáticos |
| Proxy y HTTPS | Caddy 2.8.4 | Certificados TLS |
| API Gateway | Kong 3.9.1, sin base de datos | Configuración declarativa |
| ms-analitica | Python 3.12, FastAPI | PostgreSQL 16 propio |
| ms-pronostico (IA) | Python 3.12, FastAPI, scikit-learn 1.7.2 | PostgreSQL 16 propio y archivos del modelo |
| ms-notificaciones | Node 22, TypeScript, Fastify 5.12 | MongoDB 7 |

En total: tres bases PostgreSQL, una MongoDB, un Redis y un almacén de archivos MinIO.

### 1.2 Variables de configuración

Viven en un archivo `.env` fuera del repositorio. La plantilla es `restaurantcloud/.env.production.example`.

| Grupo | Variables principales |
|---|---|
| Dominio y aplicación | `SITIO`, `SITIO_API`, `APP_URL`, `APP_KEY`, `KONG_CORS_ORIGENES` |
| Bases de datos | `POSTGRES_*`, `ANALITICA_DB_*`, `PRONOSTICO_DB_*`, `NOTIFICACIONES_MONGO_*`, `REDIS_PASSWORD` |
| Archivos y modelo | `MINIO_*`, `AWS_URL`, `MODELOS_REPOSITORIO` |
| Autenticación entre servicios | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `ANALITICA_SECRETO`, `PRONOSTICO_SECRETO`, `NOTIFICACIONES_SECRETO` |
| Servicios externos | `STRIPE_*`, `APIDEV_*`, `MAIL_*` |
| Despliegue | `REGISTRO`, `ETIQUETA`, `ETIQUETA_API`, `ETIQUETA_WEB`, `PRONOSTICO_URL` |

---

## 2. Evaluación de compatibilidad

| Aspecto | Evaluación | Resultado |
|---|---|---|
| Sistema operativo | Todo corre en contenedores Linux; la VM solo necesita Docker y Compose | Compatible. Se usó Debian 12 |
| Extensiones de PHP | `pdo_pgsql`, `pgsql`, `intl`, `zip`, `bcmath`, `opcache`, `pcntl`, `redis`, `gd` y `exif`, instaladas en la imagen | No se instala nada en la VM |
| Versión de PHP | La imagen publicada `api:v3.0.4-1ee08f4` contiene dos: el binario de FrankenPHP 1.13.5 incluye PHP 8.5.12, que atiende la API, y la imagen base trae PHP 8.3.38, que ejecuta la cola, el planificador y las migraciones. Comprobado con `php -v` y `frankenphp version` el 23/12/2026 | Funciona (el proyecto exige 8.3 o superior). Conviene unificar las versiones |
| Bibliotecas de IA | Versiones fijadas iguales a las del entrenamiento | Compatible |
| Acceso a bases de datos | Por la red interna de Docker. Cloud Run llega por la red privada de Google Cloud | Compatible, tras publicar dos puertos solo en la IP interna |
| Archivos persistentes | Volúmenes de Docker sobre el disco de la VM | Compatible |
| Memoria | 1,01 GiB en reposo en QA; cerca de 1,8 GB en la VM recién levantada | Cabe en una e2-medium (4 GB) |

**Restricción que definió el diseño:** el aislamiento entre empresas usa `FORCE ROW LEVEL SECURITY`, y las migraciones necesitan un superusuario de PostgreSQL. Cloud SQL y Amazon RDS no entregan ese rol, por lo que las bases se mantuvieron en contenedores.

---

## 3. Estrategia

### 3.1 Qué estrategia siguió cada componente

La migración combinó tres estrategias. Entre paréntesis figura el término del marco teórico del informe (2.2.4.2).

| Estrategia | Componentes | Qué se hizo |
|---|---|---|
| **Rehost** (realojamiento) | Núcleo Laravel, Kong, Caddy, ms-analitica, ms-notificaciones, las bases y los archivos (MinIO) | Los mismos contenedores probados en QA pasaron a una VM de Compute Engine |
| **Replatform** (cambio de plataforma) | Aplicación web | Pasó de Caddy en la VM a Amazon S3 con CloudFront. Solo cambió la dirección de la API al compilar |
| **Replatform** (cambio de plataforma) | ms-pronostico | Pasó de contenedor en Compose a Cloud Run, con la misma imagen. El modelo se lee de Cloud Storage y los secretos, de Secret Manager |
| **Refactor / re-architect** (rediseño de arquitectura) | Analítica, pronóstico y notificaciones | Se construyeron como microservicios con base propia, eventos Outbox y Kong al frente |

El laboratorio de GKE no es una estrategia de migración: fue una práctica temporal y producción nunca dependió de él.

### 3.2 Por qué se combinaron

1. **El rediseño ocurrió antes de ir a la nube.** Los microservicios se construyeron en la Unidad II (noviembre de 2026) y se probaron en local. Así no se cambiaron el código y la infraestructura a la vez.
2. **El núcleo no se dividió.** Pedidos, caja e inventario comparten transacciones: un cobro emite el comprobante, descuenta stock y actualiza la caja. Separarlos exigiría transacciones distribuidas en la parte más delicada del producto (ADR-001).
3. **Las bases se realojaron sin cambiar de motor ni de configuración.** Lo que cambió en la Unidad II fue el diseño: una base por servicio, y MongoDB para los avisos.
4. **Cloud Run conviene al pronóstico** porque se usa pocas veces al día y no cuesta cuando está inactivo.
5. **Los archivos siguen en MinIO** por el plazo y para mantenerlos en Sudamérica. La cuenta de AWS solo permitió crear buckets en Ohio.

### 3.3 Cómo se cambió la aplicación web sin retirarla

La web se migró con **ejecución en paralelo y cambio por DNS**. Esta es la técnica de paso; la estrategia es el replatform.

1. La web ya funcionaba en la VM.
2. Se publicó una segunda copia en S3 y CloudFront, y se probó con su dirección temporal.
3. Se cambió el registro DNS de `app.aurea.it.com` hacia CloudFront.
4. Durante la propagación, unos usuarios recibían la copia de la VM y otros la de CloudFront. Ambas funcionaban.
5. La copia de la VM se conserva como respaldo: para volver atrás basta con cambiar el DNS.

El cambio de DNS no exigió apagar la web. No fue una migración sin ninguna interrupción: Kong se recreó dos veces para ajustar CORS, unos 14 segundos cada una, y no se midió la disponibilidad durante el cambio.

### 3.4 Qué se migró primero

| Orden | Qué | Por qué en ese orden |
|---|---|---|
| 1 | Imágenes en Artifact Registry | Las necesita todo lo demás |
| 2 | Bases, núcleo, Kong y microservicios en la VM | Son la base del sistema |
| 3 | ms-pronostico en Cloud Run | Depende de su base y de ms-analitica, que están en la VM |
| 4 | Aplicación web en AWS | Necesita la API publicada |

---

## 4. Arquitectura objetivo

### 4.1 Prevista

![Arquitectura objetivo en Google Cloud](../01-informe/diagramas/arquitectura-objetivo-gcp.png)

### 4.2 Desplegada

![Arquitectura desplegada en Google Cloud y AWS](../01-informe/diagramas/arquitectura-desplegada.png)

La diferencia principal es la aplicación web, que pasó a AWS para cumplir con el despliegue en dos plataformas.

### 4.3 Qué queda local y qué pasa a la nube

| Local | Google Cloud | AWS |
|---|---|---|
| Código y herramientas de desarrollo | VM `rc-vm-prod` (e2-medium): Caddy, Kong, núcleo, dos microservicios y bases | S3 privado con la aplicación web |
| Entorno de QA | Cloud Run: ms-pronostico | CloudFront: distribución y HTTPS |
| Construcción de imágenes | Artifact Registry, Cloud Storage y Secret Manager | Certificate Manager: certificado |
| Entrenamiento del modelo | Cloud Logging y Cloud Monitoring | |

**Región:** Santiago (`southamerica-west1`), elegida por medición: unos 70 ms desde Perú, frente a más de 100 ms de São Paulo y unos 160 ms de Iowa.

---

## 5. Secuencia de migración

| N.º | Paso | Fecha | Resultado |
|---|---|---|---|
| 1 | Preparar proyecto, presupuesto, red, IP fija y dominio | 20/12 | Red propia con tres reglas de firewall |
| 2 | Publicar las cinco imágenes con versión y commit | 20/12 | Etiqueta `v3.0.0-ed8ff77` |
| 3 | Crear la VM e instalar Docker y Compose | 20/12 | Debian 12, disco de 30 GB |
| 4 | Generar el `.env` de producción en la propia VM | 20/12 | Los secretos no pasaron por el repositorio |
| 5 | Levantar los servicios y crear las bases | 20/12 | Migraciones automáticas sin errores; 11 servicios con chequeo de salud, sanos |
| 6 | Cargar los datos | 20/12 | Empresa de demostración y 730 días de ventas sintéticas |
| 7 | Desplegar ms-pronostico en Cloud Run y conectarlo al núcleo | 20/12 | Pronóstico completo desde el sitio público |
| 8 | Practicar en GKE y borrar el clúster | 20/12 | Encendido unos 29 minutos |
| 9 | Configurar seguridad, registros, panel y alertas | 20/12 | Una alerta disparada de verdad |
| 10 | Crear el DNS y habilitar HTTPS | 20 y 21/12 | Certificado válido |
| 11 | Pasar la aplicación web a S3 y CloudFront | 21/12 | Cambio por DNS (sección 3.3) |
| 12 | Medir, probar la recuperación y registrar costos | 21 y 22/12 | Secciones 7, 8 y 9 |

**Sobre los datos:** no había una base con clientes reales que trasladar. Las bases se crearon vacías con los scripts del repositorio y se cargaron datos de demostración.

---

## 6. Seguridad

| Aspecto | Cómo se resolvió |
|---|---|
| SSH | Sin puerto abierto a Internet: solo por el túnel IAP de Google, con OS Login |
| Firewall | Solo 80 y 443 son públicos. Los puertos 5434 y 8001 aceptan únicamente la subred de Cloud Run |
| HTTPS | Let's Encrypt para la API y Certificate Manager para la web. HTTP redirige a HTTPS |
| Permisos | Una cuenta de servicio por función, sin llaves descargables. Se quitó el rol Editor a dos cuentas predeterminadas |
| Secretos | Cloud Run usa Secret Manager. La VM usa un `.env` con permisos 600 |
| Comunicación interna | JWT RS256 para usuarios y firma HMAC-SHA256 entre servicios. Una petición sin firma recibe 401 |
| Datos por empresa | Row-Level Security en PostgreSQL, con un rol de aplicación que no puede saltarse las políticas |
| Aplicación web | Bucket privado, legible solo desde CloudFront |

**Riesgos aceptados o pendientes:**

- Las cuentas de demostración, incluida la del administrador SaaS, conservan claves conocidas.
- Falta confirmar la verificación en dos pasos del propietario de Google Cloud y del usuario raíz de AWS.

---

## 7. Pruebas de aceptación

| Verificación | Resultado | Dónde |
|---|---|---|
| Inicio de sesión | Correcto con las 5 cuentas de demostración y el administrador SaaS | Producción |
| Conectividad | Web, API y Cloud Run responden; el núcleo llega al pronóstico y este a su base | Producción |
| Pronóstico de demanda | 20 platos y 140 filas, todas generadas por el modelo | Producción |
| Registro de empresa con pago | Correo recibido, cobro en modo de prueba de Stripe y empresa activa | Producción |
| Recuperación de contraseña | Completa, con un correo real | Producción |
| Puertos expuestos | Solo responden 80 y 443 | Producción |
| Carga con 40 usuarios | p95 de 141 a 147 ms, sin errores 5xx | Producción |
| Disponibilidad en 41 horas | API 99,96 %; web 100 % | Producción |
| Persistencia | Bases comprobadas tras recuperar la VM desde un snapshot | Copia de la VM |
| Script `verificar-despliegue.sh` | 443 de 445 comprobaciones. Las 2 fallas eran de la prueba de pronóstico, que tras corregirla pasó 108 de 108 | QA local |
| Pruebas automatizadas | 1 872 sin fallos | Equipo local |

El script de verificación no se ejecutó en producción porque crea datos y detiene servicios.

---

## 8. Riesgos y reversión

### 8.1 Riesgos

Nivel = probabilidad (1 a 3) por impacto (1 a 3). Hasta 2 es bajo, 3 o 4 es medio y desde 6 es alto. Es una estimación del grupo que considera las medidas ya aplicadas.

| Código | Riesgo | Probabilidad | Impacto | Nivel | Motivo |
|---|---|---|---|---|---|
| R1 | Interrupción al publicar una versión | Media (2) | Medio (2) | Medio (4) | Ocurrió el 22/12 durante unos 75 segundos |
| R2 | Pérdida de datos | Baja (1) | Alto (3) | Medio (3) | Existen respaldos, aunque solo una vez al día |
| R3 | Caída del servidor | Media (2) | Alto (3) | **Alto (6)** | Casi todo el sistema depende de un solo servidor |
| R4 | Falla de un servicio secundario | Media (2) | Bajo (1) | Bajo (2) | La caja puede seguir atendiendo |
| R5 | Falla de la web en AWS | Baja (1) | Medio (2) | Bajo (2) | No falló durante la medición y tiene una copia |
| R6 | Fin del periodo gratuito | Alta (3) | Alto (3) | **Alto (9)** | Ocurrirá el 29/12 y detendrá el sistema |
| R7 | Uso indebido de las cuentas de demostración | Media (2) | Medio (2) | Medio (4) | Sus claves son conocidas, pero no hay información real |
| R8 | Acceso ajeno a las cuentas propietarias | Baja (1) | Alto (3) | Medio (3) | Falta confirmar la verificación en dos pasos |

![Matriz de riesgos](figuras/matriz-de-riesgos.png)

| Código | Medida aplicada | Respuesta | Mejora propuesta |
|---|---|---|---|
| R1 | Cada versión se identifica de forma única y existe una guía de publicación | Volver a la última versión segura | Automatizar la publicación y sus comprobaciones |
| R2 | Respaldo diario de las bases de datos y copia diaria del disco | Restaurar la base de datos o el servidor | Guardar respaldos automáticos fuera de Google Cloud y con mayor frecuencia |
| R3 | Supervisión con alertas y copias del disco | Crear otro servidor a partir de una copia | Contar con un servidor de reserva |
| R4 | Los mensajes pendientes quedan guardados | Restablecer el servicio para que se envíen los mensajes | Ensayar estas fallas en una copia del sistema publicado |
| R5 | Se conserva una copia en la máquina virtual | Dirigir nuevamente a los usuarios a esa copia | Ensayar el regreso a la copia de respaldo |
| R6 | Evidencias guardadas y fecha conocida | Descargar un último respaldo y grabar un video del sistema | Contratar el servicio si el sistema continúa en uso |
| R7 | El sitio no contiene información real y avisa ante ingresos fallidos repetidos | Cambiar las claves | Retirar estas cuentas antes de atender a clientes reales |
| R8 | Se retiraron permisos amplios que nadie usaba | Cambiar la clave y revisar los accesos | Confirmar la verificación en dos pasos en ambas plataformas |

### 8.2 Procedimiento para volver atrás

| Qué se revierte | Cómo | Probado |
|---|---|---|
| API | Cambiar `ETIQUETA_API`, recrear los contenedores y ejecutar `kong reload` | Sí, en una copia de la VM: cortes de 3,4 y 4,2 s |
| Bases de datos | Verificar las sumas SHA-256 y restaurar el volcado | Sí, en contenedores aparte: sin diferencias |
| VM completa | Crear disco y VM desde el snapshot | Sí, en una copia: 2 min 25 s de trabajo técnico |
| Aplicación web | Cambiar el DNS de `app` hacia la VM | No, solo documentado |

**Límites:**

- La API no debe volver a `v3.0.0`, que tiene un fallo de seguridad ya corregido. La versión anterior segura es `v3.0.3-68462b4`.
- Se pueden perder hasta 24 horas de datos, porque el respaldo es diario.
- Los 2 min 25 s no incluyen detectar la falla ni mover la IP pública.
- Los respaldos están en el mismo proyecto que la VM. Solo hay una copia externa, hecha a mano.

---

## 9. Costos

### 9.1 Qué recursos generan costo

| Recurso | De qué depende | Registrado al 22/12 | Proyección a 30 días |
|---|---|---|---|
| VM e2-medium, disco, red y snapshots | Horas encendida, no número de usuarios | S/ 8,27 | Unos S/ 138 |
| Cloud Run, Artifact Registry y Monitoring | Uso y almacenamiento | S/ 0,14 | S/ 1 a 2 |
| Laboratorio de GKE y su red | Tiempo encendido | S/ 0,33 | S/ 0 (borrado) |
| **Total de Google Cloud** | | **S/ 8,74** | **Unos S/ 140** |
| **AWS** (S3 y CloudFront) | Almacenamiento y tráfico | **US$ 0,0057** | **Menos de US$ 1** |

Los créditos gratuitos cubrieron todo el gasto. El plan estimaba de US$ 50 a 60 al mes; la proyección con uso real equivale a unos US$ 38.

**Supuestos:** VM encendida todo el día, tráfico similar al de la demostración, sin impuestos ni créditos. La proyección parte de unos dos días de uso y no es un costo mensual medido. El dominio se paga aparte.

### 9.2 Decisiones para reducirlo

- Una sola VM con las bases en contenedores, en lugar de Cloud SQL.
- Cloud Run sin instancias mínimas. A cambio, la primera petición tarda más: mediana de 13 s, frente a 0,69 s con el servicio activo.
- Registro, VM y Cloud Run en la misma región.
- Clúster de GKE borrado el mismo día.
- Presupuestos con alertas en ambas nubes. Avisan, pero no detienen el gasto.

---

## 10. Planificado frente a ejecutado

| Tema | Planificado | Ejecutado | Motivo |
|---|---|---|---|
| Estrategia | Rehost, más Cloud Run | Rehost, replatform y refactor, según el componente | Cada componente tenía necesidades distintas |
| Proyecto de Google Cloud | Uno nuevo | Uno existente | Tenía la prueba gratuita activa |
| Aplicación web | En la VM | S3 y CloudFront | Segunda plataforma |
| Región de Amazon S3 | São Paulo | Ohio | La organización de la cuenta limita las regiones |
| Archivos de usuarios | Amazon S3 | MinIO en la VM | Plazo y permanencia en Sudamérica |
| Secretos | Todos en Secret Manager | Cloud Run en Secret Manager; VM en `.env` | Evitar cambios en el arranque de Compose |
| Ruta al pronóstico | A través de Kong | Llamada directa del núcleo | Kong nunca enrutó ese servicio |
| Script de verificación | En producción | En QA local | Crea datos y detiene servicios |
| Costo mensual | US$ 50 a 60 | Unos S/ 140 (proyección) | Calculado con el uso real |

## 11. Pendientes y trabajo futuro

**Antes del 29/12/2026:**

- Registrar el recorrido completo en el navegador, incluida la carga de archivos.
- Descargar el último respaldo y grabar el video del sistema.

**Después de la entrega:**

- Pasar los archivos de MinIO a Amazon S3 (replatform).
- Evaluar Cloud SQL cuando las migraciones no necesiten un superusuario.
- Guardar respaldos automáticos fuera del proyecto de Google Cloud.

---

## Evidencias

Las rutas parten de `implementacion/doc-despliegue/`.

| Secciones | Documento |
|---|---|
| 2, 3 y 4 | `etapa-0-preparacion/acuerdos.md` (A-01 a A-08) y `doc-informe-u2/02-adrs/` (desde la raíz del repositorio) |
| 5 | `cierre.md` de las etapas 0 a 5 y `etapa-3-vm-cloudrun/plan.md` |
| 3.3 | `etapa-4-segunda-plataforma/plan.md`, bloques D y E |
| 6 | `etapa-5-seguridad-observabilidad/seguridad.md` |
| 7 | `etapa-6-pruebas-tecnicas/resultados.md` y `cierre.md`; `etapa-3-vm-cloudrun/cierre.md` |
| 8 | `etapa-7-operacion-cierre/operacion.md`, `respaldos.md` y `cierre.md` |
| 9 | `etapa-7-operacion-cierre/costos.md` |
