# Código fuente y despliegue en dos plataformas

RestaurantCloud AI (Aurea). Curso Aplicaciones en la Nube, Unidad III.

## 1. Código fuente

- Repositorio: https://github.com/JCHUIZ10/RestaurantCloud_AI_backend (rama `hosting`).
- Copia incluida: [codigo/restaurantcloud-0381d0b.zip](codigo/restaurantcloud-0381d0b.zip), commit `0381d0b`. Corresponde a la versión de AWS y GCP.
- Adaptación al hosting (MySQL/MariaDB, sin Redis): rama `hosting`. No está en la copia comprimida.
- Aplicación: núcleo Laravel en `apps/api`, interfaz React en `apps/web` y microservicios en `services/`.
- Instalación y ejecución: `restaurantcloud/README.md` dentro del zip.

## 2. Accesos

| Dirección | Qué es |
|---|---|
| https://aplicacionesenlanube.solucionesinformaticas.pe/nube/grupo04/ | Aplicación en el hosting asignado al grupo |
| https://web.aurea.it.com | Dirección corta que redirige al hosting; también atiende avisos y archivos |
| https://app.aurea.it.com | Aplicación web, versión en AWS y GCP |
| https://api.aurea.it.com | API de la versión en AWS y GCP |

Las credenciales no se incluyen en esta entrega. La versión en AWS y GCP se detiene el 29/12/2026. La VM `rc-vm-web` y el servicio `rc-pronostico-hosting` deben seguir encendidos mientras se use el hosting.

## 3. Despliegues

### 3.1. Hosting con servicios de apoyo en GCP

| Lugar | Qué ejecuta |
|---|---|
| Hosting compartido (`grupo04`) | Interfaz web, API Laravel, analítica y las tres bases MariaDB |
| GCP, VM `rc-vm-web` | Caddy, Kong (gateway de avisos), notificaciones, MongoDB y MinIO (boletas y fotos) |
| GCP, Cloud Run `rc-pronostico-hosting` | Pronóstico (IA) |

- La base del hosting solo acepta conexiones locales. El pronóstico guarda sus resultados mediante una API privada de Laravel, firmada con HMAC y limitada a seis operaciones.
- Kong atiende solo los avisos. El navegador llama directamente a Laravel y a analítica en el hosting.
- El hosting no tiene cron: la VM llama cada minuto a una ruta protegida que reintenta los envíos pendientes.
- Hasta el 27/12/2026, `web.aurea.it.com` fue una réplica de demostración de la versión en AWS y GCP. Se retiró para alojar estos servicios.

### 3.2. AWS y GCP

| Plataforma | Qué ejecuta | Servicios |
|---|---|---|
| AWS | Interfaz web | S3 privado, CloudFront y ACM |
| GCP | API, microservicios, bases de datos y archivos | Compute Engine con Docker Compose, Artifact Registry, Secret Manager |
| GCP | Servicio de pronóstico (IA) | Cloud Run |

El navegador descarga la interfaz desde CloudFront y esta llama a la API en GCP por HTTPS, con JWT y CORS. Es un despliegue en dos plataformas con componentes comunicados, no una solución multicloud activo-activo.

La práctica con GKE Autopilot fue un laboratorio: el clúster se eliminó el mismo día.

## 4. Imágenes de contenedor de la versión en AWS y GCP

Repositorio privado `rc-registro` en Artifact Registry (`southamerica-west1`).

| Imagen | Etiqueta en producción al 22/12/2026 |
|---|---|
| `api` | `v3.0.4-1ee08f4` |
| `web` | `v3.0.2-1c3d2ba` |
| `analitica`, `pronostico`, `notificaciones` | `v3.0.0-ed8ff77` |

Para el hosting se usan `pronostico:hosting-20261227` en Cloud Run y `notificaciones:v3.0.0-ed8ff77` en la VM.

## 5. Contenido de esta carpeta

| Carpeta | Contenido |
|---|---|
| [codigo](codigo/) | Código fuente comprimido |
| [despliegue](despliegue/) | Dockerfiles, Compose, ejemplos de variables, Kubernetes, gateway, monitoreo y scripts |
| [base-de-datos](base-de-datos/) | Scripts SQL de las bases: MySQL y PostgreSQL |
| [registro-despliegue](registro-despliegue/README.md) | Cierre y evidencias de cada etapa (0 a 7) |

Las carpetas `despliegue` y `codigo` son de consulta. Para ejecutar el sistema se usa el contenido del zip.

## 6. Limitaciones conocidas

- El modelo de pronóstico (unos 32 MB) no está en el repositorio. En una copia limpia, el pronóstico usa el método de respaldo.
- En el hosting, el historial del 27/08/2026 al 26/12/2026 es simulado: alimenta los reportes y el pronóstico, pero no tiene comprobantes en el sistema.
- El primer pronóstico tras un periodo sin uso puede tardar unos 30 segundos, porque Cloud Run arranca bajo demanda.
- En el hosting, Stripe funciona en modo de prueba (sin cobros reales) y la consulta de DNI y RUC es simulada.
- Para desplegar se necesitan cuentas propias de GCP, AWS y Stripe de prueba, y generar las variables con `generar-env`.
