# Pruebas manuales pendientes: pantallas de predicción

Los casos que ya se comprobaron en la ejecución del 29/11/2026 se retiraron de esta lista: ver el [informe de resultados](resultados-prediccion-2026-11-29.md) (58 aprobados, 4 fallidos, 2 parciales). Esta lista solo trae lo que falta comprobar después de las correcciones del 18/12/2026, el rediseño de «Planificar la semana» y los dos casos que quedaron parciales. Ya se comprobaron en el navegador (18/12/2026) y se retiraron: A4, A8, F2, F5, C12b, C12c, R3, N1–N9, N12 y N14. Cada prueba tiene un **paso**, lo que **debes ver** y una casilla para marcar.

| Pantalla | Quién | Ruta |
|---|---|---|
| Planificar la semana | Administrador de sede | `/admin/planificar-semana` |
| Platos de la semana | Administrador de sede | `/admin/planificar-semana/platos` |
| Preparar la compra | Administrador de sede | `/admin/planificar-semana/compra` |

## 0. Preparación

Desde `restaurantcloud/`, con los servicios arriba y el historial al día (ver [la guía para testers](../docs/guia/guia-testers.md) y `docs/comandos_datos_sinteticos.md`, sección 3):

```bash
docker compose up -d
cd apps/web && npm run dev      # luego abre la dirección que muestra Vite y recarga con Ctrl+F5
```

Entra como administrador: `admin@aurea.local` / `admin-local2026`. Con las herramientas de desarrollo (F12) abiertas: **no debe aparecer ningún error rojo en la consola** en ninguna prueba. Para los tamaños usa el modo dispositivo (Ctrl+Shift+M).

Si ya no hay una semana calculada, entra en «Planificar la semana» y pulsa «Calcular mi semana».

## 1. Correcciones por verificar

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| C5 | En «Preparar la compra», borra una cantidad y escribe `-1`; luego `abc` | Bajo el campo: «Escribe un número mayor o igual a 0 (con 0 se descarta).». «Registrar compra» **de ese proveedor** y el botón «Exportar» quedan deshabilitados. No aparece «NaN». El otro proveedor sigue activo | ☐ |
| C5b | Corrige el campo con un número válido (por ejemplo `30`) | El aviso desaparece y los botones se habilitan | ☐ |
| C5c | Escribe `0` y pulsa «Registrar compra» | La línea se descarta y no aparece en el formulario de Compras | ☐ |
| C12 | Prepara el caso (ver abajo), recalcula a 5 días y revisa «Planificar la semana» y «Preparar la compra» | El insumo sin proveedor muestra «Sin precio» en su tarjeta y dentro del bloque «Sin proveedor registrado». Los totales de ambas pantallas **son iguales** y no cuentan ese insumo | ☐ |

**Preparar el caso C12 (insumo sin proveedor):** en Inventario crea un insumo sin proveedor, con stock 0, mínimo 2 L y costo unitario 10. Recalcula la semana a 5 días. Al terminar, borra o desactiva ese insumo para no ensuciar los datos.

## 2. Flujo nuevo de «Planificar la semana» (lo que falta)

Quedan los casos que escriben datos o necesitan una situación especial.

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| N10 | Con «Sin reserva», pulsa «Registrar compra» | En Compras llegan las cantidades sin reserva. Al recargar «Planificar la semana», esas líneas figuran como decididas | ☐ |
| N11 | (Solo si una semana no tiene reserva que sumar) | El interruptor dice «Esta semana no hay reserva que sumar…» en lugar de «≈ S/ 0.00» | ☐ |
| N13 | En «Preparar la compra», elige solo algunos insumos y pulsa «Exportar» | El Excel y el PDF traen **solo** los insumos visibles, con las cantidades que se ven. No se guardan decisiones | ☐ |

## 3. Revisión rápida de lo que tocaron los cambios

Basta una mirada:

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| R1 | A4 en los niveles bajos (si tienes una sede nueva, ver `./scripts/smoke-pronostico.sh --conservar`) | En los niveles «Esperando tus primeras ventas», «En preparación» y «Casi a punto» **sí** aparece la barra de cuatro pasos | ☐ |
| R2 | Cambia una cantidad válida y pulsa «Registrar compra» | Se abre Compras con el formulario lleno y las cantidades que escribiste (C4, C8) | ☐ |

## 4. Casos que quedaron parciales

| # | Cómo provocarlo | Debes ver | ✔ |
|---|---|---|---|
| E4 | **Ventas atrasadas real:** deja sin completar el histórico unos días (o `./scripts/smoke-pronostico.sh --sin-extender` y espera al día siguiente) y recalcula | Aviso «No vemos ventas desde el …» y la acción es el botón «Recalcular» de la cabecera. El aviso **no** sale si el POS tampoco tiene ventas nuevas | ☐ |
| E5 | **Plan sin predicción:** como propietario, cambia el plan a Starter en «Cambiar plan». Si pide desactivar ambientes, desactiva los que sobren (o simula el plan con `UPDATE empresa SET plan_id = …` en una base de pruebas). Entra como administrador | Invitación «Anticípate a tu semana» con «Incluida en los planes Pro y Enterprise.» y «Pídele al propietario de la empresa que cambie de plan.». Al volver a Pro, la pantalla recupera sus datos | ☐ |

## Cómo registrar un problema

Anota para cada fallo: el número de la prueba, el tamaño de pantalla, qué hiciste, qué viste y una captura. Si el error viene del servidor, copia también el mensaje de la pestaña **Red** (F12) y las últimas líneas de `docker logs restaurantcloudIA_api`.

Cuando termines, anota los resultados en el [informe](resultados-prediccion-2026-11-29.md), en la sección «Correcciones posteriores».
