# Etapa 5 – Seguridad y observabilidad: plan (P5)

**Fecha:** 20/12/2026 · **Estado:** ejecutada y cerrada el 20/12 (ver [cierre.md](cierre.md)) · **Alimenta:** secciones 9 (Seguridad) y 10 (Observabilidad) del informe, demostración 4.5-4 y 4.5-5, y la lista de verificación 4.6 («Seguridad y gestión de secretos» y «Logging, Monitoring, dashboard y alerta»).

## 1. Qué pide la guía

| Punto de la guía | Qué hay que mostrar |
|---|---|
| Sección 9, Seguridad | IAM y roles, cuentas de servicio, secretos, permisos mínimos, protección de APIs, HTTPS y datos sensibles |
| Sección 10, Observabilidad | Cloud Logging y Monitoring, métricas, dashboard, alertas y ejemplos de eventos o logs útiles |
| 3.1-12 | Variables de entorno, control de acceso a APIs, manejo de secretos y permisos mínimos |
| Producto final | «Secretos fuera del repositorio y permisos mínimos»; «Logs útiles, métricas y al menos una alerta» |
| 4.5, puntos 4 y 5 | En la defensa: «controles de seguridad y manejo de roles sin exponer secretos» y «logs, métricas, dashboard y alertas» |
| Rúbrica | Seguridad, observabilidad y pruebas: 5 % |

## 2. Auditoría del estado actual (20/12/2026, solo lectura)

### 2.1 Seguridad: lo que ya cumple

| Control | Estado | Cómo se comprobó |
|---|---|---|
| Cuentas de servicio por función | `rc-vm-prod`, `rc-pronostico` y `rc-gke-lab`, cada una con solo los roles que necesita | `gcloud projects get-iam-policy` |
| Sin llaves de cuentas de servicio | Ninguna cuenta tiene llaves descargables; las identidades vienen del servidor de metadatos y de Workload Identity | `gcloud iam service-accounts keys list --managed-by=user` |
| Permisos mínimos sobre los datos | Bucket de modelos: solo `rc-pronostico` (lector). Bucket de respaldos: solo `rc-vm-prod` (crear y leer). Secretos: solo `rc-pronostico` (acceso a 3 secretos) | `gcloud storage buckets get-iam-policy` |
| Acceso por SSH | Solo por IAP (rango `35.235.240.0/20`), con OS Login y sin contraseña; la VM no acepta SSH desde Internet | Regla `rc-permitir-ssh-iap` |
| VM endurecida | Shielded VM (arranque seguro, vTPM, monitor de integridad) | `instances describe` |
| Bases de datos no expuestas | PostgreSQL, MongoDB, Redis y MinIO no escuchan en la IP pública; solo `5434` y `8001` en la IP interna, abiertos a Cloud Run y a GKE por reglas con registro | `ss -ltn` y reglas de firewall |
| Entrada pública mínima | Solo 80 y 443 hacia la etiqueta `rc-web` | Regla `rc-permitir-web` |
| HTTPS | Certificado automático de Caddy; HTTP responde 308 a HTTPS | `curl -I` |
| Protección de la API | Límite global de 1 200 peticiones por minuto (Kong) y límite específico en el inicio de sesión: tras 3 intentos fallidos responde 429 | Prueba con 8 intentos: `401 401 401 429 429 429 429 429` |
| Trazabilidad | `X-Request-Id` generado en la API y conservado si el cliente lo envía; Kong agrega `X-Kong-Request-Id` | `curl -I` |
| Secretos fuera del repositorio | `.env` con permisos 600 en la VM y archivos `.env` locales ignorados por git; secretos de Cloud Run en Secret Manager | `stat`, `git check-ignore` |
| Aislamiento de datos por empresa | RLS en PostgreSQL con `FORCE` (decisión A-03) | Esquema de la base |

### 2.2 Seguridad: hallazgos a corregir o decidir

| # | Hallazgo | Riesgo | Propuesta |
|---|---|---|---|
| H1 | La **cuenta predeterminada de Compute** y la de **App Engine** tienen el rol **Editor** en el proyecto. Ningún recurso las usa (la VM usa `rc-vm-prod`, Cloud Run usa `rc-pronostico`, no hay funciones, trabajos ni triggers). Además, los buckets de modelos y respaldos heredan permisos del Editor del proyecto, así que esas cuentas podrían leer y borrar los respaldos | Alto: son permisos amplios sin dueño | Quitar el rol Editor a ambas. Es reversible y no afecta a nada que corra hoy |
| H2 | La web **no envía cabeceras de seguridad**: sin HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` ni `Permissions-Policy` | Medio | Agregarlas en el `Caddyfile` y publicar una versión nueva de la imagen `web` (el mismo procedimiento que ya se probó). Se agrega `Content-Security-Policy` solo en modo informe si no rompe Stripe.js |
| H3 | **Un solo miembro en el proyecto**: la cuenta personal del propietario. Los demás integrantes del grupo no tienen acceso (pendiente D11) | Medio: depende de una sola persona | Dar a cada integrante un rol acotado (por ejemplo lector, y editor solo de Monitoring) según los correos que el grupo indique |
| H4 | **Verificación en dos pasos** de la cuenta propietaria: no se puede comprobar desde la línea de comandos | Alto si no está activa | Que el propietario la active y la confirme (captura opcional) |
| H5 | **Registros de auditoría de acceso a datos** desactivados (viene así por defecto). Los de actividad de administración están siempre activos | Bajo para el alcance | Documentar que el registro de actividad de administración muestra quién cambió qué; no activar el de datos por costo |
| H6 | **Secretos de la VM en el `.env`**, no en Secret Manager | Bajo, justificado | Mantener y documentar el motivo: los contenedores de la VM los leen del `.env` con permisos 600 y Secret Manager solo se necesita donde la plataforma debe inyectarlos (Cloud Run). Mover todo exigiría que cada contenedor llamara a la API en el arranque |
| H7 | Puerto `5355` (LLMNR del sistema) escucha en todas las interfaces de la VM | Bajo: el firewall no lo deja entrar | Anotarlo; no se toca |
| H8 | **Claves de Stripe de prueba** y contraseñas demo públicas en el repositorio | Aceptado | Son datos de demostración; se declara en el informe |
| H9 | Existe una verificación de disponibilidad llamada «practica03 tiempo de actividad», de otra práctica | Ninguno | No se toca sin tu confirmación |

### 2.3 Observabilidad: lo que falta

| Elemento | Estado |
|---|---|
| **Agente de operaciones (Ops Agent)** | **No está instalado** en la VM. Las notas anteriores lo daban por hecho y no era así (se corrige en `README.md`). Sin él, los registros de los contenedores y las métricas de CPU, memoria y disco no llegan a Google Cloud |
| Cloud Logging con registros de la aplicación | Solo llegan los de la plataforma. La API escribe en un archivo dentro del contenedor, no en la salida estándar |
| Panel en Cloud Monitoring | Ninguno |
| Verificación de disponibilidad (uptime check) | Ninguna para el sitio |
| Alertas y canal de notificación | Ninguno |
| Métrica de la cola outbox | No se expone |

## 3. Decisiones de observabilidad

| # | Decisión | Motivo |
|---|---|---|
| O1 | Instalar el **Ops Agent** en la VM | Es la vía oficial para llevar registros y métricas de sistema (CPU, memoria, disco, red) a Cloud Logging y Monitoring, sin costo dentro de la capa gratuita |
| O2 | Hacer que la API escriba también en la salida estándar (`LOG_CHANNEL=stderr` en el `.env` de la VM, sin recompilar) | Docker guarda esa salida y el agente la lee. Es el patrón estándar para contenedores |
| O3 | **Métricas basadas en registros**: errores 5xx de Kong, intentos de inicio de sesión bloqueados (429) y errores de la aplicación | Dan latencia, errores y seguridad sin escribir código |
| O4 | **Métrica personalizada de la cola outbox** (`custom.googleapis.com/restaurantcloud/outbox_pendientes`), enviada cada minuto por un temporizador de systemd, igual que los respaldos | La cola no tiene endpoint de métricas. La VM ya tiene permiso para escribir métricas (`roles/monitoring.metricWriter`) |
| O5 | **Uptime check** HTTPS desde varias regiones a `https://app.aurea.it.com/up` y a `/api/v1/health` | Mide disponibilidad y latencia reales, vistas desde fuera |
| O6 | Un solo **canal de notificación**: correo del propietario del proyecto | Sin costo y suficiente para la demostración |
| O7 | Mostrar el seguimiento con `X-Request-Id`: una petición con un identificador propio que se busca en Logs Explorer y aparece en Kong y en la API | La guía pide «ejemplos de eventos o logs útiles» |

## 4. Panel de Cloud Monitoring: diseño

Nombre: **«Áurea · Operación»**. Se crea desde un archivo JSON versionado en `restaurantcloud/infra/monitoring/panel-aurea.json`, para que se pueda recrear con un comando y quede como evidencia.

**Principios de diseño**

- Se lee de arriba abajo: primero «¿está bien?», luego «¿cómo se comporta?» y al final «¿qué hay detrás?».
- Cada cifra grande va con su umbral de color: verde (sano), ámbar (atención) y rojo (acción). Los colores no son lo único que informa: cada tarjeta lleva su unidad y su etiqueta.
- Máximo cuatro series por gráfico y una misma paleta en todo el panel: azul para tráfico y latencia, verde para disponibilidad, ámbar y rojo solo para atención y error.
- Títulos en español y con la pregunta que responden.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  ÁUREA · OPERACIÓN   (texto: entorno prod · VM + Cloud Run · se actualiza 1 min) │
├───────────────┬───────────────┬───────────────┬───────────────┬──────────────┤
│ Disponibilidad│ Latencia p95  │ Errores 5xx   │ Inicios bloq. │ Cola outbox  │
│    99,9 %     │    420 ms     │     0 /h      │   (429) 3/h   │ 0 pendientes │
│  (verde ≥99)  │ (ámbar >800)  │ (rojo >5/h)   │ (ámbar >20/h) │ (rojo >50)   │
├───────────────┴───────────────┴───────────────┴───────────────┴──────────────┤
│  TRÁFICO Y ERRORES                                                           │
│  ┌─────────────────────────────────┐  ┌─────────────────────────────────┐    │
│  │ Peticiones por minuto (Kong)    │  │ Latencia del sitio por región   │    │
│  │ por código: 2xx · 4xx · 5xx     │  │ (uptime check, p50 y p95)       │    │
│  └─────────────────────────────────┘  └─────────────────────────────────┘    │
├──────────────────────────────────────────────────────────────────────────────┤
│  VM DE PRODUCCIÓN                                                            │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐         │
│  │ CPU %        │ │ Memoria %    │ │ Disco %      │ │ Red entrada/ │         │
│  │              │ │              │ │              │ │ salida       │         │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘         │
├──────────────────────────────────────────────────────────────────────────────┤
│  SERVICIOS Y COLAS                                                           │
│  ┌─────────────────────────────────┐  ┌─────────────────────────────────┐    │
│  │ ms-pronóstico en Cloud Run:     │  │ Cola outbox pendiente y         │    │
│  │ solicitudes, latencia, instancias│  │ eventos fallidos               │    │
│  └─────────────────────────────────┘  └─────────────────────────────────┘    │
├──────────────────────────────────────────────────────────────────────────────┤
│  EVENTOS RECIENTES  (tabla de Logs: últimos errores y bloqueos, con X-Request-Id) │
└──────────────────────────────────────────────────────────────────────────────┘
```

## 5. Alertas

| N.º | Alerta | Condición | Cómo se dispara en la demostración |
|---|---|---|---|
| A1 | **Sitio caído** | El uptime check falla en 2 de las regiones durante 2 minutos | **Disparada de verdad**: se detiene el contenedor `web` unos 3 minutos y se vuelve a levantar. Es un corte breve y controlado del sitio, fuera de horas de uso |
| A2 | **Inicios de sesión bloqueados** | Más de 5 respuestas 429 en 5 minutos | Se repiten intentos de inicio de sesión con una contraseña incorrecta (la prueba ya mostrada: 3 fallos y luego 429). No corta el servicio |
| A3 | **Cola outbox acumulada** | Más de 50 eventos pendientes durante 10 minutos | Solo se deja configurada; no se fuerza |
| A4 | **Disco casi lleno** | Más de 85 % de uso | Solo se deja configurada |

Para la guía basta una alerta disparada. Se disparan A2 (sin riesgo) y A1 (la más fácil de entender para un jurado).

## 6. Costo estimado

| Concepto | Costo |
|---|---|
| Ops Agent y registros | Dentro de la capa gratuita (50 GiB de registros al mes; el uso será de megabytes) |
| Métricas del agente | Gratuitas |
| Métrica personalizada de la cola | Dentro de los primeros 150 MiB gratuitos |
| Uptime check | Gratuito hasta 1 millón de ejecuciones al mes |
| Alertas, panel y canal de correo | Gratuitos |
| **Total** | **Prácticamente cero** |

## 7. Orden de ejecución

| Bloque | Qué se hace | Cambia algo | Pide tu aprobación |
|---|---|---|---|
| A | Volcar la evidencia actual de IAM, firewall, secretos y buckets a `evidencias/` y escribir `seguridad.md` con la matriz de controles | No | No |
| B | H1: quitar Editor a las dos cuentas por defecto · H2: cabeceras de seguridad (nueva imagen `web`) · H3: acceso de integrantes | Sí | **Sí, uno por uno** |
| C | Instalar el Ops Agent, ajustar `LOG_CHANNEL`, métricas basadas en registros, temporizador de la cola | Sí | **Sí** |
| D | Canal de correo, uptime check, panel y alertas | Sí | **Sí** |
| E | Disparar A2 y A1, y tomar las capturas | Corte breve de la web en A1 | **Sí** |
| F | Escribir `observabilidad.md` y `cierre.md`, y actualizar el README | No | No |

## 8. Capturas de consola para el informe

Te aviso en cada momento y con el nombre exacto. Se guardan en `implementacion/doc-despliegue/etapa-5-seguridad-observabilidad/evidencias/capturas/`.

| N.º | Archivo | Dónde en la consola | Qué debe verse |
|---|---|---|---|
| 1 | `captura-seg-01-iam-proyecto.png` | IAM y administración → IAM | Miembros y roles tras la limpieza (sin Editor en las cuentas por defecto) |
| 2 | `captura-seg-02-cuentas-de-servicio.png` | IAM y administración → Cuentas de servicio | `rc-vm-prod`, `rc-pronostico` y `rc-gke-lab` |
| 3 | `captura-seg-03-secretos.png` | Secret Manager | Solo los nombres de los 3 secretos, sin abrir valores |
| 4 | `captura-seg-04-firewall.png` | Red de VPC → Firewall | Las reglas `rc-*` con origen, puertos y etiquetas |
| 5 | `captura-seg-05-auditoria.png` | Logging → Explorador de registros, filtro de actividad de administración | Quién cambió el IAM y cuándo |
| 6 | `captura-seg-06-cabeceras-https.png` | Navegador → herramientas de desarrollo → Red | Cabeceras de seguridad y candado de HTTPS |
| 7 | `captura-obs-01-ops-agent.png` | Compute Engine → `rc-vm-prod` → Observabilidad | Agente activo y métricas llegando |
| 8 | `captura-obs-02-logs-explorer.png` | Logging → Explorador de registros | Registros de los contenedores, filtrados por servicio |
| 9 | `captura-obs-03-traza-request-id.png` | Explorador de registros, buscando el identificador de prueba | La misma petición en Kong y en la API |
| 10 | `captura-obs-04-panel.png` | Monitoring → Paneles → «Áurea · Operación» | El panel completo con datos reales |
| 11 | `captura-obs-05-uptime-check.png` | Monitoring → Verificaciones de tiempo de actividad | Estado verde por región y latencia |
| 12 | `captura-obs-06-politicas-de-alerta.png` | Monitoring → Alertas | Las políticas A1 a A4 |
| 13 | `captura-obs-07-alerta-disparada.png` | Monitoring → Alertas → Incidentes | Un incidente abierto |
| 14 | `captura-obs-08-correo-alerta.png` | Tu bandeja de correo | El aviso recibido |
| 15 | `captura-obs-09-incidente-resuelto.png` | Monitoring → Alertas → Incidentes | El mismo incidente cerrado al recuperarse el servicio |

Las salidas de terminal las guardo yo como texto en `evidencias/`.

## 9. Datos personales (Ley N.° 29733)

Se documenta en `seguridad.md` qué datos personales guarda el sistema (nombre, correo, teléfono y documento de clientes y usuarios), dónde viven (disco de la VM en Santiago y respaldos en un bucket de la misma región con retención de 30 días), y qué los protege: contraseñas con bcrypt, aislamiento por empresa con RLS, TLS en tránsito, cifrado en reposo de Google, acceso solo por IAP y permisos mínimos. **Queda por verificar en la aplicación** si existe texto de consentimiento y de política de privacidad; si no existe, se declara como mejora pendiente y no se afirma que se cumple.

## 10. Riesgos

- **A1 corta el sitio unos 3 minutos.** Se hace una sola vez, con aviso, y se confirma después que todo responde.
- **Quitar Editor** podría afectar a algo que hoy no vemos. Se comprobó que ninguna VM, servicio, función ni trigger usa esas cuentas; el cambio se anota con su comando inverso.
- **La nueva imagen `web`** reemplaza a la actual; se publica con etiqueta nueva y se puede volver a la anterior.
- **El crédito de prueba vence el 29/12.** El panel, las alertas y el uptime check dejarán de poder mostrarse con datos después; por eso las capturas se toman antes.

## 11. Lista de comprobación

1. [ ] Aprobar este plan.
2. [x] Bloque A: evidencia de IAM, firewall, secretos y buckets, y `seguridad.md` (20/12).
3. [ ] Bloque B: H1 hecho, H2 hecho (web v3.0.1-369c757); faltan H3 (correos) y H4 (verificación en dos pasos).
4. [x] Bloque C (20/12): Ops Agent 2.75.0, `LOG_CHANNEL=stderr`, etiqueta de servicio en los logs de Docker (`restaurantcloud/infra/monitoring/ops-agent-config.yaml`), métricas basadas en registros `rc_kong_5xx`, `rc_login_bloqueado_429` y `rc_app_errores` (`infra/monitoring/metricas/`) y métrica `custom.googleapis.com/restaurantcloud/outbox_pendientes` y `outbox_fallidas` cada minuto (`infra/vm/metrica-outbox.*`, instalada como `rc-metrica-outbox.timer`).
5. [x] Bloque D (20/12): canal de correo, chequeos `Aurea web /up` y `Aurea API /api/v1/health` (cada 60 s, 6 regiones), panel «Áurea · Operación» (`restaurantcloud/infra/monitoring/panel-aurea.json`) y alertas A1–A4 (`infra/monitoring/alertas/`). Métrica extra `rc_kong_peticiones` para el panel.
6. [x] Bloque E: A2 disparada y resuelta (23:21–23:26); A1 no se disparó por decisión (no cortar producción). Capturas tomadas.
7. [x] Bloque F: `observabilidad.md`, `cierre.md` y README.
