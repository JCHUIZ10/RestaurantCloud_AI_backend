# Guía local: emisión y PDF de comprobantes digitales

Esta guía permite probar CU-CAJA-03B: emisión desde Caja, Outbox, generación
asíncrona de PDF, MinIO privado y consulta pública por token QR.

> Estado actual: la emisión, el Outbox, el worker, la creación del PDF, el
> registro de metadatos, el guardado privado en MinIO y la descarga pública del
> PDF desde Laravel están comprobados (pruebas automáticas y una descarga real
> contra MinIO). Falta únicamente la prueba manual en navegador y móvil descrita
> más abajo antes de dar el caso de uso por cerrado.

## Resultado esperado

```text
Mozo solicita la cuenta → Cajero confirma el cobro → evento Outbox
→ queue genera PDF → MinIO guarda privado → archivo registra hash
→ /c/{token_qr} permite consultar el comprobante
→ la página pública descarga el PDF privado mediante Laravel (streaming)
```

## Requisitos comunes

- Docker Desktop iniciado.
- Rama `feature/backend-laravel`.
- Ejecutar desde la raíz del repositorio, excepto cuando se indique
  `restaurantcloud`.

## Caso A: ya tenías una base PostgreSQL creada

Para un entorno que ya usaba el proyecto antes de CU-CAJA-03B:

```powershell
cd C:\laragon\www\RestaurantCloud_AI_backend
git checkout feature/backend-laravel
git pull --rebase origin feature/backend-laravel
cd restaurantcloud
docker compose up -d --build
docker compose exec api composer install --no-interaction
docker compose exec api php artisan optimize:clear
```

Una base existente se actualiza ejecutando las migraciones canónicas de Laravel:

```powershell
docker compose exec api php artisan migrate
```

Reinicia los procesos Laravel y confirma que estén activos:

```powershell
docker compose restart api queue scheduler
docker compose ps
```

Debes ver activos `restaurantcloudIA_api`, `restaurantcloudIA_queue` y
`restaurantcloudIA_scheduler`.

## Caso B: base de datos nueva

Para un clon nuevo o un volumen PostgreSQL todavía inexistente:

```powershell
git clone https://github.com/JCHUIZ10/RestaurantCloud_AI_backend.git
cd RestaurantCloud_AI_backend
git checkout feature/backend-laravel
Copy-Item .env.example .env
cd restaurantcloud
docker compose up -d --build
docker compose exec api php artisan optimize:clear
docker compose ps
```

Con un volumen vacío, PostgreSQL ejecuta automáticamente todos los scripts canónicos de
`infra/sql` (del `01` al `08`).

## Inicializar MinIO de ÁUREA

Este comando es seguro de repetir y crea los manifiestos del tenant y locales:

```powershell
scripts\init_minio_tenant.bat
```

## Probar desde la SPA

En otra terminal:

```powershell
cd C:\laragon\www\RestaurantCloud_AI_backend\restaurantcloud\apps\web
npm.cmd install
Copy-Item .env.example .env.local
```

En `.env.local` verifica:

```env
VITE_USE_REAL_API=true
VITE_API_URL=http://localhost:8080/api/v1
```

Luego inicia la SPA:

```powershell
npm.cmd run dev
```

## Prueba de emisión y descarga

1. Ingresa como mozo y solicita la cuenta de una mesa con consumos. Define el
   comprobante y medio de pago.
2. Ingresa como cajero, abre la mesa `CUENTA PEDIDA` y confirma el pago.
3. El cobro responde de inmediato con `token_digital` y estado `generando`.
4. Obtén el token del comprobante más reciente:

   ```powershell
   docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "SELECT serie, correlativo, token_qr, created_at FROM comprobante ORDER BY created_at DESC LIMIT 1;"
   ```

5. Abre `http://localhost:5173/c/{token_qr}` justo después del cobro. La
   información fiscal se muestra desde la API y el botón dice "PDF en
   generación". En unos segundos la página se actualiza sola (consulta cada 3 s,
   hasta 60 s) y el botón pasa a "Descargar PDF Oficial". El PDF se abre en el
   navegador y MinIO no expone su clave de objeto.
6. Si la generación falla de forma definitiva (6 intentos), la página muestra
   "PDF no disponible" con el aviso de que el comprobante web sigue siendo
   válido. Si solo tarda más de 60 s, avisa que demora y deja de consultar.

### Diferencia entre la vista web y el PDF

Es esperado que tengan una presentación distinta. La vista `/c/{token_qr}` es
una página React pensada para consulta en pantalla; el PDF se genera en el
worker desde una plantilla de servidor pensada para archivar, imprimir o
compartir. Ambos deben coincidir en los datos fiscales inmutables: emisor,
cliente, serie/correlativo, ítems, cantidades, precios, impuestos, total y
medio de pago. Si alguno de esos valores difiere, se debe tratar como un error
funcional, no como una diferencia visual.

## Diagnóstico

Logs del worker:

```powershell
docker compose logs -f queue
```

Eventos Outbox:

```powershell
docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "SELECT estado, intentos, agregado_id, ultimo_error, created_at FROM outbox_event ORDER BY created_at DESC LIMIT 10;"
```

Archivos PDF registrados:

```powershell
docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "SELECT nombre_original, mime_type, tamanio_bytes, sha256, estado FROM archivo WHERE entidad_tipo = 'comprobante_pdf' ORDER BY created_at DESC LIMIT 5;"
```

Si queda en generación, confirma que `queue` y `scheduler` estén `Up`, revisa
los logs y reintenta el envío de eventos pendientes:

```powershell
docker compose exec api php artisan outbox:despachar-comprobantes
```

La generación es idempotente: al reintentar no debe duplicar un PDF ya
disponible.

Un evento que agota sus intentos (`MAX_INTENTOS = 6`, dos rondas de la cola)
queda en `fallido` y el scheduler ya no lo reenvía. Para listarlos:

```powershell
docker compose exec -T db psql -U saas_admin -d restaurantcloud_db -c "SELECT agregado_id, intentos, ultimo_error, updated_at FROM outbox_event WHERE tipo_evento = 'comprobante.digital.solicitado' AND estado = 'fallido' AND intentos >= 6 ORDER BY updated_at DESC;"
```

Tras corregir la causa, para reintentarlo basta con ponerlo en `pendiente` y
reiniciar sus intentos (`UPDATE outbox_event SET estado = 'pendiente', intentos = 0
WHERE id = '...';`); el scheduler lo tomará en el siguiente minuto.

En producción, `APP_URL` debe ser la URL pública de la API: el enlace de
descarga del PDF se construye a partir de ella.

## Pendiente de CU-CAJA-03B

- Prueba manual en navegador de escritorio y móvil: escanear el QR tras un
  cobro, ver la actualización automática y abrir el PDF; comparar sus datos
  fiscales con la vista web.
- Comprobar la recuperación: detener `queue`, cobrar, reiniciar `queue` y
  confirmar que el scheduler genera el PDF.

## Pendiente posterior

Esta entrega genera PDF interno y MinIO privado. Permanecen para una siguiente
fase: XML fiscal/SUNAT, pantalla administrativa de reproceso, envío automático
por correo y SSE del estado del documento (ver
`implementacion/potenciales-cambios/README.md`).
