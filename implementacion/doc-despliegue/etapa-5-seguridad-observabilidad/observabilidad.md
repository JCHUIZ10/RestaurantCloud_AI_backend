# Observabilidad de la solución en la nube (guía, sección 10)

**Fecha:** 20/12/2026 (hora de Lima) · **Proyecto GCP:** `eloquent-optics-510915-b3` · Base de la sección 10 del informe y de la demostración 4.5-5.

## 1. Qué se montó

| Pieza | Qué hace | Dónde está definida |
|---|---|---|
| **Ops Agent 2.75.0** en `rc-vm-prod` | Envía a Google Cloud las métricas de la VM (CPU, memoria, disco, red) y los logs del sistema y de los contenedores | [`ops-agent-config.yaml`](../../../restaurantcloud/infra/monitoring/ops-agent-config.yaml) |
| **Logs de Docker en Cloud Logging** | Cada línea de los 16 servicios llega al registro `contenedores_docker` con la etiqueta `servicio` (kong, api, queue, db…) | `docker-compose.prod.yml` (opción `labels` del logging) y el agente |
| **`LOG_CHANNEL=stderr`** | Los errores de Laravel salen por la consola del contenedor y llegan a Cloud Logging, en lugar de un archivo interno | `docker-compose.prod.yml` y `.env` de la VM |
| **Métricas basadas en registros** | Convierten líneas de log en series: `rc_kong_peticiones`, `rc_kong_5xx`, `rc_login_bloqueado_429`, `rc_app_errores` | [`infra/monitoring/metricas/`](../../../restaurantcloud/infra/monitoring/metricas/) |
| **Métrica de la cola outbox** | `custom.googleapis.com/restaurantcloud/outbox_pendientes` y `outbox_fallidas`, cada minuto; solo lee la base con un `SELECT` | [`infra/vm/metrica-outbox.*`](../../../restaurantcloud/infra/vm/) instalado como `rc-metrica-outbox.timer` |
| **Chequeos de disponibilidad** | `Aurea web /up` y `Aurea API /api/v1/health`, HTTPS con validación del certificado, cada 60 s desde 4 regiones | Consola (Monitoring) |
| **Panel «Áurea · Operación»** | Vista única del estado del sistema | [`panel-aurea.json`](../../../restaurantcloud/infra/monitoring/panel-aurea.json) |
| **Alertas A1–A4** | Aviso por correo al propietario del proyecto | [`infra/monitoring/alertas/`](../../../restaurantcloud/infra/monitoring/alertas/) |

Los archivos del repositorio llevan marcadores (`__CANAL__`, `__CHECK_WEB__`) en lugar de identificadores y direcciones de correo reales. Se sustituyen al crear los recursos.

## 2. El panel «Áurea · Operación»

- **Fila superior, 5 indicadores con color por umbral** (verde, ámbar, rojo): disponibilidad de `/up` en la última hora; latencia de `/up` (p95 entre regiones, ámbar desde 1 000 ms y rojo desde 2 500 ms); errores 5xx; inicios de sesión bloqueados con 429; cola outbox pendiente (ámbar desde 10, rojo desde 50).
- **Tráfico y errores:** peticiones por minuto en Kong, y una gráfica con 5xx, 429 y errores de la aplicación.
- **VM de producción:** CPU por estado, memoria, disco y red.
- **Servicios y colas:** ms-pronóstico en Cloud Run (peticiones por clase y latencia p95) y la cola outbox con pendientes y fallidas.
- **Eventos recientes:** tabla de logs con respuestas 4xx y 5xx de Kong y errores de la aplicación.
- Sin datos en los indicadores de errores significa que no hubo ninguno en la ventana; el encabezado del panel lo dice.

## 3. Alertas

| Id | Condición | Umbral | Estado |
|---|---|---|---|
| A1 | Chequeo `/up` fallando desde más de una región | más de 1 región durante 60 s | Configurada, **no disparada** |
| A2 | Inicios de sesión bloqueados (429 en `POST /auth/login`) | más de 5 en 5 min | **Disparada y resuelta** (abajo) |
| A3 | Cola outbox acumulada | más de 50 pendientes durante 10 min | Configurada, no disparada |
| A4 | Disco de la VM | más de 85 % durante 5 min | Configurada, no disparada |

Todas notifican por correo y se cierran solas a los 30 minutos si la condición se normaliza. Cada una lleva en la documentación de la política qué revisar primero.

### Alerta A2, de principio a fin (20/12/2026, hora de Lima)

1. **23:18:38.** Se enviaron 14 intentos de inicio de sesión con un usuario inexistente: 3 respuestas 401 y 11 respuestas 429, por el límite de Kong.
2. **23:21:46.** La alerta se abrió. El correo de Google Cloud Alerting dice «Alert firing», con un valor de 7 sobre un umbral de 5 ([captura 08](evidencias/capturas/captura-obs-08-correo-alerta.png)).
3. **23:26:47.** El incidente se cerró solo al volver la métrica a 0 ([captura 09](evidencias/capturas/captura-obs-09-incidente-resuelto.png)).

La captura 07 muestra la política A2 y la gráfica de la métrica cruzando el umbral. El estado «disparada» lo prueban el correo (08) y el incidente (09).

**Lo que no se hizo y por qué:** A1 se podía disparar deteniendo el contenedor `web` unos 3 minutos. Se decidió no cortar producción cuatro días antes de la entrega, porque la guía pide al menos una alerta que se dispare de verdad y A2 la cubre. A1, A3 y A4 quedan configuradas y no se afirma que se hayan probado.

## 4. Errores 5xx para el panel: simulados

El panel no mostraba ningún 5xx, porque el sistema no los produjo solo. **Se provocaron a propósito** para ver los indicadores en uso, y así debe decirse en el informe:

- A las 23:41 se detuvo el contenedor `analitica` durante unos 45 segundos y se hicieron 8 peticiones autenticadas a `/api/v1/analitica/reportes`.
- Kong respondió **3 veces 504 y 5 veces 502**. El contenedor volvió a estar sano y `/up` respondió 200 todo el tiempo.
- El indicador «Errores 5xx (1 h)» pasó a 8 y quedó en rojo ([captura 04](evidencias/capturas/captura-obs-04-panel.png)).

No hay alerta sobre 5xx: el panel y la métrica `rc_kong_5xx` los muestran, pero no avisan.

## 5. Trazabilidad por identificador de petición

- Kong genera un `X-Request-Id` (plugin `correlation-id`) y lo devuelve en la respuesta. Si el cliente manda uno, se conserva. Kong añade además su propio `X-Kong-Request-Id`.
- El log de acceso de Kong escribe `kong_request_id`, que coincide con `X-Kong-Request-Id`, no con `X-Request-Id`.
- **Procedimiento comprobado:** se hizo `curl -i` a `/api/v1/public/planes` ([captura 03](evidencias/capturas/captura-obs-03-traza-request-id.png)) y con el `X-Kong-Request-Id` devuelto se encontró en Cloud Logging la línea exacta de esa petición, con la consulta `labels.servicio="kong"` y `jsonPayload.message:"<id>"`.
- **Limitación:** la traza llega hasta Kong. Dentro de la API Laravel solo se registran avisos y errores, y no llevan el identificador de la petición. Para igualar ambos identificadores habría que añadir `X-Request-Id` al formato del log de Kong (un reinicio de unos segundos). No se hizo.

## 6. Costo y operación

- Todo cabe en la capa gratuita de Cloud Monitoring y de las métricas personalizadas, con las cuotas actuales de uso. Cloud Logging cobra por encima de 50 GiB mensuales por proyecto; el volumen de este despliegue es muy inferior. Conviene confirmarlo en Facturación unos días después.
- **MongoDB** genera la mayoría de las líneas de log (unas 430 cada 10 minutos). Si molestara, se excluye del agente o con un filtro de exclusión de Cloud Logging.
- **Memoria:** el agente consume unos 150 MB de los 3,9 GB de la VM.
- **Para revertir:** `sudo systemctl disable --now rc-metrica-outbox.timer`; restaurar `~/ops-config.bak` y `~/prod.bak` de la VM; `gcloud logging metrics delete <nombre>`; eliminar las alertas, los chequeos y el panel desde la consola.

## 7. Hallazgos durante la construcción

- El Ops Agent **no** estaba instalado en la VM, aunque las notas iniciales decían lo contrario. Se corrigieron.
- Un primer filtro de CPU del panel usaba etiquetas que no existen (`state` y `cpu_number`) y el gráfico salía vacío. En el agente las etiquetas son `cpu_state` y `cpu_number` vacío. Se corrigió.
- Los textos de encabezado del panel salían casi en blanco por ser muy bajos para títulos Markdown. Se rehicieron con más altura y sin títulos.
- La API responde `X-Powered-By: PHP/8.5.12`, que revela la versión. Riesgo bajo, pendiente.
- Se vio en una salida de comando el inicio del JWT del propietario demo (cuenta pública de demostración, token caducable). No se guardó en ningún archivo.
