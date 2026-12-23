# Etapa 6 – Pruebas técnicas: cierre

**Fecha:** 22/12/2026 · **Plan:** [plan.md](plan.md) · **Resultados:** [resultados.md](resultados.md) · **Estado:** cerrada.

## 1. Resultado

Se hicieron las seis pruebas del plan (T1–T6). Todas las métricas con objetivo lo cumplen. Antes de medir se corrigió un fallo de seguridad grave (S1) y se publicó en producción.

## 2. Qué cambió respecto del plan

| Plan | Realidad | Motivo |
|---|---|---|
| Ventana de disponibilidad de 2 o 3 días | 41 horas | Los chequeos existen desde el 21/12 |
| Pruebas de humo en QA tal como está | Hubo que corregir el entorno (R1) y dos comprobaciones (R2) | El bucket del modelo ya no existe y el 25/12 es feriado |
| `verificar-despliegue.sh` completo sin fallos | 443 de 445; tras el arreglo solo se repitió `smoke-pronostico.sh` (108 de 108) | Las 2 fallas eran de esa prueba |
| 3 capturas | 4 | La cuarta, de apoyo |

## 3. Cambios en producción

| Cambio | Cómo revertirlo |
|---|---|
| `api`, `queue` y `scheduler` pasan a la imagen `v3.0.3-68462b4` (S1 y S2), con un corte de unos 75 s | **No revertir a `v3.0.0`:** reabre el fallo S1 (acceso sin contraseña). Se publica una corrección, según [operacion.md](../etapa-7-operacion-cierre/operacion.md), sección 3 |
| Unos 25 pronósticos nuevos en la empresa demo | No hace falta |

## 4. Cambios en el repositorio

`docker-compose.prod.yml`, `.env.example`, `.env.production.example`, `scripts/qa-preparar.sh`, `scripts/smoke-pronostico.sh`, `scripts/carga/medir-pronostico.py` y esta carpeta. El `.env.qa` local también cambió (no se versiona).

El compose de QA y el de producción comparten archivo; en la VM `pronostico` queda fuera por su perfil, así que el montaje nuevo no la afecta. No se copió nada a la VM.

## 5. Pendiente

| Punto | Detalle |
|---|---|
| R3 | Decidir si se versiona el modelo de demostración (unos 32 MB) o se documenta cómo generarlo |
| R4 | Las 3 pruebas de flujo de caja que dependen de la hora |
| Informe | Pasar los resultados a 8.2, 8.3, 8.4 y a la Tabla 110 |
| Etapa 7 | Escribir el plan P7 y aprobarlo antes de ejecutar |

## 6. Prueba posterior al cierre: registro de empresa con pago (22/12)

Al probar el registro de un propietario en producción se vio que el código de verificación nunca se enviaba: la pantalla decía que sí, pero solo se escribía en el log, así que nadie podía completar el registro.

| Punto | Resultado |
|---|---|
| Corrección | El código se envía por correo, se avisa si el envío falla, se limita la cantidad de envíos y ya no se escribe en los logs (commit `1ee08f4`) |
| Pruebas | 11 de 11 del registro. Suite de la API: 801 de 802; la que falló (reentrega de eventos) pasa al ejecutar su archivo solo |
| Publicación | `api`, `queue` y `scheduler` en `v3.0.4-1ee08f4`, sin migraciones. La anterior segura es `v3.0.3-68462b4` |
| Registro en producción | Correo recibido, cobro de S/ 40.00 en modo de prueba de Stripe, empresa y suscripción activas |

Evidencias: [registro-stripe-2026-12-22.txt](evidencias/registro-stripe-2026-12-22.txt) y `captura-pru-05`.

Quedan dos detalles conocidos, sin corregir:

- La pantalla final dice que se enviaron las credenciales al correo, pero el registro no envía ningún correo al terminar.
- Al tercer código errado se anuncia que se superó el límite, pero la API sigue aceptando intentos (el código vence en 10 minutos).
