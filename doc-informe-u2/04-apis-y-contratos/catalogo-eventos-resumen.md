# Catálogo resumido de eventos asíncronos (Unidad II)

Todos los eventos se originan en el **núcleo Laravel** dentro de la transacción del hecho de negocio (`outbox_event` + `outbox_entrega`), se firman con **HMAC-SHA256** (`X-Timestamp` y `X-Firma`) y se entregan a `POST /interno/eventos` de cada servicio receptor.

> **Fuente oficial completa:** [../../doc-2u/servicios/eventos.md](../../doc-2u/servicios/eventos.md)  
> **Contratos JSON verificados por pruebas automatizadas:** [../../doc-2u/servicios/contratos/](../../doc-2u/servicios/contratos/)

| # | Tipo de evento (`v1`) | Origen en núcleo | Receptores | Efecto principal | Contrato JSON |
|---|---|---|---|---|---|
| 1 | `venta.registrada` | Cobro de cuenta / subcuenta (`CajaController::cobrar`) | `ms-analitica` | Registra venta, ítems y suma a `serie_venta_diaria` (idempotente) | `venta.registrada.cuenta_completa.json`, `venta.registrada.subcuenta.json` |
| 2 | `comprobante.anulado` | Nota de crédito (`CajaController::emitirNotaCredito`) | `ms-analitica`, `ms-notificaciones` | Descuenta de serie/reportes; crea aviso `alerta` para `admin_local` y `propietario` | `comprobante.anulado.json` |
| 3 | `pedido.anulado` | Anulación de ítem, comanda o quiebre (`MozoController`) | `ms-analitica`, `ms-notificaciones` | Registra anulación en desempeño; avisa a `admin_local` y a `cocina` (`critica` si ya estaba listo) | `pedido.anulado.item.json`, `pedido.anulado.comanda_vacia.json` |
| 4 | `pedido.item_sustituido` | Sustitución por quiebre de cocina (`MozoController::sustituirPlato`) | `ms-notificaciones` | Avisa a `cocina` y `admin_local` | `pedido.item_sustituido.json` |
| 5 | `producto.agotado` | Quiebre manual o resolución en fuego (`CocinaController`) | `ms-notificaciones` | Avisa a `admin_local` y `mozo` (`alerta`) | `producto.agotado.manual_cocina.json`, `producto.agotado.resolucion_fuego.json` |
| 6 | `plato.listo` | Ítem/tanda/comanda lista en KDS (`CocinaController`) | `ms-notificaciones` | Aviso personal (`destinatario.tipo = usuario`) al `mozo` de la comanda | `plato.listo.json` |
| 7 | `caja.turno_previo_pendiente` | Apertura con turno previo sin cerrar (`CajaController`) | `ms-notificaciones` | Avisa una vez por turno pendiente a `admin_local` | `caja.turno_previo_pendiente.json` |
| 8 | `caja.cerrada` | Cierre de turno o cierre forzado con diferencia (`CierreTurnoService`) | `ms-notificaciones` | Si hay diferencia de arqueo, avisa a `admin_local` y `propietario` | `caja.cerrada.json` |
