# Etapa 7 – Costos y decisiones

**Corte:** 22/12/2026, por la noche (Lima) · **Alimenta:** 11.1 y 11.2 del informe.
**Fuentes:** informes de facturación de GCP ([por servicio](evidencias/costos-gcp-por-servicio.csv), [por SKU](evidencias/costos-gcp-por-sku.csv)) y [Cost Explorer de AWS](evidencias/costos-aws.txt). Capturas `captura-cos-01` a `captura-cos-03` en `evidencias/capturas/`.

La facturación llega con retraso: los importes son **lo registrado hasta el corte** y pueden subir algo. El informe de GCP registra unas 43 horas de la VM.

## 1. Costo registrado

### GCP, del 20 al 22/12 (en soles, antes del crédito)

| Servicio | Para qué se usa | Costo de uso |
|---|---|---|
| Compute Engine | VM `rc-vm-prod` (e2-medium), disco de 30 GB, snapshots y red | S/ 8,27 |
| Kubernetes Engine | Laboratorio de la etapa 2, ya borrado | S/ 0,28 |
| Cloud Run | ms-pronóstico, incluidas las mediciones de la etapa 6 | S/ 0,06 |
| Artifact Registry | Imágenes de los servicios | S/ 0,05 |
| Networking | Balanceador y conexión privada; sobre todo del laboratorio | S/ 0,05 |
| Cloud Monitoring | Métricas y chequeos | S/ 0,03 |
| Cloud Storage, Secret Manager y Cloud Logging | Respaldos, modelo, secretos y registros | S/ 0,00 |
| **Total de Áurea** | | **S/ 8,74** |

**Pagado: S/ 0,00.** El crédito de la prueba gratuita cubrió todo; quedaban S/ 890,24.

El informe del proyecto suma S/ 16,40. Los **S/ 7,66** restantes no son de Áurea: S/ 7,63 son de una práctica del curso hecha el 21/12 en el mismo proyecto (Spanner S/ 5,73, Bigtable S/ 1,84 y una VM en EE. UU. S/ 0,06), y S/ 0,03 son snapshots antiguos de otra VM. Todo eso ya está borrado.

### AWS, diciembre (en dólares, antes del crédito)

| Servicio | Para qué se usa | Costo de uso |
|---|---|---|
| Amazon S3 | Archivos de la SPA | US$ 0,0052 |
| CloudFront | Distribución de la SPA | Menos de US$ 0,0001 |
| Certificate Manager | Certificado de `app.aurea.it.com` | US$ 0 |
| Otros | Llamadas sueltas a otros servicios | US$ 0,0004 |
| **Total** | | **US$ 0,0057** |

**Pagado: US$ 0,00**, cubierto por el crédito (quedan US$ 119,99).

## 2. Proyección a 30 días (estimación)

Se calcula con los precios que resultan del propio informe: costo ÷ cantidad usada.

| Concepto | Cálculo | Al mes |
|---|---|---|
| VM encendida siempre | S/ 0,1665 por hora × 720 h | S/ 119,9 |
| Disco de 30 GB | S/ 0,497 por GiB × 30 | S/ 14,9 |
| Tráfico de red | S/ 0,13 en 43 h, llevado a 720 h | S/ 2,2 |
| Snapshots | S/ 0,25 por GiB × unos 4 GiB | S/ 1,0 |
| Monitoring, Cloud Run y registro de imágenes | Con el uso de estos días | S/ 1 a 2 |
| **GCP** | | **Unos S/ 140** |
| **AWS** | Con el uso de estos días | **Menos de US$ 1** |

**Supuestos:** tráfico similar al de la demostración, sin impuestos y sin crédito. La IP pública aparece con costo cero en el informe; si se cobrara al terminar la prueba, habría que sumarla. Con más usuarios subirían sobre todo la red, Cloud Run y CloudFront.

**La VM y su disco son el 96 % del costo**, y no dependen del número de usuarios.

## 3. Límites

| Límite | Valor | Qué hace |
|---|---|---|
| Presupuesto de GCP `rc-presupuesto-mensual` | S/ 220 al mes | Avisa al 50, 80 y 100 %; **no detiene el gasto** |
| Presupuesto de AWS `aurea-presupuesto-mensual` | US$ 5 al mes | Avisa al 80 % real y al 100 % previsto; **no detiene el gasto** |
| Prueba gratuita de GCP | Hasta el 29/12/2026 | Es el límite real: sobra crédito, falta plazo |
| Plan gratuito de AWS | US$ 120, hasta el 21/06/2027 | — |

## 4. Decisiones de optimización

| Decisión | Efecto |
|---|---|
| Una VM e2-medium con todas las bases en contenedores, en lugar de Cloud SQL | Un solo recurso fijo. A cambio, los respaldos son responsabilidad del grupo |
| ms-pronóstico en Cloud Run, que baja a cero sin uso | S/ 0,06 en el periodo. A cambio, la primera petición tarda más (etapa 6, T2) |
| SPA en S3 y CloudFront | Costo casi nulo |
| Clúster de GKE borrado el mismo día | S/ 0,28 en total |
| Retención limitada: snapshots 7 días y respaldos 30 días | El almacenamiento no crece sin control |
| Registro, VM y Cloud Run en la misma región | Evita pagar tráfico entre regiones |
| Borrado de 13 snapshots antiguos (2,1 GB) el 22/12 | Elimina un gasto sin uso |

**Posible mejora:** apagar la VM fuera del horario de uso. Encendida 12 horas al día costaría unos S/ 60 en lugar de S/ 120, pero la API no respondería el resto del tiempo.

## 5. Qué no se puede afirmar

- Un costo mensual real: solo hay unos dos días de uso registrado.
- Que S/ 140 sea el costo con muchos usuarios: no se midió ese escenario.
