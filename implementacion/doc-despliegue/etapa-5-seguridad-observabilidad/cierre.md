# Etapa 5 – Seguridad y observabilidad: cierre

**Fecha:** 20/12/2026 · **Plan:** [plan.md](plan.md) · **Estado:** ejecutada. Quedan dos puntos que dependen del grupo (H3 y H4).

## 1. Resultado

- **Seguridad (sección 9 del informe):** se auditó el proyecto, se documentó una matriz de 13 controles ([seguridad.md](seguridad.md)) y se corrigieron dos hallazgos: se quitó `roles/editor` a las dos cuentas por defecto (H1) y se añadieron cabeceras de seguridad HTTP a la web (H2).
- **Observabilidad (sección 10):** se instaló el Ops Agent, los logs de los 16 servicios llegan a Cloud Logging etiquetados, hay 5 métricas propias, 2 chequeos de disponibilidad, un panel y 4 alertas. La alerta A2 se disparó de verdad, llegó el correo y el incidente se cerró ([observabilidad.md](observabilidad.md)).
- **Costo adicional:** prácticamente cero.

## 2. Qué cambió respecto del plan

| Plan | Realidad | Motivo |
|---|---|---|
| Disparar A1 (corte de la web de 3 min) y A2 | Solo A2 | La guía pide al menos una alerta disparada de verdad; no se cortó producción a cuatro días de la entrega. A1, A3 y A4 quedan configuradas, sin afirmar que se probaron |
| Traza con `X-Request-Id` | Traza con `X-Kong-Request-Id` | El log de Kong guarda su propio identificador, no el del cliente. Limitación documentada (observabilidad.md, sección 5) |
| Panel con errores reales | Se provocaron 8 errores 5xx deteniendo `analitica` ~45 s | El sistema no producía errores. Debe decirse en el informe que fueron simulados |
| Métrica de la cola con 1 serie | 2 series (`outbox_pendientes` y `outbox_fallidas`) | La segunda cuesta lo mismo y es útil |
| Cabeceras con CSP en modo informe | Sin CSP | El pago carga `js.stripe.com` y fuentes externas; una política mal ajustada rompe el registro |

## 3. Cambios en producción

| Cambio | Cómo revertirlo |
|---|---|
| `roles/editor` quitado a la cuenta por defecto de Compute y a la de App Engine | Comandos inversos en [quitar-editor-2026-12-20.txt](evidencias/quitar-editor-2026-12-20.txt) |
| `web` pasa de `v3.0.0-ed8ff77` a `v3.0.1-369c757` (cabeceras) | `ETIQUETA_WEB=v3.0.0-ed8ff77` en el `.env` de la VM y recrear `web` |
| Pila recreada con etiqueta de log y `LOG_CHANNEL=stderr` (corte de ~52 s) | Restaurar `~/prod.bak` y quitar `LOG_CHANNEL` del `.env` |
| Ops Agent instalado y configurado | Restaurar `~/ops-config.bak` o `apt remove google-cloud-ops-agent` |
| Temporizador `rc-metrica-outbox` | `sudo systemctl disable --now rc-metrica-outbox.timer` |
| `analitica` detenida unos 45 s para provocar 5xx | Ya revertido (contenedor sano) |

## 4. Archivos del repositorio que quedan sin confirmar

`restaurantcloud/docker-compose.prod.yml`, `restaurantcloud/infra/caddy/Caddyfile`, `restaurantcloud/infra/vm/docker-compose.nube.yml`, `restaurantcloud/infra/vm/metrica-outbox.{sh,service,timer}` y `restaurantcloud/infra/monitoring/` (agente, métricas, alertas y panel), más esta carpeta. La imagen `web:v3.0.1-369c757` se construyó con el Caddyfile modificado y sin confirmar (la etiqueta lleva el commit `369c757`, anterior al cambio). Conviene confirmar estos archivos antes de publicar la versión definitiva.

## 5. Pendiente

| Punto | Quién | Detalle |
|---|---|---|
| **H3** Acceso de los integrantes al proyecto | Grupo | Faltan los correos y el rol (se propone Visor). Sin esto solo el propietario puede ver la consola |
| **H4** Verificación en dos pasos de la cuenta propietaria | Propietario | No se puede comprobar por CLI |
| `X-Powered-By: PHP/8.5.12` en la API | Opcional | Riesgo bajo |
| Decidir si se eliminan los dos buckets de App Engine | Opcional | Revisar su contenido antes |

## 6. Capturas

Las 15 capturas están en `evidencias/capturas/` y se revisaron sin encontrar contraseñas, claves ni tokens. Muestran el nombre del proyecto y, en las de IAM y auditoría, el nombre y el correo del propietario de la cuenta. La 02 de seguridad y la 04 de observabilidad se repitieron el 21/12 tras corregir la página equivocada y el panel.

| Archivo | Muestra |
|---|---|
| `captura-seg-01-iam-proyecto.png` | IAM del proyecto: las cuentas por defecto solo con «Consumidor de Service Usage» (sin Editor), el propietario y las cuentas `rc-gke-lab` y `rc-vm-prod` con sus roles mínimos. Se ve el nombre y el correo del propietario |
| `captura-seg-02-cuentas-de-servicio.png` | Página Cuentas de servicio: las 5 cuentas habilitadas y la columna «No hay claves» en todas (sin llaves descargables). Repetida el 21/12 |
| `captura-seg-03-secretos.png` | Los 3 secretos de Secret Manager en `southamerica-west1`, con cifrado administrado por Google. No muestra los permisos de cada secreto |
| `captura-seg-04-firewall.png` | Las 4 reglas propias de la red `rc-vpc` (datos desde GKE y Cloud Run, SSH por IAP y web), con registros activos salvo en la web |
| `captura-seg-05-auditoria.png` | `SetIamPolicy` de hoy, incluidas las dos que quitaron el Editor (21:47) |
| `captura-seg-06-cabeceras-https.png` | Las cinco cabeceras nuevas en la respuesta de `app.aurea.it.com` |
| `captura-obs-01-ops-agent.png` | Agente instalado y gráficas de la VM |
| `captura-obs-02-logs-explorer.png` | Logs de Kong etiquetados por servicio |
| `captura-obs-03-traza-request-id.png` | `curl -i` con `X-Request-Id` y `X-Kong-Request-Id` |
| `captura-obs-04-panel.png` | Panel «Áurea · Operación» ya corregido: 5 indicadores (5xx = 8 y 429 = 11 en rojo), tráfico, errores y VM con CPU por estado. Repetida el 21/12 |
| `captura-obs-05-uptime-check.png` | Los dos chequeos, correctos en 4 regiones |
| `captura-obs-06-politicas-de-alerta.png` | Políticas A1–A4 activadas |
| `captura-obs-07-alerta-disparada.png` | Política A2 con la métrica por encima del umbral |
| `captura-obs-08-correo-alerta.png` | Correo «Alert firing», valor 7 sobre umbral 5 |
| `captura-obs-09-incidente-resuelto.png` | Incidente A2 abierto 23:21:46 y cerrado 23:26:47 |

## 7. Qué secciones del informe alimenta

- **Sección 9, Seguridad:** matriz de controles y hallazgos de [seguridad.md](seguridad.md), con las capturas seg-01 a seg-06. Para la Ley 29733, afirmar solo medidas técnicas y el consentimiento activo del registro; no cumplimiento completo.
- **Sección 10, Observabilidad:** [observabilidad.md](observabilidad.md) y las capturas obs-01 a obs-09.
- **Demostración 4.5-4 y 4.5-5 (defensa):** abrir el panel, mostrar la alerta A2 resuelta y la consulta de traza por `X-Kong-Request-Id`.
- **Lista 4.6:** «Seguridad y gestión de secretos» y «Logging, Monitoring, dashboard y alerta».

## 8. Lo que no se afirma

- Que A1, A3 o A4 se hayan disparado.
- Que los 5xx del panel fueran errores reales: se simularon.
- Que la traza llegue hasta dentro de la API.
- Que se cumpla la Ley 29733 en su totalidad.
