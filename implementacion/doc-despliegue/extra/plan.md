# Plan extra: réplica todo en GCP en us-central1

**Estado:** aprobado el 22/12/2026, ejecutado; ver [cierre.md](cierre.md) · **Rama:** `betta`
**Base:** [etapa 3](../etapa-3-vm-cloudrun/cierre.md), con las imágenes que hoy corren en producción

## 1. Qué se quiere mostrar

La aplicación completa en una sola nube: interfaz, API, microservicios, datos y archivos en una VM, y la IA en Cloud Run.

```
Navegador ──HTTPS──> rc-vm-web (us-central1): Caddy (SPA y /api) ─> Kong ─> servicios y bases
                              │  red privada
                              └────────> rc-pronostico-us (Cloud Run, us-central1) ─> bucket del modelo
```

## 2. Características

| Elemento | Producción (no se toca) | Réplica |
|---|---|---|
| Región y zona | `southamerica-west1-a` | `us-central1-a` |
| VM | `rc-vm-prod` | `rc-vm-web`, e2-medium, Debian 12, 30 GB |
| Red | `rc-vpc` | La misma `rc-vpc` (es global) |
| Subred de la VM | `rc-subred-vm`, 10.10.0.0/24 | `rc-subred-web`, 10.40.0.0/24 |
| Subred de Cloud Run | `rc-subred-run`, 10.10.1.0/26 | `rc-subred-run-us`, 10.40.1.0/26 |
| IP interna de la VM | 10.10.0.2 | 10.40.0.2 |
| Servicio de IA | `rc-pronostico` | `rc-pronostico-us` |
| Regla de firewall hacia datos | `rc-permitir-run-a-datos` | `rc-permitir-run-us-a-datos` (5434 y 8001, solo desde 10.40.1.0/26) |
| Nombre público | `app.` (AWS) y `api.aurea.it.com` | `web.aurea.it.com`  |
| SPA | S3 y CloudFront | Caddy en la VM, mismo origen que la API |
| Imágenes | Artifact Registry en `southamerica-west1` | Las mismas, sin recompilar |

**Versiones:** `api:v3.0.4-1ee08f4`, `web:v3.0.2-1c3d2ba` y el resto `v3.0.0-ed8ff77`. No hay cambios de código en la web ni en la API o los servicios posteriores a esas imágenes. Al ejecutar se confirma contra los contenedores de la VM.

### Nombre de la subred

`rc-subred-run` ya existe: es la subred de Cloud Run de producción. Para no tener dos con el mismo nombre, se propone `rc-subred-web` para la VM y `rc-subred-run-us` para Cloud Run.

### Qué significa "el mismo servicio de IA"

Se reutilizan la imagen, el modelo del bucket, la cuenta `rc-pronostico` y las claves de firma, pero se despliega **otra instancia**, `rc-pronostico-us`.

No conviene que la réplica llame al servicio `rc-pronostico` actual: ese servicio lee la base de datos y la analítica de `10.10.0.2`, así que la réplica mostraría pronósticos calculados con los datos de producción y no con los suyos. Cambiarle la dirección rompería producción.

## 3. Datos: copia desde un snapshot

`rc-vm-web` se crea a partir de un snapshot **nuevo** del disco de `rc-vm-prod` (el diario es anterior a la publicación de la `v3.0.4`). Así llegan las bases, los archivos de MinIO, el `.env` y la configuración. Desde ese momento las dos VM son independientes: lo que se registre en una no aparece en la otra.

**Riesgo de la copia:** al encender, la VM clonada arranca los mismos contenedores y temporizadores. Podría repetir cobros de prueba en Stripe, enviar correos o subir respaldos al bucket de producción. Por eso se crea **sin IP pública** (la subred nueva no tiene salida a internet), se entra por SSH con IAP, se ajusta y recién entonces se le asigna la IP.

## 4. Pasos

1. Crear las dos subredes y la regla de firewall. Comprobar que las reglas de web y SSH alcancen a la VM nueva.
2. Tomar el snapshot y crear `rc-vm-web` con IP interna 10.40.0.2 y sin IP pública.
3. Ajustar la copia:
   - Apagar `scheduler`, el temporizador de respaldos y el de la métrica del outbox.
   - En `.env`: `SITIO=https://web.aurea.it.com`, quitar `SITIO_API` y revisar `AWS_URL`, `AWS_TEMPORARY_URL` y `KONG_CORS_ORIGENES`.
   - Cambiar la IP fija `10.10.0.2` del override por una variable en `restaurantcloud/infra/vm/docker-compose.nube.yml`, con el valor actual por defecto.
   - Revisar si en las bases quedaron direcciones de archivos con el dominio anterior.
4. Crear el secreto `rc-pronostico-us-database-url` (apunta a `10.40.0.2:5434`) con permiso de lectura para `rc-pronostico`.
5. Desplegar `rc-pronostico-us` con la misma configuración que el actual (1 vCPU, 1 GiB, 0 a 2 instancias, concurrencia 20), `ANALITICA_URL=http://10.40.0.2:8001` y salida por `rc-subred-run-us`.
6. Poner en el `.env` de la réplica la URL nueva en `PRONOSTICO_URL`.
7. Reservar la IP pública, asignarla y crear en Namecheap el registro `A` de `web` **antes** de recrear `web`, para que Caddy obtenga el certificado.

El paso 7 lo hace una persona del grupo en Namecheap.

## 5. Verificación

| Comprobación | Esperado |
|---|---|
| `https://web.aurea.it.com` y `/up` | 200 con certificado válido |
| Inicio de sesión con las cuentas demo | Correcto |
| Pronóstico de 5 días | 140 filas con `metodo = modelo` |
| Registros de `rc-pronostico-us` | La petición llega a este servicio y no al de producción |
| Imágenes del catálogo | Cargan desde `web.aurea.it.com` |
| Producción | `app.` y `api.` responden igual que antes |

## 6. Costo, plazo y apagado

- **Costo aproximado:** unos US$ 1 al día mientras la VM esté encendida (e2-medium, disco e IP; estimación, no medida). Cloud Run baja a cero. Lo cubre el crédito de la prueba.
- **Plazo:** la prueba gratuita de GCP termina el **29/12/2026**. Si la exposición es después, hay que activar la cuenta de pago o tanto producción como la réplica dejan de funcionar.
- **Apagado al terminar:** borrar `rc-vm-web`, su disco, la IP, `rc-pronostico-us`, el secreto, la regla, las dos subredes, el snapshot y el registro `web` en Namecheap.

## 7. Límites

- No tiene monitoreo, alertas, respaldos ni cobros programados: es para demostración.
- No es alta disponibilidad ni un segundo sitio de producción: los datos no se sincronizan.
- El bucket del modelo y el registro de imágenes siguen en `southamerica-west1`.

## 8. Decisiones por aprobar

| Decisión | Propuesta |
|---|---|
| Región | `us-central1` |
| Nombres de subredes | `rc-subred-web` y `rc-subred-run-us` |
| Servicio de IA | Instancia nueva con la misma imagen y modelo |
| Datos | Copia de producción por snapshot |
| Dominio | `web.aurea.it.com` |
| Cobros programados (`scheduler`) | Apagados |
