# Etapa 0 – Decisiones y preparación: cierre

**Fecha:** 20 y 21/12/2026

## 1. Resultado

Quedaron decididos y preparados el proyecto, las regiones, la red, el dominio, los presupuestos y las herramientas. No se desplegó el producto en esta etapa.

| Paso | Resultado |
|---|---|
| 1. Latencias desde Perú | Medidas; Santiago, la menor en GCP (unos 70 ms) |
| 2. Herramientas | `gcloud`, complemento de GKE y AWS CLI v2 instalados |
| 3. Proyecto y presupuesto | Proyecto existente reutilizado; presupuesto de S/ 220 con alertas |
| 4. APIs y región | Habilitadas y comprobadas en Santiago |
| 5. Red | `rc-vpc`, dos subredes, IP estática y tres reglas; Direct VPC egress probado |
| 6. Cuentas de servicio | `rc-vm-prod` aquí; `rc-pronostico` en la etapa 3. |
| 7. Buckets de GCP | Modelos y respaldos, privados |
| 8. AWS | Cuenta, usuario de administración y presupuesto de US$ 5. |
| 9. Dominio | `aurea.it.com`, con `app.` y `api.` en servicio |

## 2. Planificado frente a ejecutado

| Tema | Plan | Realidad | Motivo |
|---|---|---|---|
| Proyecto de GCP | Uno nuevo | El existente | Tiene la facturación de la prueba gratuita  |
| Región de S3 | São Paulo | Ohio (`us-east-2`) | La organización de la cuenta de AWS limita las regiones |
| Archivos de los usuarios | Amazon S3 desde la etapa 3 | MinIO en la VM | Plazo, y mantenerlos en Sudamérica |
| Sistema de la VM | Ubuntu 24.04 | Debian 12 | Se eligió al crear la VM |
| Agente de observabilidad | Al crear la VM | En la etapa 5 | Se aplazó |
| Secretos | Todo en Secret Manager | Cloud Run, en Secret Manager; la VM, en su `.env` con permisos 600 | Decisión de la etapa 3 |
| `app.` y `api.` separados | Desde la etapa 3 | Desde la etapa 4 | En la etapa 3 Caddy atendía ambos en un solo sitio |
| Costo mensual estimado | US$ 50 a 60 | Unos S/ 140 (cerca de US$ 38) | Proyección con uso real de dos días ([costos.md](../etapa-7-operacion-cierre/costos.md)) |

## 3. Evidencias

| Archivo | Qué muestra |
|---|---|
| [latencia-regiones-2026-12-20.md](evidencias/latencia-regiones-2026-12-20.md) | Medición de latencias por región |
| [verificar-region-2026-12-20.txt](evidencias/verificar-region-2026-12-20.txt) | Servicios disponibles en Santiago |
| [prueba-direct-vpc-egress-2026-12-20.txt](evidencias/prueba-direct-vpc-egress-2026-12-20.txt) | Cloud Run con salida a la red privada |
| [cuenta-servicio-rc-vm-prod-2026-12-20.txt](evidencias/cuenta-servicio-rc-vm-prod-2026-12-20.txt) | Cuenta de la VM y sus roles |

`vm-rc-vm-prod-2026-12-20.txt` y `docker-en-vm-2026-12-20.txt` están en esta carpeta, pero corresponden a la etapa 3.

## 4. Decisión sobre el fin de la prueba gratuita

El 22/12 el grupo decidió **no pasar GCP a cuenta de pago**: el proyecto se detiene el 29/12/2026.

