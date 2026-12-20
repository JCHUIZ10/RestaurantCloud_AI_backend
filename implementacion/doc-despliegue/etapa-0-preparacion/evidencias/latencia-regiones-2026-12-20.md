# Evidencia: latencia de red hacia las regiones candidatas

**Fecha y hora:** 20/12/2026, alrededor de las 16:55 (hora de Lima, 21:55 UTC)
**Desde:** el equipo de trabajo de un integrante del grupo, en Perú, con su conexión doméstica
**Para:** Plan P0, decisión D3 (región). Informe: 7.5 (estrategia de migración) y 13.5 (contexto de las métricas en la nube)
**Procedimiento reproducible:** [medir-latencia-regiones.sh](medir-latencia-regiones.sh)

## Método

- **Qué se mide:** el tiempo de conexión TCP (`time_connect` de `curl`). Equivale a un viaje de ida y vuelta (RTT) de red entre el equipo y el servidor que atiende. No incluye TLS ni el procesamiento de la petición.
- **GCP:** se usan los *regional endpoints* de Google (`<servicio>.<región>.rep.googleapis.com`). Cada región resolvió a una IP distinta, lo que indica que la conexión termina dentro de la región y no en el punto de presencia de Google más cercano al usuario. Se midieron dos servicios por región (Cloud Storage y Artifact Registry) para tener confirmación cruzada.
- **AWS:** se usan los endpoints regionales de DynamoDB (`dynamodb.<región>.amazonaws.com/ping`), los mismos que usa la herramienta pública cloudping.
- **Muestras:** 7 por combinación de región y servicio. Se informa la mediana, porque es menos sensible a picos aislados que el promedio.
- **Por qué no gcping:** el servicio público gcping (`global.gcping.com/api/endpoints`) devolvió una lista vacía el día de la medición.

## Resultados — GCP

| Región | Ciudad | Cloud Storage, mediana (ms) | Artifact Registry, mediana (ms) | Rango observado (ms) |
|---|---|---|---|---|
| **southamerica-west1** | **Santiago** | **70,6** | **70,5** | 53,6 – 108,4 |
| southamerica-east1 | São Paulo | 107,4 | 119,2 | 102,3 – 224,9 |
| us-east1 | Carolina del Sur | 156,1 | 141,5 | 132,7 – 259,4 |
| us-east4 | Virginia del Norte | 156,2 | 154,8 | 132,6 – 334,5 |
| us-central1 | Iowa | 160,3 | 166,8 | 150,2 – 212,0 |
| northamerica-south1 | Querétaro | 182,5 | 180,8 | 165,5 – 462,9 |

## Resultados — AWS

| Región | Ciudad | DynamoDB, mediana (ms) | Rango observado (ms) |
|---|---|---|---|
| **sa-east-1** | **São Paulo** | **102,3** | 101,4 – 125,0 |
| **us-east-1** | **Virginia del Norte** | **102,5** | 99,9 – 127,6 |
| us-east-2 | Ohio | 118,0 | 116,0 – 206,1 |
| mx-central-1 | Querétaro | 134,5 | 129,7 – 298,1 |
| us-west-2 | Oregón | 173,6 | 168,1 – 225,2 |

## Réplica con el script

Para comprobar que el procedimiento es reproducible, se ejecutó `medir-latencia-regiones.sh 5` a las 22:00 UTC del mismo día (5 muestras por combinación). Medianas obtenidas:

| Región | Mediana (ms) — primera medición | Mediana (ms) — réplica |
|---|---|---|
| GCP southamerica-west1 | 70,6 / 70,5 | 71,9 / 73,3 |
| GCP southamerica-east1 | 107,4 / 119,2 | 120,9 / 108,5 |
| GCP us-east1 | 156,1 / 141,5 | 139,9 / 156,3 |
| GCP us-east4 | 156,2 / 154,8 | 142,1 / 144,9 |
| GCP us-central1 | 160,3 / 166,8 | 160,6 / 164,1 |
| GCP northamerica-south1 | 182,5 / 180,8 | 172,7 / 184,9 |
| AWS sa-east-1 | 102,3 | 102,0 |
| AWS us-east-1 | 102,5 | 105,0 |
| AWS us-east-2 | 118,0 | 115,5 |
| AWS mx-central-1 | 134,5 | 133,5 |
| AWS us-west-2 | 173,6 | 171,3 |

En GCP se muestran las dos medianas (Cloud Storage / Artifact Registry). El orden entre regiones se mantiene en ambas mediciones.

## Lectura de los resultados

- **GCP:**
  - Santiago tiene la menor latencia, con diferencia: ~70 ms frente a ~110 ms de São Paulo y ~160 ms de Iowa. Es **~55 % menos** que `us-central1`.
  - Una primera petición HTTPS necesita unos 2 o 3 viajes de ida y vuelta (TCP, TLS 1.3 y la petición). Eso son unos 140–210 ms desde Santiago frente a unos 320–480 ms desde Iowa, antes de contar el procesamiento.
- **AWS:** desde esta conexión, São Paulo y Virginia del Norte quedan empatados (~102 ms). AWS no tiene en esta lista una región más cercana a Lima.

## Limitaciones

- **Un solo punto, una sola franja horaria:** es una medición desde una conexión doméstica, en un momento. Otros proveedores de internet o franjas horarias pueden dar valores distintos; el orden entre regiones es lo relevante para la decisión.
- **Solo latencia de red:** no mide el ancho de banda ni el tiempo de respuesta de la aplicación. Ese se mide en la etapa 6, con el sistema desplegado.
- **Supuesto sobre Google:** que los *regional endpoints* terminan la conexión dentro de la región se infiere de que cada región resuelve a una IP distinta y de las diferencias de latencia coherentes con la distancia. No es una garantía documentada del tiempo de red.
- **Sin datos inventados:** los valores son los que devolvió el script; la salida se transcribió sin cambios, salvo el formato de la tabla.
