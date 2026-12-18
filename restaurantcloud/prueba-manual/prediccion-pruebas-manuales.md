# Pruebas manuales pendientes: pantallas de predicción

Los casos que ya se comprobaron en la ejecución del 29/11/2026 se retiraron de esta lista: ver el [informe de resultados](resultados-prediccion-2026-11-29.md) (58 aprobados, 4 fallidos, 2 parciales). Esta lista solo trae lo que falta comprobar después de las correcciones del 18/12/2026, el rediseño de «Planificar la semana» y los dos casos que quedaron parciales. Cada prueba tiene un **paso**, lo que **debes ver** y una casilla para marcar.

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
| A4 | En «Planificar la semana», mira el indicador de nivel. Repite a 360, 768 y 1280 px | Nivel «Al punto», la frase de precisión (±4.9 platos, 24 % mejor) y **ninguna barra de avance** de colores a la derecha | ☐ |
| A8 | Mira el resumen de arriba y suma las tarjetas de abajo | Los totales por prioridad, el costo estimado y el número de proveedores coinciden con las tarjetas | ☐ |
| C5 | En «Preparar la compra», borra una cantidad y escribe `-1`; luego `abc` | Bajo el campo: «Escribe un número mayor o igual a 0 (con 0 se descarta).». «Registrar compra» **de ese proveedor** y el botón «Exportar» quedan deshabilitados. No aparece «NaN». El otro proveedor sigue activo | ☐ |
| C5b | Corrige el campo con un número válido (por ejemplo `30`) | El aviso desaparece y los botones se habilitan | ☐ |
| C5c | Escribe `0` y pulsa «Registrar compra» | La línea se descarta y no aparece en el formulario de Compras | ☐ |
| C12 | Prepara el caso (ver abajo), recalcula a 5 días y revisa «Planificar la semana» y «Preparar la compra» | El insumo sin proveedor muestra «Sin precio» en su tarjeta y dentro del bloque «Sin proveedor registrado». Los totales de ambas pantallas **son iguales** y no cuentan ese insumo | ☐ |
| C12b | Pulsa «Exportar» → «Excel» y ábrelo en **Excel o LibreOffice** | Agrupado por proveedor; el insumo sin proveedor dice «Sin precio» en precio y subtotal; el total coincide con la pantalla | ☐ |
| C12c | Pulsa «Exportar» → «PDF» y ábrelo | Se lee con el nombre del local y la fecha; el insumo sin proveedor dice «Sin precio»; el total coincide con la pantalla | ☐ |
| F2 | A **768 px**, abre «Platos de la semana» y mira «Los favoritos de la semana» | «≈ 250» (y las otras cifras) **no se parten en dos líneas**; nada montado | ☐ |
| F5 | En esa misma pantalla, mira «Segundo» y «Tercero» | Se leen sin esfuerzo, en azul marino como el resto del texto (antes eran cobre muy tenue). En F12, el color debe dar contraste de al menos 4.5:1 | ☐ |

**Preparar el caso C12 (insumo sin proveedor):** en Inventario crea un insumo sin proveedor, con stock 0, mínimo 2 L y costo unitario 10. Recalcula la semana a 5 días. Al terminar, borra o desactiva ese insumo para no ensuciar los datos.

## 2. Flujo nuevo de «Planificar la semana» (elegir y comprar)

Marca los insumos que quieres comprar, decide si incluyes la reserva y pulsa «Preparar compra». Nada se guarda hasta que registras la compra.

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| N1 | Abre «Planificar la semana» y marca dos insumos con su casilla | La barra inferior cuenta los elegidos, los días y el costo «precio estimado», con la frase «Es una recomendación…». Con un grupo marcado completo con «Elegir los N», se marcan solo los pendientes de ese grupo | ☐ |
| N2 | Pulsa «No lo necesito» en un insumo y luego «Deshacer» | Al descartar sale de la cuenta; «Deshacer» lo devuelve tal cual estaba | ☐ |
| N3 | Escribe una cantidad propia en un insumo elegido | La barra y los totales la usan; la tarjeta dice «Cambiada por ti · sugerimos X» | ☐ |
| N4 | Escribe en el buscador «ma» (o parte de un nombre, con o sin tilde) | Se abren solos los grupos con resultados, se ve «N de M», y avisa cuántos elegidos quedan fuera de la búsqueda. «Elegir los N … que ves» solo marca lo visible. La X o Esc borran la búsqueda | ☐ |
| N5 | Busca algo que no existe (`zzz`) | «No encontramos «zzz»» con el botón «Borrar búsqueda» | ☐ |
| N6 | Mira el texto de precios | «Los precios son estimados…» y, en cada fila, «último S/ X c/u» | ☐ |
| N7 | Apaga «Incluir reserva de seguridad» | Aparece «Sin reserva» y el ahorro «≈ S/ X». Bajan la inversión, las cantidades, los subtotales y la barra. Lo que escribiste a mano **no cambia**. Un insumo que alcanza sin reserva dice «Ya no hace falta comprar» y no se puede elegir. En Desglose, la reserva dice «Sin incluir» | ☐ |
| N8 | Vuelve a encenderlo | Todo regresa a los valores con reserva | ☐ |
| N9 | Con el interruptor apagado, pulsa «Preparar compra» y vuelve atrás | En «Preparar la compra» se ve la nota «Sin reserva de seguridad…» y las mismas cantidades; al volver, el interruptor sigue apagado | ☐ |
| N10 | Con «Sin reserva», pulsa «Registrar compra» | En Compras llegan las cantidades sin reserva. Al recargar «Planificar la semana», esas líneas figuran como decididas | ☐ |
| N11 | (Solo si una semana no tiene reserva que sumar) | El interruptor dice «Esta semana no hay reserva que sumar…» en lugar de «≈ S/ 0.00» | ☐ |
| N12 | Pulsa «Exportar» en «Planificar la semana» y elige Excel y PDF | Se descarga la lista completa sugerida; el menú se cierra con Esc | ☐ |
| N13 | En «Preparar la compra», elige solo algunos insumos y pulsa «Exportar» | El Excel y el PDF traen **solo** los insumos visibles, con las cantidades que se ven. No se guardan decisiones | ☐ |
| N14 | Repite N1, N4 y N7 a 390 px | Nada se corta ni se monta; el interruptor y las casillas se pueden tocar sin esfuerzo | ☐ |

## 3. Revisión rápida de lo que tocaron los cambios

Estas pantallas ya estaban aprobadas, pero el código que las muestra cambió. Basta una mirada:

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| R1 | A4 en los niveles bajos (si tienes una sede nueva, ver `./scripts/smoke-pronostico.sh --conservar`) | En los niveles «Esperando tus primeras ventas», «En preparación» y «Casi a punto» **sí** aparece la barra de cuatro pasos | ☐ |
| R2 | Cambia una cantidad válida y pulsa «Registrar compra» | Se abre Compras con el formulario lleno y las cantidades que escribiste (C4, C8) | ☐ |
| R3 | En una tarjeta con proveedor, mira el costo | Sigue mostrando «≈ S/ …» y no «Sin precio» (A10) | ☐ |

## 4. Casos que quedaron parciales

| # | Cómo provocarlo | Debes ver | ✔ |
|---|---|---|---|
| E4 | **Ventas atrasadas real:** deja sin completar el histórico unos días (o `./scripts/smoke-pronostico.sh --sin-extender` y espera al día siguiente) y recalcula | Aviso «No vemos ventas desde el …» y la acción es el botón «Recalcular» de la cabecera. El aviso **no** sale si el POS tampoco tiene ventas nuevas | ☐ |
| E5 | **Plan sin predicción:** como propietario, cambia el plan a Starter en «Cambiar plan». Si pide desactivar ambientes, desactiva los que sobren (o simula el plan con `UPDATE empresa SET plan_id = …` en una base de pruebas). Entra como administrador | Invitación «Anticípate a tu semana» con «Incluida en los planes Pro y Enterprise.» y «Pídele al propietario de la empresa que cambie de plan.». Al volver a Pro, la pantalla recupera sus datos | ☐ |

## Cómo registrar un problema

Anota para cada fallo: el número de la prueba, el tamaño de pantalla, qué hiciste, qué viste y una captura. Si el error viene del servidor, copia también el mensaje de la pestaña **Red** (F12) y las últimas líneas de `docker logs restaurantcloudIA_api`.

Cuando termines, anota los resultados en el [informe](resultados-prediccion-2026-11-29.md), en la sección «Correcciones posteriores».
