# Ejecución de pruebas de predicción — 29 de noviembre de 2026

Documento de origen: `prediccion-pruebas-manuales.md` (el nombre solicitado con `rprediccion` no existe). Esa guía se retiró el 18/12/2026 al cerrarse todas sus pruebas; sigue en el historial de Git.
Zona horaria: America/Lima. Ejecución con navegador real controlado mediante CUA, peticiones HTTP y consultas SQL de contraste.

## Entorno

- Windows, Node 24.14.0, npm 11.9.0, Docker Engine 29.9.3; Docker dispone de 7.61 GiB.
- `npm install` ejecutado en `restaurantcloud/apps/web`: correcto, sin cambios del lockfile. Auditoría: 17 vulnerabilidades (9 moderadas, 6 altas, 2 críticas); no se actualizaron dependencias.
- El `.env` de desarrollo existente carece de `APP_KEY` y `SITIO` requeridos por `qa.ps1 iniciar`. Se generó `.env.qa` mediante `generar-env.ps1 -Modo qa -Salida .env.qa` y se excluyó de Git.
- QA independiente: proyecto Compose `restaurantcloud-qa`, volúmenes propios, web `http://localhost`, Mailpit `http://localhost:18025`, consola MinIO `http://localhost:19001`.
- Se ejecutan los mismos pasos de la guía con `--env-file .env.qa` y `-p restaurantcloud-qa`; `qa-preparar.ps1` recibe `COMPOSE_PROJECT_NAME=restaurantcloud-qa`.
- Incidente de instalación: el desarrollo existente tenía la etiqueta de proyecto `restaurantcloud`, pese al nombre por defecto del Compose dev. El primer arranque empezó a reemplazar contenedores. Se interrumpió, se restauró el Compose de desarrollo y se reconstruyeron API/queue/scheduler con target `dev`. No se eliminaron volúmenes. Verificación posterior: servicios activos y `http://127.0.0.1:8080/up` devuelve 200.

## Comprobaciones automáticas de apoyo

- Aprobada: `npm run build` (TypeScript y Vite).
- Aprobadas: 31 pruebas de componentes/utilidades de predicción y periodos.
- Aprobadas: 10 pruebas de `PrediccionPaginas.test.tsx`.
- Los primeros intentos dentro del aislamiento fallaron por acceso de esbuild a directorios superiores; los mismos comandos pasaron al ejecutarse con el acceso necesario.
- Estos resultados complementan las pruebas de navegador; no las sustituyen.

## Hallazgos durante la preparación

1. Durante la carga parcial del historial (antes de disponer de ventas recientes), recalcular produjo en ms-pronóstico `ValueError: Out of range float values are not JSON compliant: nan`. El contenedor seguía healthy. La interfaz conservó la semana anterior y mostró un aviso en español. Se debe distinguir este estado transitorio del resultado con el historial completo.
2. Los planes actuales son Starter/Pro/Enterprise; el documento habla de Básico/Estándar. ÁUREA tiene dos ambientes y Starter permite uno. El bloqueo por plan sin IA se verificó con un cambio temporal de `empresa.plan_id` en la base QA (2 → 1 → 2), sin completar el flujo de facturación ni desactivar ambientes. El administrador mostró los textos esperados y recuperó el acceso al restaurar Pro.

## Matriz de pruebas

Resultado: **58 aprobadas, 4 fallidas y 2 parciales, de 64 casos**. «Parcial» no cuenta como aprobación. Las pruebas automáticas se cuentan aparte.

| Caso | Resultado | Comprobación |
|---|---|---|
| A1 | Aprobada | Entrada e icono de tendencia presentes en el menú del administrador. |
| A2 | Aprobada | En QA sin solicitudes aparece «Calcula tu primera semana». Repetido tras limpiar las solicitudes auxiliares. |
| A3 | Aprobada | «Calcular mi semana» muestra el mensaje de cálculo y termina en la pantalla completa con modelo. |
| A4 | **Fallida** | «Al punto», 4.9 y 24 % correctos, pero se siguen dibujando cuatro segmentos de avance. El backend devuelve `progreso=null`; el defecto es visual. |
| A5 | Aprobada | Siete días del 30/11 al 06/12; cobertura distinguida. |
| A6 | Aprobada | Selector 3/5/7 y opción activa correctos. |
| A7 | Aprobada | Cambiar de 3 a 5 muestra carga y aumenta mariscos de 52.9 a 117.9 kg. |
| A8 | Aprobada | Conteos y costo del resumen coinciden con las tarjetas y con la respuesta del backend. Véase la diferencia entre pantalla de compra y exportación descrita abajo. |
| A9 | Aprobada | Urgente, pronto y cubierto en el orden y con los textos previstos. |
| A10 | Aprobada | Insumo, unidad, costo, proveedor, stock, consumo, reserva y alcance presentes. |
| A11 | Aprobada | Botellas/latas/unidades enteras; kg y L con un decimal como máximo en las tarjetas. También comprobado por el smoke. |
| A12 | Aprobada | Mariscos aceptado; aparece «Aceptada» y desaparecen sus acciones. |
| A13 | Aprobada | Inca Kola descartada; aparece «Descartada». |
| A14 | Aprobada | F5 conserva ambas decisiones; mariscos tiene cero botones de decisión. |
| A15 | Aprobada | Recalcular crea recomendaciones pendientes otra vez. |
| A16 | Aprobada | Explicación legible sin P50/P90 ni términos internos. |
| A17 | Aprobada | Resumen de compra, cobertura, proveedores, aviso de revisión humana y enlace presentes. |
| B1 | Aprobada | Título y regreso correctos. |
| B2 | Aprobada | Favoritos: Cerveza Cusqueña ≈257, Lomo Saltado ≈255, Inca Kola ≈250. |
| B3 | Aprobada | Veinte platos, siete días, leyendas y tabla/tarjetas presentes. |
| B4 | Aprobada | Las 140 filas de la API cumplen demanda alta ≥ demanda probable; el smoke lo confirma. |
| B5 | Aprobada | Volver conserva la semana y su cobertura; no se pulsa recalcular. |
| B6 | Aprobada | Antes del primer pronóstico muestra el estado vacío y la indicación prevista. |
| C1 | Aprobada | «Preparar la compra» y cobertura de cinco días correctos. |
| C2 | Aprobada | Bloques por proveedor y bloque sin proveedor; acciones por grupo. |
| C3 | Aprobada | Bebidas: 528 + 847 + 61.20 = S/ 1,436.20. |
| C4 | Aprobada | 165 → 166 botellas cambia subtotal a S/ 1,439.40 y total en S/ 3.20; aviso de una cantidad cambiada. |
| C5 | **Fallida** | `-1` y `abc` permanecen en el campo marcado inválido, pero registrar sigue habilitado. Con `-1` en mariscos se abre el formulario con 52.9 kg, sin avisar que se sustituyó el valor. No aparece NaN. Se canceló ese formulario. |
| C6 | Aprobada | Total de la pantalla igual a la suma de sus subtotales. |
| C7 | Aprobada | Fixture sin proveedor muestra «Sin precio» y no rompe la pantalla. La inconsistencia entre su costo en distintas salidas se reporta en C12. |
| C8 | Aprobada | Formulario con Bebidas del Pacífico, 166/154/34 botellas y precios 3.20/5.50/1.80. |
| C9 | Aprobada | Compra QA-20261129-01 guardada y visible por S/ 1,439.40. Volver/avanzar no abre el formulario otra vez. Cancelar otro formulario también cierra correctamente. |
| C10 | Aprobada | Una línea «Ajustada» y dos «Aceptada»; los tres campos deshabilitados al volver. |
| C11 | Aprobada | Tras descartar por UI las trece líneas comprables de una semana nueva aparece «No hay nada que comprar». |
| C12 | **Fallida** | Ambos botones activados y ambos endpoints dan 200, Excel estructuralmente válido y PDF legible renderizado. Sin proveedor: la pantalla usa S/ 0.00, pero el PDF/Excel incluyen S/ 20.00; el PDF incluso muestra precio 0 y subtotal 20. No se abrió Excel/LibreOffice de escritorio: se leyó el libro con openpyxl. |
| D1 | Aprobada | Menú Predicción e icono presentes. |
| D2 | Aprobada | Título y descripción correctos. |
| D3 | Aprobada | Banner azul, barras diarias y leyenda; repetido con dos sedes. |
| D4 | Aprobada | Mañana ≈267, fin de semana ≈1,176 y semana ≈3,165; cambia título y se atenúan los días fuera de periodo. |
| D5 | Aprobada | Panorama API 3164.9 = ÁUREA 3164.9 + sede nueva 0. |
| D6 | Aprobada | ÁUREA «Al punto», demanda, compra y decisiones visibles. |
| D7 | Aprobada | Antes del primer cálculo: sede sin semana y botón «Calcular semana». |
| D8 | Aprobada | El botón llena la tarjeta sin recargar la página. Ejecutado durante la preparación, con nivel inicial sin ventas recientes. |
| D9 | Aprobada | Con SMOKE Sede 100b83, sus platos no vendidos aparecen como «—», no como cero. |
| D10 | Aprobada | Tras las decisiones de administración se muestran tres revisadas (dos aceptadas y una ajustada agrupadas como aceptadas). El smoke también verifica decisiones cruzadas. |
| E1 | Aprobada | Se detuvo solo pronóstico QA. Recalcular avisa en español, sin códigos, y conserva la última semana. |
| E2 | Aprobada | Recargar durante la caída conserva reposición y muestra indisponibilidad e «Intentar de nuevo». |
| E3 | Aprobada | Reiniciar el contenedor y pulsar «Intentar de nuevo» recupera la vista sin recarga del navegador. |
| E4 | **Parcial** | Simulación controlada en BD: fecha de recepción antigua más comprobante POS auxiliar. Aparece «No vemos ventas desde el viernes 20» y desaparece al quitar el comprobante, aun con la fecha antigua. No se creó un atraso real del consumidor ni se ejecutó la ruta original de recalcular con historial atrasado. El aviso no tiene botón propio; queda «Recalcular» en la cabecera. |
| E5 | **Parcial** | Bloqueo y textos correctos con plan Starter por fixture SQL. No se completó el cambio mediante la pantalla del propietario porque requiere seleccionar ambientes a desactivar. |
| E6 | Aprobada | Restaurado Pro por SQL; al recargar vuelve la semana previamente guardada. |
| E7 | Aprobada | Acceso sin sesión redirige a `/login?next=...`. No se manipuló el reloj para forzar el vencimiento. |
| E8 | Aprobada | Cajero → POS, mozo → mesas, administrador → su panel al intentar la ruta del propietario. El smoke confirma 401/403 en API. |
| F1 | Aprobada | 360×800: página sin overflow horizontal (scrollWidth 345); platos en tarjetas; botones de compra de 44 px; nivel, grupos, compra y panorama revisados. |
| F2 | Aprobada | 768×900: sin superposiciones ni overflow global (scrollWidth 753); tabla de platos con desplazamiento interno. Observación menor: «≈250» del tercer favorito puede partirse en dos líneas. |
| F3 | Aprobada | 1280×900: menú lateral, grupos, compra y panorama legibles. |
| F4 | Aprobada | Tab y Shift+Tab; foco cobre visible, incluido anillo `rgb(213,160,111)` en selector; Enter activa el enlace de regreso. |
| F5 | **Fallida** | Etiquetas «Segundo»/«Tercero» con cobre `rgb(213,160,111)` sobre blanco: contraste calculado 2.31:1, visualmente tenue. No se observan emojis en las pantallas de predicción. |
| F6 | Aprobada | Prioridades acompañadas por títulos y textos de alcance, no solo por color. |
| G1 | Aprobada | Pantallas recorridas sin P50, P90, baseline, HTTP o ERR_. |
| G2 | Aprobada | Importes con S/, coma para miles y punto decimal. |
| G3 | Aprobada | «Al punto» y «Esperando tus primeras ventas» vistos realmente; los otros dos nombres comprobados en las pruebas de componentes. No se generaron locales reales en todos los niveles intermedios. |
| G4 | Aprobada | Fechas y días en español; 30/11/2026 lunes y 06/12/2026 domingo. |
| G5 | Aprobada | Mariscos: BD y API 117.900 kg × S/45 = S/5,305.50, proveedor ...0411; coincide con la tarjeta. En la semana final de tres días: 52.9 kg, S/2,380.50. |

## Fallos reproducibles y observaciones

1. **C5 — cantidad inválida sustituida silenciosamente.** Administrador → nueva semana → Preparar compra → escribir `-1` en mariscos → Registrar compra de Mercado Mayorista. El formulario recibe 52.9 kg. Se espera impedir la acción o corregir y explicar el valor antes de continuar. Sin error HTTP porque se envía la cantidad sugerida válida.
2. **C12 — precio y subtotal incoherentes sin proveedor.** Crear insumo sin proveedor con stock 0, mínimo 2 L y costo unitario 10; recalcular cinco días. La tarjeta estima S/20 y el total general S/13,977.96; Preparar compra lo considera «Sin precio» y suma S/13,957.96. El PDF muestra precio S/0 y subtotal S/20. Evidencia local conservada en `doc-2u/evidencias/manual-prediccion-20261129/`: `antes-limpieza-compra.pdf`, `antes-limpieza-compra.xlsx`, `antes-limpieza-ultimo-admin.json` y `compra-pagina1.png`. Estos archivos no se incluyen en Git. El fixture ya se retiró.
3. **A4 — segmentos visibles en nivel final.** En escritorio, tableta y móvil, «Al punto» conserva cuatro barras cobre pese a que la API devuelve progreso nulo. El smoke del backend pasa esa comprobación: no detecta lo dibujado por el frontend.
4. **F5 — etiquetas tenues.** Platos de la semana → tarjetas de favoritos: texto cobre sobre blanco, contraste 2.31:1. La captura visual se inspeccionó durante la sesión.
5. **Preparación incompleta — NaN en baseline.** Antes de completar el historial se guardaron ejecuciones con filas baseline NaN y la respuesta falló al serializar JSON. En los registros consta `RuntimeWarning: Mean of empty slice` seguido de `ValueError`. Con el historial completo las 140 filas usan modelo y son válidas. Request-id observado del servicio: `028f5810-8712-4123-b021-bcc5c531d282` (carga del modelo en ese recorrido). No se capturó el X-Request-Id HTTP de la respuesta fallida del navegador, por lo que no debe confundirse con aquel.

Las capturas se revisaron en la conversación. No se guardaron archivos de capturas UI independientes; sí se conserva el PNG renderizado del PDF. No se corrigió código de aplicación: esta ejecución fue de pruebas.

## Evidencias y estado final

- Preparación terminada: 730 días, 39,076 ventas, 302,718 unidades; rango 2024-11-29 a 2026-11-28. La carga inicial tardó aproximadamente once minutos, más que los cuatro indicados por la guía.
- Smoke oficial: **99 comprobaciones aprobadas**, ejecutado con `SMOKE_DESPLIEGUE=1`, `SMOKE_PROYECTO=restaurantcloud-qa`, `SMOKE_URL=http://localhost`, `--rapido --conservar`. La caída se omitió en ese script porque ya se había realizado manualmente.
- Documento de resultados para compartir por Git: este informe. La guía de instalación utilizada es [guia-testers.md](../docs/guia/guia-testers.md).
- Evidencias locales del smoke: `doc-2u/evidencias/smoke-pronostico/20261129-180152/resumen.md` y los archivos del mismo directorio.
- Contraste adicional y exportaciones locales: `doc-2u/evidencias/manual-prediccion-20261129/`. Estas dos carpetas siguen excluidas de Git y no forman parte de los documentos compartidos.
- Limpieza: retirados el insumo sin proveedor, la sede SMOKE, la caja/comprobante E4 y las solicitudes/recomendaciones auxiliares del QA nuevo. Restaurada la fecha de recepción original. Se conserva la compra QA-20261129-01 y su stock ingresado, para que el resultado guardado siga siendo revisable.
- Semana final nueva: nivel API 3, cobertura 3, 140 filas `modelo`, demanda semanal 3164.9, compra estimada S/5,059.24, 16 líneas pendientes; las bebidas ya repuestas no requieren compra inmediata.
- Quince servicios QA activos: trece healthy y queue/scheduler running sin healthcheck. Desarrollo: API `/up` devuelve 200. El tamaño temporal del navegador se restauró.
- No ejecutados: apertura del XLSX en Excel/LibreOffice de escritorio; downgrade completo mediante facturación; atraso real del consumidor; caducidad de sesión por reloj; creación de sedes en niveles 1 y 2. Estos límites están distinguidos en la matriz.

## Cómo volver a usar este QA

Desde `restaurantcloud/`, los scripts diarios sin parámetros adicionales usarían el `.env` original, así que para este entorno independiente usar:

```powershell
docker compose -p restaurantcloud-qa -f docker-compose.prod.yml --env-file .env.qa up -d
docker compose -p restaurantcloud-qa -f docker-compose.prod.yml --env-file .env.qa ps
$env:COMPOSE_PROJECT_NAME = 'restaurantcloud-qa'
.\scripts\qa-preparar.ps1 -EnvFile .env.qa
```

Aplicación: `http://localhost`. Administrador: `admin@aurea.local` con la contraseña demo de la guía. Mailpit QA: `http://localhost:18025`.

## Correcciones posteriores (18/12/2026)

Corregidos A4, C5, C12, F5 y la observación de F2, y blindado el NaN del baseline. Todos esos casos se repitieron en navegador el 18/12/2026 y pasaron (ver «Cierre» al final).

- **A4:** el nivel «Al punto» ya no dibuja la barra de avance (`IndicadorNivel.tsx`).
- **C5:** una cantidad inválida deshabilita «Registrar compra» del proveedor y las descargas, con aviso bajo el campo; ya no se sustituye por la sugerida. Con 0 la línea se descarta.
- **C12:** un insumo sin proveedor tiene `costo_estimado` 0; la tarjeta, la compra, el Excel y el PDF muestran «Sin precio» y el total no lo suma.
- **F5/F2:** «Segundo» y «Tercero» pasan a azul marino; la cifra de los favoritos no se parte en dos líneas.
- **NaN del baseline:** los valores no finitos se guardan en 0 con una advertencia en el registro, en lugar de fallar al serializar.
- Pruebas: 115 de frontend (admin) y 36 de `PronosticoReposicionTest` pasan; `tsc` sin errores. La prueba nueva del servicio de pronóstico no corrió completa porque requiere `TEST_DATABASE_URL`; se verificó la función aislada.

## Cierre de las pruebas manuales (18/12/2026)

Con el rediseño de «Planificar la semana», el menú «Exportar», la exportación de solo lo elegido y la reserva de seguridad, se repitieron en navegador todas las pruebas de la guía y pasaron: A4, A8, C5, C5b, C5c, C12, C12b, C12c, F2, F5, R1, R2, R3, N1 a N14, E4 y E5. Quedaron así:

- **C12b, C12c y la parte visual del Excel y el PDF:** verificadas a mano por quien dirige las pruebas.
- **R1 y N11:** con una sede de prueba nueva y sin ventas (niveles 0, 1 y 2 reales con 0, 6 y 30 días de ventas) y con una semana sin reserva que sumar.
- **E4:** con una sede de prueba cuyo historial se recibió el 10/12 y un comprobante del POS posterior. El aviso «No vemos ventas desde el jueves 10» sale con las dos condiciones, y no sale si el POS no tiene ventas nuevas.
- **E5:** el plan Starter se probó cambiando `empresa.plan_id` en la base: la invitación aparece en las tres pantallas y, al volver a Pro, la pantalla recupera sus datos. Desde «Cambiar plan» el descenso queda programado para el fin del período pagado, y la renovación que lo aplica falló porque el cliente de Stripe de siembra (`cus_local_aurea`) no existe en Stripe; esa parte no se pudo comprobar.
- **Hallazgo corregido durante las pruebas:** la barra de compra contaba «Sin proveedor registrado» como un proveedor más.
- Todo lo creado para probar (sedes, usuarios, ventas, comprobantes, la suscripción de ÁUREA) se borró o se restauró al terminar.
