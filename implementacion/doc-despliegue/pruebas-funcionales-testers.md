# Pruebas funcionales en producción — guía para el equipo de pruebas

**Sistema:** Áurea (RestaurantCloud AI) · **Fecha:** 21/12/2026 · **Entrega del curso:** 24/12/2026
**Para:** dos personas del equipo de pruebas (Tester A y Tester B), solo con navegador y correo propio. No hace falta acceso a la base de datos, a la VM ni a las consolas de nube.

---

## 0. Antes de empezar (los dos)

### Direcciones

| Qué | URL |
|---|---|
| Aplicación (la usan los clientes) | `https://app.aurea.it.com` |
| API (no se abre a mano; la usa la aplicación) | `https://api.aurea.it.com` |

La aplicación se sirve desde **AWS** (CloudFront) y la API desde **Google Cloud**. Buena parte de estas pruebas comprueba justamente que las dos partes se hablen bien.

### Correo: usa SIEMPRE el tuyo

- Donde la guía dice `<tu-correo>`, escribe **tu propio correo** (uno al que puedas entrar ahora). **No uses el correo de otro integrante** ni el del dueño de la cuenta de nube.
- **Truco para tener varias cuentas con un solo Gmail:** Gmail ignora lo que va después de un `+`. Así, `tunombre+prop@gmail.com`, `tunombre+admin@gmail.com` y `tunombre+mozo@gmail.com` llegan todos a `tunombre@gmail.com`, pero para el sistema son cuentas distintas.
- Las cuentas demo terminan en `@aurea.local`: **ese dominio no recibe correos**. Por eso las pruebas de correo se hacen con cuentas nuevas creadas con tu correo, no con las demo.
- **Si en alguna prueba cambias un correo temporalmente** (por ejemplo, en el registro), anótalo en tu hoja de resultados y, al terminar, vuélvelo a dejar como estaba o desactiva la cuenta de prueba (sección 4).

### Cuentas demo (empresa «Restaurante ÁUREA S.A.C.»)

| Rol | Correo | Contraseña |
|---|---|---|
| Propietario | `propietario@aurea.local` | `propietario2026` |
| Administrador del local | `admin@aurea.local` | `admin-local2026` |
| Mozo | `mozo@aurea.local` | `mozo2026` |
| Cocina | `cocina@aurea.local` | `cocina2026` |
| Cajero | `cajero@aurea.local` | `cajero2026` |

- Son cuentas públicas de demostración: **no cambies sus contraseñas** (las usa todo el grupo).
- La del propietario está comprobada en producción. Si alguna de las otras no entra, **no es necesariamente un fallo**: créala desde el propietario o el administrador en *Personal* (prueba B-01) y anótalo.

### Herramientas del navegador

Usa Chrome o Edge. Abre las herramientas de desarrollo con **F12** y deja visibles dos pestañas:
- **Consola:** no debe haber errores en rojo, en especial ninguno que diga `CORS` o `blocked by CORS policy`.
- **Red (Network):** las peticiones a `api.aurea.it.com` deben responder 2xx. Si ves 4xx o 5xx, anota la ruta, el código y la hora.

### Cómo registrar cada prueba

Copia esta tabla en tu hoja y llena una fila por prueba:

| ID | Resultado (OK / Falla / Bloqueada) | Hora | Navegador | Qué pasó (si falla) | Captura |
|---|---|---|---|---|---|

- **Falla:** el sistema hace algo distinto de lo esperado. Adjunta captura de la pantalla y de la pestaña Red.
- **Bloqueada:** no se pudo probar por algo externo (por ejemplo, no llegó un correo que depende de otra prueba).
- **No pegues contraseñas, códigos de verificación ni tokens** en el informe ni en el chat del grupo.

---

## 1. Reparto

| | Tester A — **Cuentas, correo y administración** | Tester B — **Operación del restaurante** |
|---|---|---|
| Rol principal | Propietario y administrador | Mozo, cocina, cajero |
| Necesita correo | **Sí** (registro, códigos, invitaciones) | Solo en B-01 (opcional) |
| Tiempo estimado | 1,5 a 2 horas | 1,5 a 2 horas |
| Orden | A-01 → A-08 | B-01 → B-09 |

Las pruebas comunes C-01 a C-03 (sección 3) las hace **cada uno** al principio, en su propio equipo.

**Coordinación:** A-04 (bloqueo por intentos fallidos) bloquea un correo durante unos minutos. Hazla **solo con una cuenta creada por ti**, nunca con una cuenta demo, para no bloquear a tu compañero.

---

## 2. Tester A — Cuentas, correo y administración

### A-01. Registro de una empresa nueva con pago de prueba (flujo completo)

**Objetivo:** el alta de un cliente nuevo funciona de punta a punta: datos, verificación por correo y pago.

1. Abre `https://app.aurea.it.com/registro` (o el enlace de registro desde la portada).
2. **Paso 1:** elige un plan.
3. **Paso 2:** completa los datos de la empresa y del propietario. En el correo pon `<tu-correo>` (por ejemplo `tunombre+prop@gmail.com`). Crea una contraseña que cumpla los requisitos que muestra la pantalla y **guárdala tú**. Marca la casilla de consentimiento de datos personales.
4. **Paso 3:** revisa tu bandeja (y la carpeta de spam). Debe llegar un **código de verificación**; escríbelo.
   - *Prueba extra:* antes de escribir el código, usa la opción para **modificar el correo** y pon otro alias tuyo (`tunombre+prop2@gmail.com`). Debe llegar un código nuevo al correo nuevo. Anota cuál quedó como correo final.
5. **Paso 4:** paga con la **tarjeta de prueba de Stripe** (no se cobra dinero real):
   - Número `4242 4242 4242 4242`
   - Fecha: cualquiera en el futuro (por ejemplo `12/30`)
   - CVC: cualquiera de 3 cifras (por ejemplo `123`)
   - Código postal, si lo pide: cualquiera.
6. **Paso 5:** debe aparecer la pantalla de registro exitoso.

**Esperado:** cada paso avanza sin errores; el código llega en pocos minutos; el pago se acepta; al final puedes entrar con tu correo y tu contraseña al panel del propietario.
**Anota:** el **nombre de la empresa** que creaste y el correo final (sin la contraseña). El grupo la limpiará después.
**Además:** prueba con la tarjeta `4000 0000 0000 0002` en otro registro (opcional). Debe **rechazarse** con un mensaje claro, sin crear la suscripción.

### A-02. Inicio y cierre de sesión del propietario

1. Entra con la cuenta que creaste en A-01.
2. Recarga la página con **F5** en el panel.
3. Cierra sesión y vuelve a entrar con `propietario@aurea.local`.

**Esperado:** tras F5 sigues dentro (no te devuelve al login); el cierre de sesión te saca y las páginas internas ya no se abren sin volver a entrar. Si tras F5 te expulsa, anótalo con la petición que falla en la pestaña Red (hay un aviso previo sobre la ruta `/auth/me`).

### A-03. Recuperar la contraseña

**Usa la cuenta de A-01 (con `<tu-correo>`), no una demo.**

1. Cierra sesión. En el login entra a **¿Olvidaste tu contraseña?** (`/recuperar-password`).
2. Escribe `<tu-correo>` de A-01.
3. Revisa tu bandeja: debe llegar un **código de 6 dígitos**.
4. Escribe el código y define una contraseña nueva.
5. Revisa otra vez la bandeja: debe llegar un aviso de **contraseña actualizada**.
6. Entra con la contraseña nueva. Comprueba que la antigua ya **no** sirve.

**Casos de error (en el mismo flujo):**
- Un código equivocado debe rechazarse con un mensaje, sin dejarte avanzar.
- Si pides el código con un correo que no existe, la pantalla **no debe revelar** si el correo está registrado o no (es lo correcto por seguridad).

### A-04. Bloqueo por intentos fallidos

**Solo con la cuenta que creaste en A-01.**

1. Cierra sesión. Intenta entrar con una contraseña equivocada **4 o 5 veces seguidas**.

**Esperado:** tras unos pocos intentos fallidos aparece un mensaje de **demasiados intentos** y deja de aceptar intentos por un tiempo, incluso con la contraseña correcta. Espera unos minutos y vuelve a entrar con la contraseña correcta: debe funcionar.
**Anota:** cuántos intentos fueron necesarios para el bloqueo y cuánto duró.

### A-05. Invitar a un administrador de local (correo de activación)

1. Entra como el propietario de A-01 (tu empresa).
2. Ve a **Administradores** e invita a uno nuevo con un alias tuyo: `tunombre+admin@gmail.com`.
3. Revisa tu bandeja: debe llegar un correo de **activación de cuenta**.
4. Abre el enlace del correo (debe llevarte a `https://app.aurea.it.com/activar-cuenta?...`), define la contraseña y entra.
5. Vuelve a la cuenta del propietario y usa **reenviar invitación** con otro administrador pendiente (opcional).

**Esperado:** el correo llega; el enlace abre la aplicación en `app.aurea.it.com` (no en otra dirección); la cuenta queda activa y entra al panel de administrador.

### A-06. Suscripción y plan

1. Como propietario de A-01, entra a **Suscripción**.
2. Revisa que el plan y el estado coinciden con lo que pagaste en A-01.
3. Entra a **Cambiar plan** y revisa las opciones. **No confirmes** un cambio salvo que el grupo lo pida.

**Esperado:** muestra el plan elegido y el estado activo, sin errores.

### A-07. Aislamiento entre empresas

**Objetivo:** una empresa no ve datos de otra.

1. Como propietario de **tu empresa (A-01)**, revisa *Carta*, *Personal*, *Comprobantes* y los reportes.
2. Cierra sesión y entra como `propietario@aurea.local` (empresa demo).

**Esperado:** en tu empresa no aparece **nada** de la empresa demo (ni platos, ni personal, ni ventas), y al revés. Si ves un solo dato ajeno, es una **falla grave**: captura y avisa de inmediato.

### A-08. Panel del propietario y predicción (IA)

1. Como `propietario@aurea.local`, abre el **Dashboard** y los **Reportes** (ventas, cierres Z).
2. Abre **Predicción** y genera o consulta una predicción de demanda.

**Esperado:** los gráficos y tablas cargan con datos; la predicción responde (la primera vez puede tardar algunos segundos más, porque el servicio de IA arranca bajo demanda). Anota el tiempo aproximado de la primera respuesta y de la segunda.

---

## 3. Pruebas comunes (los dos, al inicio)

### C-01. La aplicación carga desde AWS y con HTTPS

1. Abre `https://app.aurea.it.com` con la pestaña Red abierta.
2. Mira el candado del navegador y haz clic en la primera petición (`app.aurea.it.com`), sección *Response Headers*.

**Esperado:** candado sin advertencias; en las cabeceras aparecen `x-cache` (con `cloudfront`) y `via` (con `CloudFront`), y también `strict-transport-security` y `x-frame-options: DENY`.

### C-02. Rutas directas y recarga

1. Escribe a mano `https://app.aurea.it.com/login` y luego una ruta que no existe, por ejemplo `https://app.aurea.it.com/esto-no-existe`.
2. Dentro de cualquier panel, pulsa F5.

**Esperado:** `/login` abre el login; la ruta inexistente muestra la aplicación (su propia página de «no encontrado» o la portada), **nunca** un error de Amazon (`AccessDenied` o XML).

### C-03. Comunicación con la API (CORS)

1. Entra con cualquier cuenta y navega por dos o tres pantallas.
2. Revisa la Consola y la pestaña Red.

**Esperado:** las peticiones van a `https://api.aurea.it.com/api/v1/...` y responden 2xx; en la Consola **no** hay errores de `CORS`.

---

## 4. Tester B — Operación del restaurante

Trabaja en la **empresa demo**. Lo que crees (pedidos, cobros) queda en sus datos, y está bien: es una empresa de demostración.

### B-01. Personal: crear un mozo de prueba

1. Entra como `admin@aurea.local` (o `propietario@aurea.local`) y ve a **Personal**.
2. Crea un mozo con un alias tuyo (`tunombre+mozo@gmail.com`).
3. El sistema muestra una **contraseña temporal** en pantalla: cópiala en un lugar privado (no en el informe).
4. En otra ventana privada, entra con ese mozo y la contraseña temporal.

**Esperado:** el mozo se crea y puede entrar. Al terminar todas tus pruebas, **desactiva este mozo** (sección 5).
**Nota:** el correo del personal no se puede editar después de creado; por eso se crea uno nuevo con tu correo en lugar de cambiar el de una cuenta demo.

### B-02. Mozo: tomar un pedido

1. Entra como `mozo@aurea.local` (o el mozo de B-01).
2. Abre el plano de **Mesas**, elige una mesa libre y abre una **comanda**.
3. Agrega 2 o 3 platos y envíalos a cocina.

**Esperado:** la mesa cambia a ocupada; la comanda se guarda sin errores.

### B-03. Cocina en tiempo real (KDS)

1. En **otra ventana** (o en otro equipo), entra como `cocina@aurea.local` y abre la pantalla de cocina (**KDS**).
2. Desde la ventana del mozo, envía un plato nuevo a cocina.

**Esperado:** el pedido aparece en la pantalla de cocina **sin recargar** (en pocos segundos). Cambia su estado (en preparación → listo) y comprueba que el mozo lo ve actualizado.
**Anota** cuántos segundos tarda en aparecer. Si nunca aparece sin F5, es una falla (revisa la pestaña Red: debe haber una conexión abierta a `/notificaciones/stream`).

### B-04. Precuenta y cobro

1. Como mozo, pide la **precuenta** de la mesa de B-02.
2. Entra como `cajero@aurea.local`, abre la **caja** (apertura de turno, si lo pide) y **cobra** la mesa con un método de pago.
3. Emite el **comprobante** (boleta o ticket).

**Esperado:** el total coincide con los platos pedidos; el cobro se registra; la mesa queda libre; el comprobante se genera.

### B-05. Comprobante público

1. Desde el comprobante de B-04, abre su enlace o código QR público (una ruta como `app.aurea.it.com/c/...`).
2. Ábrelo también en una ventana privada, sin sesión iniciada.

**Esperado:** se ve el comprobante con los datos correctos, sin pedir inicio de sesión, y con la nota de privacidad.

### B-06. Carta pública e imágenes

1. Como administrador, revisa en **Carta** que algunos platos tengan imagen.
2. Abre la carta pública del local (ruta `app.aurea.it.com/m/...` o la que indique el panel).

**Esperado:** las imágenes cargan (en la pestaña Red vienen de `api.aurea.it.com/restaurantcloud/...` y responden 200). Si una imagen sale rota, anota su dirección.
**Opcional:** sube una imagen nueva a un plato de prueba y comprueba que se ve en la carta pública.

### B-07. Notificaciones

1. Con el propietario o el administrador abiertos, genera una acción que produzca aviso (por ejemplo, un cobro o una anulación).
2. Mira la campana o el panel de notificaciones.

**Esperado:** el aviso aparece sin recargar; al marcarlo como leído desaparece del contador.

### B-08. Anulación

1. Como cajero o administrador, anula el comprobante de B-04 indicando el motivo.

**Esperado:** pide confirmación y motivo; el comprobante queda anulado; el cambio aparece en **Anulaciones** y en los reportes.

### B-09. Permisos por rol

1. Entra como `mozo@aurea.local` e intenta abrir a mano, en la barra de direcciones, `https://app.aurea.it.com/admin/dashboard` y `https://app.aurea.it.com/propietario/dashboard`.
2. Repite con `cocina@aurea.local` intentando `https://app.aurea.it.com/cajero/...`.

**Esperado:** el sistema **no** muestra esas pantallas (te redirige o muestra «sin permiso»). Si se ven datos de otro rol, es una **falla grave**.

---

## 5. Al terminar (limpieza)

| Qué | Quién | Cómo |
|---|---|---|
| Mozo de prueba de B-01 | Tester B | Como administrador, en *Personal*, **desactivar** el mozo `tunombre+mozo@...` |
| Administrador invitado en A-05 | Tester A | Como propietario de tu empresa, en *Administradores*, desactivarlo |
| Empresa creada en A-01 | Tester A | **No borrar**: anota su nombre y su correo en el informe; el grupo decide si la conserva como evidencia del pago de prueba |
| Correos cambiados temporalmente | Quien lo hizo | Volver a dejarlos como estaban, o anotar por qué no se pudo |
| Cuentas demo | Los dos | Verificar que siguen entrando con su contraseña original |

---

## 6. Qué reportar al grupo

Un solo mensaje o documento por tester con:
1. La tabla de resultados (sección 0) completa.
2. Las capturas de cada **Falla**, con la pestaña Red visible.
3. Los tiempos anotados (A-08 predicción, B-03 cocina en tiempo real).
4. El nombre de la empresa creada en A-01 y los correos de prueba usados (sin contraseñas ni códigos).

**Fallas graves, avisar de inmediato:** ver datos de otra empresa (A-07), ver pantallas de otro rol (B-09), errores de `CORS` en la Consola (C-03) o que la aplicación no cargue (C-01).
