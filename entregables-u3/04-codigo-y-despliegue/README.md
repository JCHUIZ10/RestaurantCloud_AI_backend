# Código fuente y despliegue en dos plataformas

RestaurantCloud AI (Aurea). Curso Aplicaciones en la Nube, Unidad III.

## 1. Código fuente

- Repositorio: https://github.com/JCHUIZ10/RestaurantCloud_AI_backend (rama `betta`).
- Copia incluida: [codigo/restaurantcloud-0381d0b.zip](codigo/restaurantcloud-0381d0b.zip), commit `0381d0b`.
- Aplicación: núcleo Laravel en `apps/api`, interfaz React en `apps/web` y microservicios en `services/`.
- Instalación y ejecución: `restaurantcloud/README.md` dentro del zip.

## 2. Accesos

| Dirección | Qué es |
|---|---|
| https://app.aurea.it.com | Aplicación web |
| https://api.aurea.it.com | API |
| https://web.aurea.it.com | Réplica de demostración, toda en GCP (respaldo) |

Las credenciales no se incluyen en esta entrega. Los recursos de GCP se detienen el 29/12/2026 y la réplica antes, el 27/12/2026.

## 3. Despliegue en dos plataformas

| Plataforma | Qué ejecuta | Servicios |
|---|---|---|
| AWS | Interfaz web | S3 privado, CloudFront y ACM |
| GCP | API, microservicios, bases de datos y archivos | Compute Engine con Docker Compose, Artifact Registry, Secret Manager |
| GCP | Servicio de pronóstico (IA) | Cloud Run |

El navegador descarga la interfaz desde CloudFront y esta llama a la API en GCP por HTTPS, con JWT y CORS. Es un despliegue en dos plataformas con componentes comunicados, no una solución multicloud activo-activo.

La práctica con GKE Autopilot fue un laboratorio: el clúster se eliminó el mismo día.

## 4. Imágenes de contenedor

Repositorio privado `rc-registro` en Artifact Registry (`southamerica-west1`).

| Imagen | Etiqueta en producción al 22/12/2026 |
|---|---|
| `api` | `v3.0.4-1ee08f4` |
| `web` | `v3.0.2-1c3d2ba` |
| `analitica`, `pronostico`, `notificaciones` | `v3.0.0-ed8ff77` |

## 5. Contenido de esta carpeta

| Carpeta | Contenido |
|---|---|
| [codigo](codigo/) | Código fuente comprimido |
| [despliegue](despliegue/) | Dockerfiles, Compose, ejemplos de variables, Kubernetes, gateway, monitoreo y scripts |
| [registro-despliegue](registro-despliegue/README.md) | Cierre y evidencias de cada etapa (0 a 7) |

Las carpetas `despliegue` y `codigo` son de consulta. Para ejecutar el sistema se usa el contenido del zip.

## 6. Limitaciones conocidas

- El modelo de pronóstico (unos 32 MB) no está en el repositorio. En una copia limpia, el pronóstico usa el método de respaldo.
- Para desplegar se necesitan cuentas propias de GCP, AWS y Stripe de prueba, y generar las variables con `generar-env`.
