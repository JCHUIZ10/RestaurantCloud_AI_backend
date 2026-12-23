# Etapa 3 – Producción en GCP: VM y Cloud Run: cierre

**Fecha del cierre:** 22/12/2026 (trabajo hecho el 20 y el 21/12) · **Ejecutó:** integrante del grupo con Claude Code · **Registro detallado:** [plan.md](plan.md) · **Estado:** cerrada.
**Alimenta:** portada, 4.7, 5.1, 6.6, 7.3, 7.5, 9.1, 9.4 y 9.5 del informe.

Esta etapa no tuvo un plan formal aprobado antes de ejecutarse: el archivo `plan.md` es un registro escrito mientras se trabajaba.

## 1. Resultado

El sistema quedó en producción con HTTPS, y el pronóstico corre en Cloud Run.

| Componente | Dónde | Detalle |
|---|---|---|
| Caddy, Kong, núcleo, cola y planificador, ms-analítica y ms-notificaciones | VM `rc-vm-prod` | e2-medium, Debian 12, disco de 30 GB, Docker Compose con imágenes del registro |
| PostgreSQL (3), MongoDB, Redis y MinIO | La misma VM, en contenedores | Sin puertos públicos (A-03) |
| ms-pronóstico | Cloud Run `rc-pronostico` | 1 vCPU, 1 GiB, de 0 a 2 instancias |
| Modelo de IA | Bucket privado de Cloud Storage | Solo lectura para la cuenta de Cloud Run |

**Cómo se comunican:** el núcleo llama a Cloud Run por HTTPS y firma cada petición (HMAC). Cloud Run llega a `db-pronostico` y a ms-analítica por la red privada, con los puertos 5434 y 8001 abiertos solo a su subred. Kong no participa en ese tramo.

## 2. Comprobaciones

| Comprobación | Resultado |
|---|---|
| Contenedores al levantar | Los 11 con chequeo de salud, sanos |
| HTTPS | Certificado válido, y HTTP redirige a HTTPS |
| Inicio de sesión | Correcto con las 5 cuentas demo y el administrador SaaS |
| Pronóstico completo | 20 platos y 140 filas, todas del modelo; 13,5 s la primera llamada y 1 s la siguiente. La medición formal está en la etapa 6 |
| Seguridad del pronóstico | Sin firma, responde 401 |
| Recuperación de contraseña | Probada de punta a punta con un correo real; el código no aparece en los registros |
| Consulta de RUC (ApiPeru) | Correcta, sin modo simulado |

Estado al cierre: [verificación del 22/12](../etapa-7-operacion-cierre/evidencias/verificacion-2026-12-22.txt).

## 3. Planificado frente a ejecutado

| Tema | Plan | Realidad | Motivo |
|---|---|---|---|
| Kong hacia Cloud Run | Kong enruta al pronóstico | El núcleo lo llama con `PRONOSTICO_URL` | Kong nunca enrutó ese servicio (corregido en P0) |
| `verificar-despliegue.sh` y pruebas de humo contra la URL real | En producción | En QA local, en la etapa 6 | Crean datos y detienen servicios |
| Bucket de demostración del modelo | Reutilizarlo | Uno nuevo, privado | El anterior ya no existía |
| Webhook de Stripe | Registrarlo | No se usa | El cobro se confirma en el servidor; el webhook solo registra el evento |

**Problemas resueltos:** Caddy no obtuvo el certificado hasta que existió el DNS, y se resolvió reiniciando `web`; y el primer despliegue de Cloud Run falló porque Git Bash cambió la ruta `/health`.

## 4. Cambios posteriores

| Etapa | Cambio |
|---|---|
| 4 | La SPA pasa a S3 y CloudFront; la VM conserva una copia y atiende `api.aurea.it.com` |
| 5 | Ops Agent, panel y alertas |
| 6 | API `v3.0.3-68462b4`, con el arreglo de seguridad S1; el 22/12, `v3.0.4-1ee08f4`, que envía por correo el código del registro (antes no se enviaba) |
| 7 | Recuperación y reversión probadas; se retira la regla de firewall del laboratorio |

## 5. Evidencias

- [verificacion-https-2026-12-21.txt](verificacion-https-2026-12-21.txt)
- [VM creada](../etapa-0-preparacion/evidencias/vm-rc-vm-prod-2026-12-20.txt) y [Docker instalado](../etapa-0-preparacion/evidencias/docker-en-vm-2026-12-20.txt)
- Capturas en otras etapas: la VM (`captura-ope-02`), y las métricas de Cloud Run (`captura-pru-03` y `captura-pru-04`)

Costo: [costos.md](../etapa-7-operacion-cierre/costos.md).

## 6. Limitaciones

- **Punto único de falla:** si cae la VM, caen la API y todas las bases.
- Los archivos de los usuarios están en MinIO, dentro de la VM, y no entran en los volcados diarios; solo los cubre el snapshot del disco.
- Las cuentas demo y la del administrador SaaS conservan claves conocidas, por decisión del grupo: el sitio es solo para la demostración.
- El correo sale por Gmail, con un límite aproximado de 500 envíos al día.
