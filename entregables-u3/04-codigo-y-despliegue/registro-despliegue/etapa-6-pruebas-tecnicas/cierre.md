# Etapa 6 – Pruebas técnicas: cierre

**Fecha:** 22/12/2026 · **Resultados:** [resultados.md](resultados.md) · **Estado:** cerrada.

## 1. Resultado

Se hicieron las seis pruebas del plan (T1–T6). Todas las métricas con objetivo lo cumplen. Antes de medir se corrigió un fallo de seguridad (S1) y se publicó en producción.

## 2. Ajustes durante la ejecución

| Plan | Realidad | Motivo |
|---|---|---|
| Ventana de disponibilidad de 2 o 3 días | 41 horas | Los chequeos existen desde el 21/12 |
| Pruebas de humo en QA tal como está | Hubo que corregir el entorno (R1) y dos comprobaciones (R2) | El bucket del modelo ya no existe y el 25/12 es feriado |
| `verificar-despliegue.sh` completo sin fallos | 443 de 445; tras el arreglo solo se repitió `smoke-pronostico.sh` (108 de 108) | Las 2 fallas eran de esa prueba |

## 3. Cambios en producción

| Cambio | Cómo revertirlo |
|---|---|
| `api`, `queue` y `scheduler` pasan a la imagen `v3.0.3-68462b4` (S1 y S2), con un corte de unos 75 s | **No revertir a `v3.0.0`:** reabre el fallo S1 (acceso sin contraseña). Se publica una corrección, según [operacion.md](../etapa-7-operacion-cierre/operacion.md), sección 3 |
| Unos 25 pronósticos nuevos en la empresa demo | No hace falta |

## 5. Mejoras pendientes

- Versionar el modelo de demostración (unos 32 MB) o documentar cómo generarlo.
- Ajustar 3 pruebas de flujo de caja que dependen de la hora.

## 6. Prueba adicional: registro de empresa con pago (22/12)

Al probar el registro de un propietario en producción se detectó y corrigió que el código de verificación no se enviaba por correo.

| Punto | Resultado |
|---|---|
| Corrección | El código se envía por correo, se avisa si el envío falla, se limita la cantidad de envíos y ya no se escribe en los logs (commit `1ee08f4`) |
| Pruebas | 11 de 11 del registro. Suite de la API: 801 de 802; la que falló (reentrega de eventos) pasa al ejecutar su archivo solo |
| Publicación | `api`, `queue` y `scheduler` en `v3.0.4-1ee08f4`, sin migraciones. La anterior segura es `v3.0.3-68462b4` |
| Registro en producción | Correo recibido, cobro de S/ 40.00 en modo de prueba de Stripe, empresa y suscripción activas |

Evidencias: [registro-stripe-2026-12-22.txt](evidencias/registro-stripe-2026-12-22.txt) y `captura-pru-05`.

Limitaciones conocidas del registro:

- El mensaje final menciona un correo con credenciales que aún no se envía.
- El límite de intentos del código de verificación aún no se aplica en la API; el código vence en 10 minutos.
