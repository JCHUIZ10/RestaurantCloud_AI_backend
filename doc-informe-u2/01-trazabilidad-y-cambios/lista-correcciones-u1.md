# Lista de correcciones heredadas de la Unidad I

Checklist extraído de [../../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx](../../producto-documento/Plan_Correccion_Mejora_Informe_Unidad_II.docx) (secciones 2 y 4) para verificar antes de entregar el `.docx` final.

## 1. Correcciones de forma y redacción

| # | Ubicación en informe U-I | Dice | Debe decir / Acción | Estado |
|---|---|---|---|---|
| 1 | Portada | «Primer Avance» · «Repositorio y Enlace» | «Segundo Avance – Semana 11», fecha actualizada, URL real de GitHub, demo y enlace a `doc-informe-u2/04-apis-y-contratos/` | Pendiente en `.docx` |
| 2 | Índices (general, tablas, figuras) | Numeración desfasada respecto al texto | Regenerar automáticamente los 3 índices en Word antes de exportar a PDF | Pendiente en `.docx` |
| 3 | 1.8.2 a 1.8.4 | Justificación Tecnológico / Operativo / Económico | Justificación Tecnológica / Operativa / Económica | Pendiente en `.docx` |
| 4 | 1.9.2 (2.º objetivo) | «agilizar la toma de y preparación de pedidos» | «agilizar la toma y la preparación de pedidos» | Pendiente en `.docx` |
| 5 | 2.1 Antecedentes | `(Chiroque Huamanchumo, 2025) – luego editar` | Eliminar `– luego editar` | Pendiente en `.docx` |
| 6 | Tabla 77 e índice de tablas | `Fica_Compra` | `Ficha_Compra` | Pendiente en `.docx` |
| 7 | Figura 8 e índice de figuras | `Ejemplo del uso del rsl` | `Ejemplo del uso de RLS` | Pendiente en `.docx` |
| 8 | Título del Cap. V (ahora VIII) | `CAPTIULO V` | `CAPÍTULO VIII` | Pendiente en `.docx` |

## 2. Contradicciones y afirmaciones corregidas

| # | Problema detectado | Corrección a aplicar |
|---|---|---|
| 9 | Exclusión 1.9.4 niega Stripe pero Fig. 13 muestra Stripe Billing | Aclarar que Stripe se usa para la suscripción SaaS y que lo excluido es el cobro en línea a comensales |
| 10 | Exclusión 1.9.4 excluye el motor de IA | Retirar esa exclusión: en la Unidad II el motor de IA está integrado |
| 11 | Tabla 90 dice «Laravel 11/13» vs Fig. 9 «Laravel 11» | Unificar con la versión exacta de `restaurantcloud/apps/api/composer.json` |
| 12 | Dos diagramas de arquitectura (Fig. 7 y Fig. 9) y 4.6 sin texto | Eliminar Figura 9 y dejar el diagrama único de arquitectura distribuida en Cap. V (`03-diagramas/`) |
| 13 | 4.5 dice «13 migraciones» | Actualizar a la realidad consolidada: 9 scripts SQL (48 tablas) + 2 migraciones + Alembic + MongoDB |
| 14 | 5.2.8 reportaba 63 pruebas antiguas | Reportar las suites reales actuales (PHPUnit, pytest, vitest, smoke) con fecha |
| 15 | Tabla 94 sin «Datos de entrada» ni «Resultado obtenido» | Usar `07-pruebas-y-evidencias/casos-prueba-ampliados.csv` con ambas columnas |
| 16 | RLS en núcleo Laravel (`rc_app`) | Etapa 9 diferida: documentar honestamente el aislamiento en los 3 microservicios y `04_rls_security.sql`, dejando `rc_app` como mejora para Semana 16 |
