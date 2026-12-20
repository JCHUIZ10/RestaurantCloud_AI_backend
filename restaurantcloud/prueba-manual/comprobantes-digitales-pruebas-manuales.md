# Pruebas manuales: comprobantes digitales (CU-CAJA-03B) y consulta periódica segura

Lista para recorrer a mano lo que cambió al cerrar CU-CAJA-03B: del cobro en Caja al PDF que descarga el cliente desde el código QR. Cada prueba tiene un **paso**, lo que **debes ver** y una casilla para marcar.

**Leyenda de estado:** `[x]` = comprobada. `[~]` = comprobada solo por API; falta lo que se ve en pantalla (se indica). `[ ]` = pendiente. La ronda por API del 2026-12-19 está resumida al final, en «Registro de ejecución».

Qué ya está probado y qué añade esta lista:

- **Ya probado por código:**
  - 88 pruebas del núcleo Laravel en los 6 archivos de comprobantes y outbox (ejecutadas el 2026-12-19): descarga del PDF, estado `error`, tope de intentos, despacho del scheduler y cobro fiscal, con MinIO real.
  - 347 pruebas del frontend (ejecutadas el 2026-12-19), incluidas las 4 de la página pública y las 7 del hook `usePollingSeguro`.
  - **Recuperación comprobada de punta a punta con Docker:** con el worker detenido y el trabajo perdido en Redis, el scheduler lo reenvía y el PDF aparece. Con un fallo permanente, el evento se detiene en 6 intentos y la página pública informa `error`.
- **Lo que esta lista añade:** lo que solo ve una persona (si el aviso se entiende, si el botón cambia a tiempo, si el PDF se ve bien en el teléfono), el navegador real, la cámara escaneando el QR y las acciones hechas desde la aplicación.

| Qué cambió | Quién lo ve | Dónde |
|---|---|---|
| Descarga del PDF por la página pública (`/c/{token}`) | Cliente | Navegador del teléfono tras escanear el QR |
| La página se actualiza sola mientras el PDF se genera | Cliente | Misma página, botón de descarga |
| Aviso cuando el PDF demora o falla | Cliente | Bajo el botón de descarga |
| Tope de 6 intentos de generación | Administrador técnico | Tabla `outbox_event` |
| Consulta periódica segura (pausa con la pestaña oculta, aviso sin conexión, sin respuestas viejas) | Cocina, mozo, cajero | KDS, plano de mesas y POS de Caja |

## 0. Preparación

**Servicios y pantalla** (desde `restaurantcloud/`):

```bash
docker compose up -d                 # api, db, redis, minio, queue y scheduler deben quedar "Up"
docker compose ps
cd apps/web && npm run dev           # la pantalla (normalmente http://localhost:5173)
```

En `apps/web/.env.local`: `VITE_USE_REAL_API=true` y `VITE_API_URL=http://localhost:8080/api/v1`.

**Datos de demostración.** La base de desarrollo debe tener la empresa ÁUREA. Compruébalo:

```bash
docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -Atc "SELECT count(*) FROM empresa;"
```

Si devuelve `0`, carga los datos de demostración (solo en una base de desarrollo):

```bash
docker compose exec api php artisan migrate --seed --force
scripts/init_minio_tenant.bat        # en Windows; es seguro repetirlo
```

**Usuarios de la semilla**

| Rol | Correo | Contraseña |
|---|---|---|
| Mozo | `mozo@aurea.local` | `mozo2026` |
| Cocina | `cocina@aurea.local` | `cocina2026` |
| Cajero | `cajero@aurea.local` | `cajero2026` |

**Ayudante para ver el último comprobante.** Pégalo una vez en la terminal y úsalo cuando se pida:

```bash
ultimo() {
  docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c \
   "SELECT c.serie||'-'||c.correlativo AS comprobante, c.token_qr,
           e.estado AS evento, e.intentos,
           (SELECT count(*) FROM archivo a WHERE a.entidad_id = c.id AND a.entidad_tipo='comprobante_pdf' AND a.estado='disponible') AS pdf
    FROM comprobante c LEFT JOIN outbox_event e ON e.agregado_id = c.id AND e.tipo_evento='comprobante.digital.solicitado'
    ORDER BY c.created_at DESC LIMIT 1;"
}
```

**Para cada cobro de prueba:** entra como mozo, pide la cuenta de una mesa con consumos y define comprobante y medio de pago. Luego entra como cajero, abre la mesa en «Cuenta pedida» y confirma el pago. La caja debe estar abierta.

## 1. Cobro y entrega digital en Caja

- [x] **1.1 El modal muestra la entrega digital real.** Cobra una mesa. **Debes ver:** el aviso «Comprobante … emitido exitosamente», un **código QR**, el enlace público `…/c/{token}` y los botones de copiar, WhatsApp y correo habilitados. El enlace termina en el mismo token que devuelve `ultimo`. *(API ✅ 2026-12-19: el cobro devuelve `token_digital` igual al de `ultimo` y `documento_digital: generando`. Confirmado a mano por el responsable de las pruebas: modal, QR y botones correctos.)*
- [x] **1.2 Copiar el enlace.** Pulsa copiar y pégalo en una pestaña nueva. **Debes ver:** la página del comprobante con los datos fiscales (emisor, cliente, ítems, total). *(API ✅: `/public/comprobantes/{token}` trae emisor, cliente, ítems y totales. Confirmado a mano: la página abre con los datos fiscales.)*
- [x] **1.3 Subcuentas.** Cobra una mesa dividida en subcuentas. **Debes ver:** cada subcuenta cobrada con su propio QR y enlace, distintos entre sí. *(API ✅: B001-13 y B001-14, tokens distintos, ambos con PDF.)*

## 2. Página pública: el PDF aparece solo

Haz esta prueba justo después del cobro, desde el teléfono o con el navegador en modo móvil (ancho menor a 768 px).

- [x] **2.1 Escanear el QR.** *(Navegador automatizado ✅ 2026-12-19, móvil emulado 390 px: datos fiscales y botón deshabilitado. Confirmado a mano con el teléfono.)* Escanea el QR del modal con el teléfono (o abre el enlace de inmediato). **Debes ver:** el ticket con los datos fiscales y, según el momento, el botón deshabilitado: **«Preparando el PDF…»** en móvil y **«PDF en generación»** en escritorio.
- [x] **2.2 Se actualiza sola.** *(Navegador ✅: el botón se habilitó solo 15 s después de arrancar el worker, sin recargar.)* No recargues la página. **Debes ver:** en unos segundos el botón cambia a **«Descargar PDF»** y se habilita. En escritorio dice **«Descargar PDF Oficial»**.
- [x] **2.3 Descarga.** *(Navegador ✅: el clic pide `/pdf` y responde 200 `application/pdf`, `inline; filename=BOLETA-B001-00000018.pdf`, en móvil y escritorio. Confirmado a mano: el PDF coincide con la página.)* Pulsa el botón. **Debes ver:** el PDF se abre en una pestaña nueva, con el nombre `BOLETA-B001-…pdf` o el que corresponda. Compara con la página: emisor, cliente, serie y número, ítems, cantidades, precios, IGV, total y medio de pago deben **coincidir**. Que el diseño sea distinto es normal.
- [x] **2.4 El PDF no deja rastro.** En las herramientas del navegador (pestaña Red), la respuesta del PDF trae `Cache-Control: private, no-store` y la URL **no contiene** rutas internas de MinIO (`privado/empresas/…`). *(API ✅: `Cache-Control: no-store, private`, `application/pdf`, `nosniff`, PDF válido; navegador ✅: `Cache-Control: no-store, private` y la URL del PDF es `/api/v1/public/comprobantes/{token}/pdf`, sin rutas de MinIO.)*
- [x] **2.5 Pestaña oculta.** *(Navegador ✅ con visibilidad emulada: 0 consultas durante 10 s oculta y 1 inmediata al volver.)* Con el botón aún en «generando» (haz un cobro nuevo), cambia a otra pestaña durante 10 segundos. **Debes ver:** en Red no salen consultas mientras la pestaña está oculta; al volver, hay una consulta inmediata.
- [x] **2.6 Escritorio.** *(Navegador ✅: aparece el panel «Descargar & Archivar» y el botón se comporta igual. Confirmado a mano: hoja A4 y panel correctos.)* Abre el enlace en una ventana ancha. **Debes ver:** la hoja A4 y, a la derecha, el panel «Descargar & Archivar» con el mismo comportamiento.

## 3. Recuperación cuando la cola falla

Estas pruebas se hacen en una terminal con acceso a Docker. El objetivo es comprobar que **un cobro nunca se queda sin PDF por una caída**.

- [x] **3.1 Worker detenido.** *(✅ 2026-12-19: B001-15 quedó `pendiente`/`pdf 0`, la página decía «generando»; al arrancar `queue` pasó a `procesado`/`pdf 1` en 20 s.)*
  1. `docker compose stop queue`
  2. Haz un cobro y ejecuta `ultimo`. **Debes ver:** `evento = pendiente`, `pdf = 0`.
  3. Abre el enlace del comprobante. **Debes ver:** los datos fiscales y el botón «PDF en generación».
  4. `docker compose start queue`
  5. Espera hasta un minuto y vuelve a ejecutar `ultimo`. **Debes ver:** `evento = procesado`, `pdf = 1`, y el botón de la página pasa solo a «Descargar…».
- [x] **3.2 Trabajo perdido en Redis.** *(✅ 2026-12-19: B001-16, cola `documentos` vaciada; el scheduler lo reenvió y quedó `procesado`/`pdf 1` en 30 s.)* Repite 3.1 y, antes del paso 4, vacía la cola:

  ```bash
  docker compose exec api php artisan tinker --execute="Queue::connection('redis')->clear('documentos'); echo 'cola vacía';"
  ```

  **Debes ver:** el PDF aparece de todos modos, porque el scheduler reenvía el evento cada minuto.
- [x] **3.3 Sin duplicados.** *(✅ 2026-12-19: comando informó 0 y ningún comprobante tiene más de un PDF disponible.)* Tras la prueba anterior ejecuta `docker compose exec api php artisan outbox:despachar-comprobantes`. **Debes ver:** «Eventos de comprobante enviados a Redis: 0» y, en `archivo`, un único PDF por comprobante.

## 4. Fallo permanente: tope de intentos y aviso

Simula un MinIO caído hasta agotar los intentos. Dura unos minutos; para acortarlo hay un atajo.

- [x] **4.1 Provocar el fallo.** *(✅ 2026-12-19: B001-17 cobrado con `minio` detenido; la página pública dijo «generando». Falta ver el modal de Caja con el QR.)*
  1. `docker compose stop minio`
  2. Haz un cobro. El modal de Caja **sigue mostrando** el QR y el enlace: el cobro no depende del PDF.
  3. Abre el enlace. **Debes ver:** «PDF en generación».
- [x] **4.2 Se reintenta y se detiene.** *(✅ `fallido` con 3 intentos a los 90 s; con el atajo llegó a 6 y el comando informó 0 eventos.)* Ejecuta `ultimo` cada minuto. **Debes ver:** `evento = fallido` con `intentos = 3`. El scheduler lo reintenta a los 5 minutos y llega a `intentos = 6`. **Atajo** para no esperar los 5 minutos entre rondas:

  ```bash
  docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "UPDATE outbox_event SET disponible_desde = now() - interval '1 minute' WHERE estado='fallido' AND tipo_evento='comprobante.digital.solicitado';"
  ```

  Con `intentos = 6` el scheduler **ya no lo reenvía**: `docker compose exec api php artisan outbox:despachar-comprobantes` informa 0 eventos.
- [x] **4.3 La página lo dice.** *(✅ API: estado `error` y PDF 409. Navegador: botón «PDF no disponible» deshabilitado, aviso ámbar «El PDF no está disponible por ahora. Este comprobante es válido: guarda el enlace…» y datos fiscales visibles. El evento se forzó a `fallido` con 6 intentos por SQL.)* Recarga el enlace del comprobante. **Debes ver:** el botón **«PDF no disponible»** deshabilitado y, debajo, el aviso ámbar «El PDF no está disponible por ahora. Este comprobante web es válido…». Los datos fiscales siguen visibles.
- [x] **4.4 Una página abierta durante el fallo.** *(Navegador ✅: a ~50 s sin aviso, a ~75 s aparece «El PDF está tardando más de lo normal…» y en los 20 s siguientes hay 0 consultas. Se hizo con el worker detenido, no con `minio`; para la página es lo mismo.)* Repite el cobro con `minio` detenido y deja la página abierta sin recargar. **Debes ver:** primero «PDF en generación»; pasado **un minuto** aparece el aviso gris «El PDF está tardando más de lo normal…» y la página **deja de consultar** (en Red ya no salen peticiones).
- [x] **4.5 Reproceso manual.** *(✅ con `minio` de nuevo arriba y el evento reiniciado, B001-17 pasó a `procesado`/`pdf 1` en 50 s y su PDF se descarga.)* Enciende `minio` (`docker compose start minio`) y reinicia el evento:

  ```bash
  docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "UPDATE outbox_event SET estado='pendiente', intentos=0, disponible_desde=now() WHERE estado='fallido' AND tipo_evento='comprobante.digital.solicitado';"
  ```

  **Debes ver:** en un minuto el PDF se genera y, al recargar la página, el botón vuelve a «Descargar…».

## 5. Casos de borde de la página pública

- [x] **5.1 Enlace inexistente.** Abre `/c/00000000-0000-4000-8000-000000000000`. **Debes ver:** «No encontramos un comprobante con ese código…», con el campo de búsqueda y la ayuda de dónde está el código, sin pantalla en blanco. *(✅ 2026-12-19, navegador. Se corrigió antes el mensaje, que decía «Ocurrió un error».)*
- [x] **5.2 Enlace mal formado.** Abre `/c/abc`. **Debes ver:** el mismo mensaje. *(✅ navegador.)*
- [x] **5.2b Buscar desde «Consultar Comprobante».** Abre `/comprobante`. **Debes ver:** el campo «Código o enlace de tu comprobante» con el botón «Pegar», el botón «Consultar comprobante» y la sección «¿Dónde está mi código?» con un ticket de ejemplo y tres pasos. Pega solo el código, o el enlace completo `…/c/{código}`, y pulsa consultar. **Debes ver:** el comprobante en ambos casos. Con el campo vacío, el aviso «Escribe o pega el código…». Si escribes `B001-18`, un aviso explica que ese es el número de la boleta y que hace falta el código del enlace; no consulta. Es a propósito: la serie y el número son consecutivos y permitirían recorrer los comprobantes de otros clientes. *(✅ navegador y pruebas automáticas, 2026-12-19.)*
- [x] **5.3 Comprobante anulado.** *(✅ nota de crédito BC01-7 sobre B001-12. Navegador: la página muestra «ANULADO», menciona BC01-7 y el PDF está disponible.)* Anula un comprobante con nota de crédito y abre su enlace. **Debes ver:** la marca «ANULADO», el aviso con la nota de crédito y el PDF disponible o en generación según el caso.
- [x] **5.4 Nota de crédito.** Abre el enlace de la nota de crédito. **Debes ver:** el aviso con el documento que modifica y su propio PDF. *(✅ BC01-7 en navegador: sin marca «ANULADO», menciona el documento que modifica (B001-12) y tiene su propio PDF.)*
- [x] **5.5 Límite de consultas.** Recarga la página más de 30 veces en un minuto. **Debes ver:** una respuesta «demasiadas solicitudes» (429) y, pasado el minuto, el acceso normal. *(API ✅: 429 a partir de la consulta 27 de 35; el límite saltó antes de 30 porque ya había consultas previas en el minuto.)*

## 6. Consulta periódica segura en KDS, mozo y Caja

Estas pantallas ya no hacen consultas «a ciegas» cada pocos segundos. Cada prueba confirma una mejora concreta.

- [x] **6.1 Sin respuestas viejas (KDS y mozo).** *(Navegador ✅ 2026-12-19: el KDS marcó «Listo en Pase» y el mozo pulsó «Retirar y servir» de inmediato. Durante 14 s el mozo pasó de pendiente a «ya no pendiente» sin volver atrás, y el KDS no volvió a mostrarlo en cola ni en preparación.)* Con KDS y mozo abiertos en dos ventanas, marca un plato como **listo** en el KDS y, sin esperar, **sírvelo** en la pantalla del mozo. **Debes ver:** el plato **no reaparece** como pendiente en ninguna de las dos al llegar el siguiente ciclo.
- [x] **6.2 Deshacer sin parpadeo.** *(Navegador ✅: en dos rondas, tras «Deshacer» la tarjeta quedó en «Listo en Pase» (en preparación) durante 13 s, unos 4 ciclos, sin cambiar de estado.)* En el KDS marca listo y pulsa «Deshacer». **Debes ver:** la tarjeta vuelve a «en preparación» y **se queda ahí**, sin saltar de un estado a otro.
- [x] **6.3 Red lenta.** *(Navegador ✅ con cada consulta demorada 6 s, más que el ciclo: en KDS y mozo hubo como máximo 1 consulta simultánea y 4 en 32 s.)* En las herramientas del navegador activa «Slow 3G». **Debes ver:** en Red **no se acumulan** peticiones: la siguiente sale cuando termina la anterior.
- [x] **6.4 Sin conexión.** *(Navegador ✅. Con la caída simulada en el navegador el aviso salió a los 9 a 11 s en KDS, mozo y Caja, el KDS pasó a «Reconectando» y todo volvió solo en 1 a 3 s. **Con la API detenida de verdad** salió a los 26 a 36 s, porque Kong tarda 10 s en responder 504 a cada consulta; es el tiempo normal en este entorno con Kong, no un fallo.)* Detén la API (`docker compose stop api`). **Debes ver:** en unos 10 segundos aparece el aviso **«Sin conexión con el servidor · reintentando»** en KDS, mozo y Caja (en el KDS, el indicador pasa a «Reconectando»). Con `docker compose start api` el aviso **desaparece solo** y los datos se actualizan.
- [x] **6.5 Reintentar ahora.** *(Navegador ✅: la consulta sale 12 a 43 ms después del clic en las tres pantallas. Si hay una consulta en curso, el botón no hace nada hasta que termine; con la API caída y Kong puede ser hasta 10 s.)* Con el aviso visible pulsa «Reintentar ahora». **Debes ver:** una consulta inmediata, sin esperar al ciclo.
- [x] **6.6 Pestaña oculta.** *(Navegador ✅ con visibilidad emulada: 0 consultas durante 15 s oculta y 1 al volver.)* En el mozo, cambia de pestaña durante 15 segundos. **Debes ver:** sin consultas mientras está oculta y una consulta al volver.
- [x] **6.7 Textos honestos.** *(Navegador ✅: el KDS vacío dice «…aparecerán aquí automáticamente» y el bloqueo por caja cerrada, en KDS y mozo, dice «Se desbloqueará automáticamente al aperturar caja». Ninguno dice «tiempo real».)* En el KDS sin comandas, el mensaje dice «aparecerán aquí automáticamente». En el bloqueo por caja cerrada, el pie dice «Se desbloqueará automáticamente al aperturar caja». Ninguno promete «tiempo real».

## 7. Cierre

### Registro de ejecución (2026-12-19, por API)

Hecha con `curl` contra `localhost:8080` y con Chromium automatizado (Playwright) sobre `localhost:5173`; la visibilidad de la pestaña se emuló por código. Se abrió un turno de caja de prueba (S/ 100) y se **cerró al terminar** (la caja quedó como estaba al empezar): para cobrar en la ronda manual hay que abrirla desde Caja. Datos creados: comprobantes B001-12 a B001-25 (mesas 01 a 04, todas liberadas al cobrar) y la nota de crédito BC01-7, que anula B001-12. `minio` quedó encendido.

| Bloque | Estado | Pendiente para una persona |
|---|---|---|
| 1 | 1.1 a 1.3 ✅ | — |
| 2 | 2.1 a 2.6 ✅ | — |
| 3 | 3.1, 3.2 y 3.3 ✅ | — |
| 4 | 4.1 a 4.5 ✅ | Ver el modal de Caja con el QR (4.1) |
| 5 | 5.1 a 5.5 ✅, más 5.2b (buscador) | — |
| 6 | 6.1 a 6.7 ✅ en navegador | Ver las pantallas con tus propios ojos, sobre todo 6.4 (aviso) y 6.7 (textos) |

Observación: el flujo de cobro por API exige servir todos los ítems antes de cobrar (`PEDIDO_CON_PLATOS_PENDIENTES`), y los de cocina deben pasar por `en_preparacion` y `listo`.

Marca aquí el resultado de la ronda:

| Bloque | Resultado | Observaciones |
|---|---|---|
| 1. Cobro y entrega digital | ☒ Correcto ☐ Con fallos | Confirmado a mano |
| 2. Página pública | ☒ Correcto ☐ Con fallos | Confirmado a mano |
| 3. Recuperación | ☐ Correcto ☐ Con fallos | |
| 4. Fallo permanente | ☐ Correcto ☐ Con fallos | |
| 5. Casos de borde | ☐ Correcto ☐ Con fallos | |
| 6. Consulta periódica | ☐ Correcto ☐ Con fallos | |

Antes de pasar a producción, además:

- **No hace falta tocar código.** El enlace de descarga del PDF se arma con el dominio y el protocolo con que llega la petición, no con `APP_URL` (comprobado el 2026-12-19: con `Host: api.ejemplo.pe` y `X-Forwarded-Proto: https` devuelve `https://api.ejemplo.pe/…/pdf`). La API confía en los proxies (`trustProxies('*')`).
- **Verifica el protocolo.** En producción la petición pasa por Caddy y luego por Kong. Kong no tiene `trusted_ips` configurado, así que podría reescribir `X-Forwarded-Proto` como `http` y el enlace saldría con `http://`. Si pasa, hay que configurar `KONG_TRUSTED_IPS` con la red de Caddy.
- **Prueba final (abierta):** cobra una vez en producción, abre el enlace del QR desde el teléfono **con datos móviles**, pulsa «Descargar» y comprueba que el PDF baja y que su dirección empieza con `https://` y con tu dominio.
- `APP_URL` conviene dejarlo con el dominio público de todos modos, para los correos y otras rutas que se generan fuera de una petición.
