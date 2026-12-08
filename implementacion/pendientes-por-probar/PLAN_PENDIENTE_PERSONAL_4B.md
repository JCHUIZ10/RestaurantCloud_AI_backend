# Personal 4B: desactivación operativa segura (implementado, falta prueba manual)

## Estado

Implementado en su versión mínima. Falta recorrer la guía de prueba manual:
[personal-desactivacion-pruebas-manuales.md](../../restaurantcloud/prueba-manual/personal-desactivacion-pruebas-manuales.md).

## Qué hace

| Pieza | Dónde |
|---|---|
| `GET /api/v1/admin/personal/{id}/precheck-desactivacion`: caja abierta, mesas abiertas con su consumo y mozos de la sede que pueden recibirlas | `PersonalService::precheckDesactivacion` |
| `POST /api/v1/admin/personal/{id}/desactivar` (`motivo`, `mozo_sustituto_id`) en una sola transacción | `PersonalService::desactivar` |
| Bloqueo si el cajero tiene una caja abierta (`409 ERR_CAJA_ABIERTA_BLOQUEO`) | Mismo servicio |
| Pedidos abiertos (`borrador`, `enviado`, `cuenta_pedida`) pasan a un mozo activo de la misma sede; sin sustituto válido, `422` | Mismo servicio |
| Auditoría `personal.desactivado` con administrador, motivo, sustituto y pedidos reasignados | `log_auditoria` |
| Revocación inmediata de todas las sesiones con la marca `auth:revocado:{usuario_id}` en Redis. El middleware rechaza (`401 SESION_REVOCADA`) toda sesión emitida antes de la marca; las emitidas tras reactivar siguen valiendo | `RevocacionSesiones`, `RedisTokenAuth` |
| El refresco de sesión ya rechazaba a los usuarios no activos (`403`) | `AuthController::refresh` |
| El listado informa `mesas_activas_count` y `tiene_caja_abierta` reales | `PersonalService::listado` |
| Pantalla: el modal usa la API real y propone los mozos de toda la sede | `ModalDesactivarEmpleado.tsx`, `AdminPersonalPage.tsx` |

Si Redis no confirma la revocación, la transacción se revierte y el colaborador no queda desactivado.

Pruebas: `PersonalDesactivacionTest` (5) en el núcleo y `ModalDesactivarEmpleado.test.tsx` (2) en la pantalla.

## Límites conocidos (aceptados)

- Un JWT para microservicios ya emitido sigue valiendo hasta que vence: 10 minutos por defecto (`JWT_MINUTOS`). No se puede renovar, porque el refresco rechaza al usuario inactivo.
- Una petición que ya pasó el middleware justo cuando se desactiva puede terminar. Es una ventana de milisegundos.

## Diferido

- Correo automático de bienvenida o restablecimiento: 4A ya entrega el enlace manual por WhatsApp. Se retoma si hay un servicio de correo definido.
