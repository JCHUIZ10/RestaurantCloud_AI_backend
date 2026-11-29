# Plan de Migración a la Nube — RestaurantCloud AI (Áurea)

Cubre los **9 elementos obligatorios** del Anexo de [../../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf](../../producto-documento/Trabajo_Producto_Aplicaciones_Nube.pdf) para la **Sección 7.5** (o Anexo) del informe de Unidad II.

---

## 1. Inventario

| Componente | Tecnología / Versión | Datos / Almacenamiento | Variables / Configuración clave |
|---|---|---|---|
| **Núcleo API** | PHP `8.3` · Laravel `13.17` · Octane `2.21` (FrankenPHP `v1.13.5`) + Queue + Scheduler | PostgreSQL 16 (48 tablas), Redis 7 (sesiones/colas), MinIO (archivos/PDFs) | `APP_KEY`, `DB_*`, `REDIS_*`, `MINIO_*`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `ANALITICA_SECRETO`, `PRONOSTICO_SECRETO`, `NOTIFICACIONES_SECRETO`, `STRIPE_*` |
| **Frontend Web + Proxy** | React 18 + TypeScript + Vite (`apps/web`) servido por Caddy `2.8.4-alpine` | Estáticos compilados + caché TLS Caddy | `SITIO`, `FILES_DOMAIN`, `MINIO_DEFAULT_BUCKET` |
| **API Gateway** | Kong `3.9.1` (modo DB-less) | Sin base de datos (`kong.yml.plantilla`) | `JWT_PUBLIC_KEY`, `KONG_CORS_ORIGENES` |
| **`ms-analitica`** | Python `3.12` · FastAPI · SQLAlchemy Core · Alembic | PostgreSQL 16 (`db-analitica`, usuario `analitica_app`) | `ANALITICA_SECRETO`, `JWT_PUBLIC_KEY`, `DATABASE_URL` |
| **`ms-pronostico` (IA)** | Python `3.12` · FastAPI · `scikit-learn 1.7.2` · `skops 0.13.0` · `rc_pronostico` | PostgreSQL 16 (`db-pronostico`, usuario `pronostico_app`) + Bucket GCS (`gs://rc-modelos-demo-aurea`) | `PRONOSTICO_SECRETO`, `ANALITICA_URL`, `ANALITICA_SECRETO`, `MODELOS_REPOSITORIO`, `MODELOS_GCS_ANONIMO` |
| **`ms-notificaciones`** | Node `22.23.3-alpine` · TypeScript `5.9.3` · Fastify `5.12.8` · `jose` | MongoDB (colección `notificaciones`, TTL 30 días, usuario `notificaciones_app`) | `NOTIFICACIONES_SECRETO`, `JWT_PUBLIC_KEY`, `MONGO_URI` |

---

## 2. Evaluación de compatibilidad

- **Sistema operativo y contenedores:** Todos los servicios corren sobre contenedores Linux (`linux/amd64`) definidos en `restaurantcloud/docker-compose.prod.yml`, eliminando dependencias de host Windows/macOS.
- **Extensiones PHP y dependencias:** Empaquetadas dentro de `api.Dockerfile` (`target: prod`): `pdo_pgsql`, `redis`, `gd`, `zip`, `intl`, `pcntl`, `openssl` y FrankenPHP.
- **Dependencias ML:** `ms-pronostico` fija exactamente las versiones de `model-ia/uv.lock` (`scikit-learn==1.7.2`, `skops==0.13.0`, `numpy==2.5.5`, `pandas==3.1.1`, `holidays==0.109`) para garantizar predicciones idénticas al entrenamiento.
- **Persistencia:** PostgreSQL (3 instancias aisladas), Redis, MinIO y MongoDB utilizan volúmenes nombrados de Docker (`restaurantcloud_*`) y finales de línea LF fijados en `.gitattributes`.
- **Consumo medido:** En QA local con los 15 contenedores activos, el consumo total en reposo medido con `docker stats` es de **~1,01 GiB RAM**, compatible con una VM estándar (`e2-medium` de 4 GiB).

---

## 3. Estrategia

- **Estrategia principal:** **Rehost (Lift & Shift en contenedores)** hacia **Google Compute Engine (VM Linux)** ejecutando `docker-compose.prod.yml` con imágenes publicadas en **Artifact Registry** (`docker-compose.registro.yml`), combinado con **despliegue Serverless en Cloud Run** para `ms-pronostico` (servicio *stateless* respecto al modelo, que lee `.skops` desde Cloud Storage vía IAM) y **práctica en GKE** para demostrar orquestación Kubernetes.
- **Justificación:** Preserva intacta la topología verificada en QA sin reescribir infraestructura, mantiene el consumo bajo 2 GiB y permite aislar el componente de IA en Cloud Run (escala a cero cuando no hay solicitudes de pronóstico).

---

## 4. Arquitectura objetivo

Ver diagrama versionado y exportado en [`../03-diagramas/fuentes/06-arquitectura-objetivo-nube.mmd`](../03-diagramas/fuentes/06-arquitectura-objetivo-nube.mmd).

- **En la nube (GCP):** VM Compute Engine (`Caddy` + `Kong` + `Núcleo Laravel` + `ms-analitica` + `ms-notificaciones` + bases de datos), Artifact Registry (imágenes), Cloud Storage (modelos `.skops` en bucket privado), Cloud Run (`ms-pronostico`) y laboratorio GKE (`infra/k8s/`).
- **Local:** Solo el repositorio Git, herramientas CLI (`gcloud`, `kubectl`, `docker`) para construir/etiquetar imágenes y scripts de prueba.

---

## 5. Secuencia de migración

1. **Preparar proyecto GCP:** Habilitar APIs (`artifactregistry.googleapis.com`, `run.googleapis.com`, `compute.googleapis.com`, `container.googleapis.com`) y crear repositorio en Artifact Registry (`manual-artifact-registry.md`).
2. **Construir y publicar imágenes:** Construir las 5 imágenes con etiquetas `vX.Y.Z-<commit>` y subirlas a Artifact Registry (`docker push`).
3. **Aprovisionar VM en Compute Engine:** Crear instancia Ubuntu/Debian (`e2-medium`, disco ≥ 30 GB), instalar Docker Engine y Compose v2.
4. **Configurar red y firewall:** Abrir únicamente `80/tcp`, `443/tcp` (y `443/udp` para HTTP/3); mantener bloqueados puertos internos (`5432`, `6379`, `8000`–`8003`, `9000`, `27017`).
5. **Configurar variables y secretos:** Generar `.env` desde `.env.production.example` (usando `generar-env.sh produccion`), configurar `SITIO=https://<dominio>` y credenciales reales (`STRIPE_*`, `APIDEV_TOKEN`).
6. **Desplegar y migrar datos:** Levantar `docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml up -d`; los contenedores efímeros ejecutan migraciones (`migrate --force`, Alembic y `esquema.js`) automáticamente.
7. **Desplegar `ms-pronostico` en Cloud Run** con cuenta de servicio IAM de solo lectura sobre el bucket privado de modelos y actualizar `PRONOSTICO_URL` en la VM.
8. **Ejecutar pruebas de aceptación** y habilitar tráfico productivo.

---

## 6. Seguridad

- **Superficie expuesta mínima:** Solo Caddy publica `80`/`443`; los 11 puertos internos de bases, Redis, Kong y microservicios permanecen inaccesibles desde Internet.
- **HTTPS y cabeceras:** Caddy gestiona certificados TLS automáticos (Let's Encrypt) y sobrescribe `X-Forwarded-For {remote_host}` para impedir el falseo de IP.
- **Autenticación entre servicios:** JWT RS256 (máx. 15 min) validado doblemente por Kong y microservicios; endpoints `/interno/*` protegidos por HMAC-SHA256 con ventana de 5 minutos y ocultos en Kong (`404`).
- **Secretos y acceso:** Acceso a VM por SSH con llave pública (sin contraseña), `.env` fuera de Git (permisos `600`) y cuenta de servicio IAM mínima en Cloud Run hacia Cloud Storage. *(Nota: el rol `rc_app` sin `BYPASSRLS` en PostgreSQL del núcleo queda planificado para Etapa 9 / Semana 16).*

---

## 7. Pruebas de aceptación post-migración

1. **Verificación automatizada:** Ejecutar `scripts/verificar-despliegue.sh` (comprueba aislamiento de puertos, protección `X-Forwarded-For` y los 4 flujos `smoke-*.sh`: analítica, pronóstico, gateway y notificaciones).
2. **Flujo operativo completo:** Login por rol (`propietario`, `admin_local`, `mozo`, `cocina`, `cajero`), toma de pedido en salón, KDS en tiempo real (campana SSE), cobro/emisión de comprobante y consulta pública QR.
3. **Flujo de IA:** Generar pronóstico en `CU-ADMIN-07` (nivel 3, `metodo=modelo`), aceptar/ajustar reposición y verificar creación de ficha de compra.
4. **Persistencia:** Reiniciar contenedores (`docker compose restart`) y confirmar conservación de usuarios, ventas, archivos MinIO y avisos MongoDB.

---

## 8. Riesgos y plan de reversión

| Riesgo | Mitigación preventiva | Procedimiento de reversión |
|---|---|---|
| Fallo de migración o corrupción de datos | Respaldo previo (`pg_dump` de las 3 bases PostgreSQL y `mongodump`) antes de desplegar | Detener servicios (`docker compose down`), restaurar volúmenes/dumps previos y levantar etiqueta anterior de imagen |
| Incompatibilidad o fallo de imagen nueva | Etiquetas inmutables `vX.Y.Z-<commit>` en Artifact Registry | Cambiar `ETIQUETA` en `.env` al commit estable anterior y ejecutar `docker compose up -d` |
| Indisponibilidad temporal de `ms-pronostico` o `ms-analitica` | Patrón *Outbox* con pausa automática (`outbox_entrega`) y respaldo a *baseline* | El POS continúa cobrando sin interrupción; al restaurar el servicio, `outbox:despachar-eventos` entrega los pendientes en orden |

---

## 9. Costos (estimación preliminar y supuestos)

| Recurso GCP | Propósito | Supuesto de dimensionamiento | Generación de costo |
|---|---|---|---|
| **Compute Engine (VM)** | Host principal (`docker-compose.prod.yml`) | 1 × `e2-medium` (2 vCPU, 4 GiB RAM) + disco PD-Standard 30 GB | Tarifa horaria de cómputo + disco persistente + tráfico de salida |
| **Cloud Run** | `ms-pronostico` (IA serverless) | 1 vCPU, 1 GiB RAM, `min-instances=0` (escala a cero) | Por vCPU-segundo, GiB-segundo y número de solicitudes activas |
| **Artifact Registry** | Almacenamiento de 5 imágenes Docker | ~2–3 GiB totales con política de limpieza (conservar últimas 3 etiquetas) | Almacenamiento mensual por GiB + transferencia |
| **Cloud Storage** | Modelos `.skops` y `vigente.json` | < 50 MB (modelo actual ~2,73 MB) | Almacenamiento estándar + operaciones Clase B mínimas |
| **GKE (Laboratorio)** | Práctica académica (`7.4`) | Clúster temporal de 1–2 nodos durante laboratorio | Costo horario mientras esté encendido (se elimina al concluir evidencia) |
