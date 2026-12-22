# Etapa 6 – Pruebas técnicas: resultados

**Medido:** 21 y 22/12/2026 · **Plan:** [plan.md](plan.md) · **Alimenta:** 8.2, 8.3, 8.4 y 13.5 (Tabla 110) del informe.

Las horas son UTC (Perú: cinco horas menos). Las mediciones de red se hicieron desde un solo equipo en Perú.

## 1. Resumen

| Métrica | Resultado | Objetivo | ¿Cumple? |
|---|---|---|---|
| M1 Latencia de la API (40 usuarios) | p50 77–81 ms · p95 141–147 ms | p95 < 1 000 ms | Sí |
| M2 Errores (5xx o sin respuesta) durante la carga | 0 % de 6 037 peticiones | < 1 % | Sí |
| M3 Rendimiento con 40 usuarios | 13,0 peticiones/s | Sin objetivo | — |
| M4 Disponibilidad observada (41 horas) | API 99,96 % · `/up` 99,95 % · web 100 % | ≥ 99 % | Sí |
| M5 Pronóstico en frío | mediana 13,0 s · máximo 25,5 s | < 30 s | Sí |
| M5 Pronóstico en caliente | p50 0,69 s · p95 0,78 s | p95 < 3 s | Sí |
| M6 Carga completa de la web (p50) | CloudFront 487 ms · VM 925 ms | Sin objetivo | — |
| M7 Preflight CORS (p50) | `OPTIONS` 51 ms · `GET` 59 ms | Sin objetivo | — |
| M8 Uso máximo de la VM | CPU 35,3 % · memoria 47,3 % | CPU < 80 % · memoria < 85 % | Sí |

## 2. T1. Carga sobre la API

Procedimiento: k6 en Docker, solo lectura, 15 s de subida y 2 min estables por corrida, una tras otra (22/12, 08:29–08:41). Guion: `restaurantcloud/scripts/carga/carga-aurea.js`.

![Latencia p50 y p95 en las cinco corridas](evidencias/graficos/t1-latencia.png)

| Usuarios | Peticiones | Peticiones/s | p50 | p95 | Máximo | Errores 5xx | 429 |
|---|---|---|---|---|---|---|---|
| 10 | 387 | 3,23 | 77 ms | 142 ms | 183 ms | 0 % | 0 |
| 25 | 977 | 8,14 | 81 ms | 155 ms | 749 ms | 0 % | 0 |
| 40 (1.ª) | 1 558 | 12,98 | 79 ms | 147 ms | 249 ms | 0 % | 0 |
| 40 (2.ª) | 1 555 | 12,96 | 81 ms | 145 ms | 268 ms | 0 % | 0 |
| 40 (3.ª) | 1 560 | 13,00 | 77 ms | 141 ms | 204 ms | 0 % | 0 |

Por servicio, rango de las cinco corridas:

| Servicio | p50 | p95 |
|---|---|---|
| Núcleo (Laravel) | 76–85 ms | 142–158 ms |
| ms-analítica | 86–89 ms | 109–165 ms |
| ms-notificaciones | 58–60 ms | 65–86 ms |

La latencia casi no cambia entre 10 y 40 usuarios, y la VM no pasó del 35,3 % de CPU.

**No se midió la capacidad máxima.** Kong limita por IP (1 200 peticiones/min en general y 120/min en los microservicios) y desde un solo equipo no se puede pasar de ese techo.

## 3. T2. Pronóstico en Cloud Run

Tiempo total de `POST /admin/pronosticos`, visto desde el cliente (22/12, 18:11–19:37). Las 25 peticiones respondieron 201. Las 5 en frío arrancaron una instancia nueva según los registros ([t2-cloud-run.txt](evidencias/t2-cloud-run.txt)).

![Las cinco muestras en frío frente al objetivo](evidencias/graficos/t2-frio.png)

| Caso | Muestras | Mediana | p95 | Máximo |
|---|---|---|---|---|
| En frío | 5 | 13,0 s | No se calcula con 5 | 25,5 s |
| En caliente | 20 | 0,69 s | 0,78 s | 0,78 s |

La primera muestra llegó tras casi 10 horas sin uso y quedó a 4,5 s del objetivo. No se investigó por qué las dos primeras tardaron más. Con 5 muestras no hay precisión estadística: se informan todas.

## 4. T3. La web en CloudFront y en la VM

30 cargas por origen, alternadas, sin errores.

![Carga completa de la web en CloudFront y en la VM](evidencias/graficos/t3-spa.png)

| Origen | Primer byte del HTML (p50 · p95) | Carga completa (p50 · p95) | Bytes (11 recursos) |
|---|---|---|---|
| CloudFront | 239 · 425 ms | 487 · 1 034 ms | 438 234 |
| VM (Caddy) | 167 · 192 ms | 925 · 977 ms | 451 298 |

CloudFront reduce a casi la mitad la carga completa típica. No gana en todo: la VM entrega antes el primer byte del HTML y su p95 es algo menor. CloudFront respondió desde la caché en 290 de 330 recursos. Las dos compilaciones no son idénticas.

## 5. T4. Preflight CORS

30 pares: `OPTIONS` p50 51 ms (p95 56 ms) y `GET` p50 59 ms (p95 62 ms). El navegador guarda el permiso una hora, así que el costo se paga por ruta y por hora, no en cada petición.

## 6. T5. Disponibilidad observada

Chequeos de Cloud Monitoring desde 6 regiones, del 21/12 06:45 al 22/12 23:40 ([t5-disponibilidad.txt](evidencias/t5-disponibilidad.txt)). Cada región aporta unas 6 muestras por minuto.

| Chequeo | Correctos / hechos | Disponibilidad |
|---|---|---|
| API `/api/v1/health` | 88 106 / 88 142 | 99,959 % |
| API `/up` | 88 119 / 88 161 | 99,952 % |
| Web en CloudFront | 87 985 / 87 985 | 100 % |

Los fallos tienen dos orígenes:

- **Corte al publicar la API (22/12, 08:22):** 502 durante unos 75 s. Kong seguía usando la dirección del contenedor anterior; se resolvió con `kong reload`. No se descarta del cálculo.
- **`/up`, 21/12 12:58:** 6 muestras fallidas durante un minuto, solo desde Virginia. Causa no investigada.

Son 41 horas: **no es una disponibilidad mensual.**

## 7. T6. Pruebas automatizadas y de humo

Suites en el equipo local, sin fallos ([t6-suites.txt](evidencias/t6-suites.txt)):

| Suite | Pruebas |
|---|---|
| Núcleo (PHPUnit) | 797 |
| Web (Vitest, además compila) | 360 |
| ms-notificaciones (Vitest) | 231 |
| ms-pronóstico (pytest) | 218 |
| ms-analítica (pytest) | 201 |
| Modelo `rc_pronostico` (pytest) | 65 |
| **Total** | **1 872** |

Entorno QA local ([t6-qa.txt](evidencias/t6-qa.txt)):

| Guion | Primera corrida | Tras el arreglo |
|---|---|---|
| `smoke-analitica.sh` | 39 / 39 | — |
| `smoke-notificaciones.sh` | 144 / 144 | — |
| `smoke-gateway.sh` | 138 / 138 | — |
| `smoke-pronostico.sh` | 106 / 108 | 108 / 108 |
| `verificar-despliegue.sh` (incluye los 4) | 443 / 445 | No se repitió |

Puertos de producción vistos desde fuera: solo responden el 80 y el 443 ([t6-puertos-produccion.txt](evidencias/t6-puertos-produccion.txt)).

## 8. Hallazgos

| # | Hallazgo | Estado |
|---|---|---|
| S1 | `POST /auth/seleccionar-cuenta` abría una sesión sin comprobar la contraseña | Corregido y publicado antes de medir |
| S2 | `GET /admin/productos` respondía 500 a un propietario sin sede elegida | Corregido y publicado |
| O1 | Publicar la API dejó a Kong apuntando al contenedor anterior (75 s de 502) | Resuelto; el procedimiento quedó en la sección 10 del plan |
| R1 | El entorno QA apuntaba a un bucket del modelo que ya no existe | Corregido: usa `model-ia/repositorio` |
| R2 | Dos comprobaciones fallaban si había un feriado dentro del pronóstico | Corregido: aceptan los días cerrados |
| R3 | El modelo no está en Git: en un clon limpio el pronóstico queda en nivel 2 hasta generarlo con los cuadernos de `model-ia` | **Abierto** |
| R4 | 3 pruebas de `AdminFlujoCajaTest` fallan si se ejecutan de madrugada (hora de Lima); de día pasan | **Abierto** |

## 9. Qué no se puede afirmar

- Ni la capacidad máxima ni el punto de saturación.
- Que los tiempos valgan para otras redes.
- Una disponibilidad mensual.
- Un tiempo de arranque en frío con precisión estadística.

## 10. Capturas

| Archivo | Muestra |
|---|---|
| [captura-pru-01-k6-resumen.png](evidencias/capturas/captura-pru-01-k6-resumen.png) | Resumen de k6 con 40 usuarios |
| [captura-pru-02-panel-durante-carga.png](evidencias/capturas/captura-pru-02-panel-durante-carga.png) | Panel de operación durante la carga. Sus 23 errores 5xx y el 98,3 % de `/up` en la última hora son el corte al publicar, no la carga |
| [captura-pru-03-cloud-run-latencia.png](evidencias/capturas/captura-pru-03-cloud-run-latencia.png) | `rc-pronostico` durante T2. Los tiempos en frío se ven en «Latencia de solicitud de extremo a extremo»; «Latencias de las solicitudes» no incluye el arranque |
| [captura-pru-04-cloud-run-latencia.png](evidencias/capturas/captura-pru-04-cloud-run-latencia.png) | CPU, memoria y red de `rc-pronostico` durante T2 |

Los gráficos se regeneran con `python graficos.py`.
