# Potenciales cambios (diferidos)

Cambios evaluados y **deliberadamente aplazados** antes del lanzamiento. No son deuda urgente: hoy no corrigen ningún fallo de consistencia. Se retoman solo si se cumple alguno de los criterios de activación.

## Planes en esta carpeta

- [PLAN_PENDIENTE_SSE_PASE_COCINA_MOZO.md](PLAN_PENDIENTE_SSE_PASE_COCINA_MOZO.md): aviso proactivo del pase Cocina ↔ Mozo.
- [PLAN_PENDIENTE_KDS_SSE_6B.md](PLAN_PENDIENTE_KDS_SSE_6B.md): sincronización de la configuración KDS.

## Por qué se difieren

La consistencia ya la garantizan el bloqueo de fila, los `409` (`ITEM_YA_SERVIDO`, `ITEM_NO_DISPONIBLE_EN_PASE`) y la lectura de lo persistido en cada consulta. Cada pantalla ya se actualiza por polling (KDS 3 s, Mozo y Caja 3,5 s). El SSE solo reduciría segundos de latencia, con cambios en cuatro capas (servicio Node, Laravel, contexto del frontend y cada consumidor) y un componente nuevo en el flujo crítico del servicio.

| Tema | Qué haría el SSE | Cómo se cubre hoy | Valor del SSE |
|---|---|---|---|
| Pase Cocina ↔ Mozo | Mostrar al instante plato listo, revertido o servido | Polling + `409` | Bajo (gana 1-2 s) |
| Configuración KDS (6B) | Aplicar umbrales sin recargar | El KDS ya consulta la configuración en cada ciclo de 3 s; la edición es poco frecuente | Casi nulo |
| Métodos de pago (7C) | Refrescar el catálogo en Caja y Mozo | Cada consulta y cada cobro leen lo persistido | Casi nulo |
| Reservas (5B) | Actualizar disponibilidad del plano | El plano de Mozo se refresca por polling | Bajo |
| Comprobantes (03B) | Avisar que el PDF pasó de `generando` a `listo` o `error` | No hay aviso | Medio; se puede resolver con una consulta corta del estado de un solo documento |

## Diseño previsto si se retoma

Construirlo **una sola vez** como mecanismo genérico de invalidación por tema, sobre `services/notificaciones`:

- Eventos efímeros con difusión por sede: no se guardan en Mongo ni van a la bandeja. Se emiten solo por el canal abierto, a los roles `mozo` y `cocina` (y al propietario sin sede) de la misma `empresa_id` y `local_id`.
- Temas: `pase`, `config_kds`, `metodos_pago`, `reservas`, `comprobante`. Cada tema nuevo cuesta un evento y un oyente.
- Publicación desde Laravel con `PublicadorEventos` y `DB::afterCommit`, dentro de la transacción del negocio.
- Un solo contexto en el frontend, que reutilice el canal de la campana (`useNotificaciones.ts`) en lugar de abrir una segunda conexión.
- Reglas heredadas: el SSE es una optimización, no la garantía; los `409` se mantienen; al reconectar se recarga el estado completo en vez de reproducir eventos; mientras no exista, la interfaz no afirma sincronización en tiempo real.

Límites conocidos del servicio actual:

- El reparto SSE es en memoria y por proceso. Con más de una instancia haría falta Redis o un change stream de Mongo.
- No hay replay (`Last-Event-ID`).
- La latencia medida del núcleo al canal es de 0,6 a 3 s por el ciclo del worker del outbox.
- Un reenvío del outbox puede duplicar un evento efímero: el cliente debe aplicar el estado de forma idempotente.

## Criterios de activación

Retomar el SSE si ocurre alguno:

1. Quejas reales de latencia de mozos o cocina.
2. Carga de polling medible en el servidor (muchos locales o pantallas).
3. Se implementa 03B con generación asíncrona y no se quiere una consulta corta.

## Otras mejoras diferidas

- `ETag` / `304` en `GET /cocina/comandas` y `GET /mozo/plano`: reduciría la carga del polling sin cambiar la arquitectura. Se difiere porque toca endpoints críticos a una semana del lanzamiento.

## Temas SSE de otros planes

Estos planes siguen en `implementacion/`; solo su punto SSE queda diferido aquí:

- `metodos_pago.actualizados` (7C, métodos de pago): el plan ya se implementó y se eliminó; solo queda diferido el aviso SSE. Caja y Mozo leen lo persistido en cada consulta y cobro.
- Disponibilidad de mesas (5B, excepciones horarias con reservas): el plan ya se implementó y se eliminó; solo queda diferido el aviso SSE, que hoy se cubre con el polling del plano.
- Estado del PDF `generando` → `listo` / `error` (03B). Hoy la página pública lo resuelve con una consulta corta cada 3 s (máximo 60 s); ver [GUIA_PRUEBA_COMPROBANTES_DIGITALES.md](../GUIA_PRUEBA_COMPROBANTES_DIGITALES.md).

No se midió la carga real del polling ni la latencia percibida; si hay datos, pueden cambiar esta evaluación.

## Mejoras diferidas de comprobantes digitales (03B)

El caso de uso funciona sin estas piezas. Se retoman si el negocio las pide:

| Mejora | Qué aportaría | Criterio para activarla |
|---|---|---|
| XML fiscal / SUNAT | Documento tributario electrónico además del PDF interno | Se decide emitir comprobantes electrónicos válidos ante SUNAT |
| Pantalla administrativa de reproceso | Reintentar un PDF agotado sin SQL | Aparecen eventos `fallido` con `intentos = 6` con frecuencia. Mientras tanto se reinician con el `UPDATE` de la guía de prueba |
| Envío automático por correo | Enviar el enlace al cliente sin que el cajero lo haga | El local lo pide y existe un servicio de correo definido |
