# Etapa 6 – Pruebas técnicas y mediciones: plan (P6)

**Fecha:** 22/12/2026 · **Estado:** aprobado el 22/12, en ejecución (D1 a D4 según lo propuesto) · **Entrega:** 24/12/2026
**Alimenta:** 8.2, 8.3, 8.4 y 13.5 (Tabla 110) del informe, los resultados del artículo y la demostración 4.5-6.

## 1. Qué pide la guía

| Punto | Qué hay que mostrar |
|---|---|
| Sección 11 del informe | Carga básica, latencia, tiempo de respuesta, errores y disponibilidad observada |
| 4.2 | Una prueba técnica de rendimiento o latencia con procedimiento y resultados registrados |
| 4.4 | Métricas definidas **antes** de medir, con su forma de cálculo; las de la nube separadas de las del modelo de IA |
| 4.5-6 | Ejecutar o presentar una prueba técnica reproducible y explicar los resultados |

## 2. Condiciones del sistema que limitan la prueba

| Condición | Consecuencia |
|---|---|
| Kong limita **por IP**: 1 200 peticiones/min en general y 120/min en ms-analítica y en ms-notificaciones | Desde un solo equipo no se pasa de unas 20 peticiones/s. La prueba se queda por debajo del límite: mide el uso de un restaurante, **no la capacidad máxima** |
| La carta pública admite 60 peticiones/min | Queda fuera de la carga |
| Tras 3 contraseñas incorrectas el login se bloquea 5 minutos | Un solo login correcto por rol en cada corrida |
| El login entrega dos tokens: `token` para el núcleo y `jwt` para ms-analítica y ms-notificaciones. El `jwt` dura unos 10 minutos | El guion usa cada uno en su ruta. Cada corrida dura menos de 3 minutos y no necesita renovarlo |
| Cloud Run baja a 0 instancias sin uso | El arranque en frío se mide aparte |
| La VM es una e2-medium con 2 workers de Octane | Se registran CPU y memoria durante la carga |

**Aclaración del 401 de `/auth/me` (pendiente de la etapa 4):** no es un fallo. El 22/12 se comprobó que con `token` responde 200 y con `jwt` responde 401, que es lo esperado.

## 3. Métricas, definidas antes de medir

| # | Métrica | Cómo se calcula | Objetivo |
|---|---|---|---|
| M1 | Latencia p50 y p95 por servicio | Percentiles de `http_req_duration` de k6 (envío + espera + recepción, sin DNS, TCP ni TLS), vista desde Perú | p95 < 1 000 ms (umbral ámbar del panel) |
| M2 | Tasa de errores | Respuestas 5xx o sin respuesta ÷ peticiones. Los 429 se cuentan aparte | < 1 % |
| M3 | Rendimiento | Peticiones completadas ÷ segundos de la fase estable | Sin objetivo: se informa |
| M4 | Disponibilidad observada | Chequeos correctos ÷ chequeos hechos, por cada chequeo de Cloud Monitoring, con la ventana exacta | ≥ 99 % |
| M5 | Pronóstico en frío y en caliente | Tiempo total de `POST /admin/pronosticos`. Es «en frío» solo si los registros de Cloud Run muestran una instancia nueva | Frío < 30 s · caliente p95 < 3 s |
| M6 | Carga de la SPA | Tiempo al primer byte y tiempo total del HTML y de cada recurso, en CloudFront y en la VM | Sin objetivo: comparación |
| M7 | Costo del preflight CORS | Tiempo del `OPTIONS` con la conexión ya abierta, comparado con el `GET` siguiente | Sin objetivo: se informa |
| M8 | Uso de la VM | CPU y memoria máximas del Ops Agent durante la carga | CPU < 80 % · memoria < 85 % |

- Si un objetivo no se cumple, se informa tal cual. Los objetivos no se cambian después de medir.
- **Valores vistos antes de fijar los objetivos:** el 20/12, un pronóstico en frío de 13,5 s y uno en caliente de 1 s. El 22/12, unas 30 peticiones sueltas para comprobar rutas, casi todas entre 160 y 650 ms, y `GET /propietario/pronosticos` en 17,8 s (sin confirmar si fue en frío). No cuentan como resultados.

## 4. Pruebas

### T1. Carga con k6

- **Herramienta:** imagen `grafana/k6` con versión fija, en Docker y desde el equipo del grupo en Perú.
- **Guion:** `restaurantcloud/scripts/carga/carga-aurea.js`. Las contraseñas demo entran por variables de entorno y los tokens no se imprimen.
- **Escenarios:** 10, 25 y 40 usuarios concurrentes, con una pausa de 2 a 4 s entre peticiones.
- **Duración:** 15 s de subida y 2 min estables por escenario. El de 40 usuarios se repite 3 veces para ver la variación. Son 5 corridas, unos 12 minutos en total, **una tras otra**: en paralelo se alterarían entre sí y sumarían para el límite de Kong.
- **Solo lectura:** la carga no crea pedidos, cobros ni comprobantes.

| Peso | Petición | Recorrido |
|---|---|---|
| 35 % | `GET /admin/productos` | Caddy → Kong → núcleo → PostgreSQL |
| 20 % | `GET /admin/pisos` | Igual |
| 15 % | `GET /auth/me` | Igual, con la sesión en Redis |
| 10 % | `GET /public/planes` | Núcleo, sin sesión |
| 10 % | `GET /analitica/ventas/resumen` (30 días) | Kong (JWT) → ms-analítica |
| 10 % | `GET /notificaciones` | Kong (JWT) → ms-notificaciones → MongoDB |

Con 40 usuarios se esperan unas 13 peticiones/s y unas 80 por minuto en cada microservicio, por debajo de los límites.

### T2. Pronóstico en Cloud Run

- 5 muestras en frío, con al menos 20 minutos sin uso antes de cada una. Tarda unas 2 horas en segundo plano; si los registros no muestran una instancia nueva, la muestra se descarta y se repite.
- 20 muestras en caliente, seguidas.
- **Escribe datos:** crea unos 25 pronósticos en la empresa demo.

### T3. SPA: CloudFront frente a la VM

- La VM conserva la SPA, así que se mide el mismo nombre forzando la IP con `curl --resolve`, sin tocar el DNS.
- 30 cargas por origen, alternadas, anotando `X-Cache` (`Hit` o `Miss`).
- Las dos compilaciones no son idénticas (cambia el hash del `index.html`): se anotan los bytes transferidos y si la respuesta va comprimida.

### T4. Preflight CORS

30 pares `OPTIONS` + `GET` hacia una misma ruta. El navegador guarda el permiso una hora (`Access-Control-Max-Age: 3600`), así que el costo es por ruta y por hora, no por petición.

### T5. Disponibilidad

Lectura de los chequeos `Aurea API /up`, `Aurea API /api/v1/health` y `Aurea SPA en CloudFront (/)`. Existen desde el 21/12: la ventana será de unos 2 o 3 días y así se dirá.

### T6. Suites automatizadas y pruebas de humo

- Suites: núcleo (PHPUnit), web (Vitest y compilación), ms-analítica, ms-pronóstico y `rc_pronostico` (pytest), y ms-notificaciones (Vitest). Las que no comparten base de datos se corren a la vez.
- `verificar-despliegue.sh` y las cuatro pruebas de humo se corren completas en el **entorno QA local**. No se corren en producción porque crean datos y detienen servicios.
- En producción solo se comprueba desde fuera que los puertos internos estén cerrados.

## 5. Orden

| Bloque | Qué se hace | ¿Toca producción? |
|---|---|---|
| A | Escribir los guiones y hacer una corrida de prueba con 2 usuarios durante 20 s | Lectura |
| B | T3, T4 y T5 | Lectura |
| C | T1 | Carga de lectura |
| D | T2 | Crea unos 25 pronósticos demo |
| E | T6 | No |
| F | `resultados.md` con tablas y gráficos, `cierre.md`, README y escribir el P7 | No |

- **T1 no coincide con las pruebas de los testers:** la carga alteraría sus tiempos, y ellos los de la prueba. Si están en la misma red, además comparten el límite por IP.
- T2 tampoco coincide con la prueba A-08 (Predicción).
- **Parada:** se corta la carga si los 5xx superan el 5 % o si `/up` deja de responder.

## 6. Evidencias

En `etapa-6-pruebas-tecnicas/evidencias/`: resumen JSON de k6 por corrida, CSV de T2, T3 y T4, salida de los chequeos y resumen de cada suite. Sin tokens ni contraseñas.

| Captura (la toma el grupo) | Qué debe verse |
|---|---|
| `captura-pru-01-k6-resumen.png` | Terminal con el resumen de la corrida de 40 usuarios |
| `captura-pru-02-panel-durante-carga.png` | Panel «Áurea · Operación» con el pico de tráfico |
| `captura-pru-03-cloud-run-latencia.png` | Métricas de `rc-pronostico` durante T2 |

## 7. Costo

Prácticamente cero: unas miles de peticiones pequeñas y pocos minutos de Cloud Run. No se crean recursos.

## 8. Qué no se podrá afirmar

- Ni la capacidad máxima ni el punto de saturación.
- Que los resultados valgan para otras redes: se mide desde un solo equipo y una conexión en Perú.
- Una disponibilidad mensual: la ventana es de pocos días.
- Un arranque en frío con precisión estadística: son 5 muestras, y se informan todas.

## 9. Decisiones que se piden

| # | Decisión | Propuesta |
|---|---|---|
| D1 | Subir el límite de Kong para buscar la saturación | **No:** cambia producción a dos días de la entrega y la guía pide carga básica |
| D2 | Crear unos 25 pronósticos en la empresa demo | **Sí** |
| D3 | Pruebas de humo solo en QA local | **Sí** |
| D4 | Corregir antes de medir el hallazgo S1 (sección 10) | **Sí:** así se mide la versión final de la API |

## 10. Hallazgos al preparar el plan (22/12)

**Estado al 22/12:** S1 y S2 corregidos en el código y con pruebas (`SeleccionCuentaTest`, `ProductoSinSedeTest`). Publicados en producción a las 08:22 UTC con la imagen `api:v3.0.3-68462b4` (`ETIQUETA_API` en el `.env` de la VM). Las 18 comprobaciones pasan: [publicacion-api-v3.0.3-2026-12-22.txt](evidencias/publicacion-api-v3.0.3-2026-12-22.txt).

**Corte al publicar:** la API respondió 502 durante unos 75 segundos (08:22:18 a 08:23:33 UTC). Al recrearse, el contenedor `api` cambió de dirección interna y Kong siguió usando la anterior. Se resolvió con `kong reload`. El corte cuenta en la disponibilidad observada (T5) y no se descarta.

**Procedimiento para publicar o revertir la API** (lo usará la etapa 7):

1. Cambiar `ETIQUETA_API` en el `.env`. **No quitarla para revertir:** se usaría `ETIQUETA` (`v3.0.0`), que reabre el fallo S1 (ver [operacion.md](../etapa-7-operacion-cierre/operacion.md), sección 3).
2. `docker compose -f docker-compose.prod.yml -f docker-compose.registro.yml -f docker-compose.nube.yml up -d --no-build --no-deps api queue scheduler`
3. En cuanto `api` esté sana, `docker exec restaurantcloud-kong-1 kong reload`.
4. Comprobar `https://api.aurea.it.com/up` **desde fuera**: que el contenedor esté sano no basta.

Copia previa del `.env` y del compose en la VM: `~/respaldo-api-v303`.

| # | Hallazgo | Gravedad | Propuesta |
|---|---|---|---|
| S1 | `POST /auth/seleccionar-cuenta` abre una sesión con solo el `usuario_id`. El login emite un `temp_token` y la web lo envía, pero la API no lo comprueba: quien conozca el identificador de un usuario puede entrar como él sin contraseña. Visto en el código (`AuthController::seleccionarCuenta`), **sin probarlo en producción** | **Alta** | Exigir el `temp_token`, comprobar que la cuenta esté entre las autorizadas y borrarlo tras usarlo, con pruebas. Requiere publicar una imagen nueva de la API |
| S2 | `GET /admin/productos` responde 500 a un propietario sin sede elegida | Baja | Responder 422 `ERR_LOCAL_REQUERIDO`, como hace pronósticos. Puede ir en la misma imagen |
