# ÁUREA — Identidad de marca

> **Qué es:** la identidad de marca. Cambia solo si cambia la marca.
> **Dónde se aplica a la interfaz:** [`02_SISTEMA_DISENO_UI.md`](./02_SISTEMA_DISENO_UI.md).
> **Fuente de verdad en código:** `restaurantcloud/apps/web/tailwind.config.ts` y `src/styles/globals.css`.

- **Marca:** ÁUREA (siempre con tilde).
- **Lema:** «Una experiencia para disfrutar» (texto exacto).
- **Concepto:** restaurante de carta variada; elegante, moderno, cálido y accesible. No asociar la marca a un único tipo de comida.
- **Logotipo aprobado:** bandeja/campana de servicio con vapor en forma de nube, en azul marino, cobre y tonos claros. Conservar variantes para fondo claro y oscuro.

## 1. Paleta oficial

Constantes de marca; no se modifican.

| Token Tailwind | HEX | RGB | Función |
|---|---|---|---|
| `aurea-navy` | `#0B2340` | 11, 35, 64 | Principal: cabeceras, fondos destacados, texto sobre fondo claro, botón principal |
| `aurea-copper` | `#D5A06F` | 213, 160, 111 | Acento: bordes, iconos, trazos y detalles |
| `aurea-champagne` | `#F4D7B0` | 244, 215, 176 | Complemento cálido: superficies destacadas, botón secundario, títulos sobre navy |
| `aurea-ivory` | `#FFF9F0` | 255, 249, 240 | Fondo base de páginas y tarjetas |

Combinaciones:

- Navy sobre marfil: texto principal (contraste 14.8:1).
- Navy + champán: secciones oscuras con detalles claros.
- Botón principal: fondo navy, texto marfil. Botón secundario: fondo champán, texto navy.
- Cobre **no** sirve para texto pequeño sobre marfil o blanco (contraste insuficiente): úsese en iconos, bordes y acentos.
- Los colores de estado e interacción no son parte de la paleta de marca; los fija el sistema de diseño (`02`, sección 2.1).

## 2. Tipografía oficial

| Familia | Peso | Uso |
|---|---|---|
| **DM Serif Display** | 400 | Marca, H1/H2, títulos editoriales, frases promocionales breves, portada de carta |
| **DM Sans** | 400, 500, 600, 700 | Todo lo demás: lema, navegación, párrafos, tarjetas, platos, precios, botones, formularios, mensajes, pie |

Regla: serif para atraer la atención, sans para leer e interactuar. El serif nunca va en párrafos extensos, campos de formulario, listados densos ni etiquetas pequeñas. No se incorpora una tercera familia sin razón funcional documentada.

### Escala para las páginas públicas y la carta

Valores de partida, ajustables tras pruebas responsive.

| Elemento | Fuente y peso | Escritorio | Móvil |
|---|---|---|---|
| Nombre «ÁUREA» en logo | Serif 400, mayúsculas, `tracking` 0.03–0.06em | 42–60 px | proporcional |
| Lema bajo el logo | Sans 400–500 | 14–18 px | 12–14 px |
| H1 / hero | Serif 400, interlineado 1.05–1.15 | 48–64 px | 34–42 px |
| H2 de sección | Serif 400 | 32–40 px | 27–32 px |
| H3 | Serif 400 (editorial) o Sans 600 (funcional) | 24–28 px | 21–24 px |
| Navegación | Sans 500–600 | 14–16 px | 15–16 px |
| Texto introductorio | Sans 400, interlineado 1.5–1.6 | 18–20 px | 17–18 px |
| Párrafos | Sans 400, interlineado 1.5–1.7 | 16–18 px | 16 px |
| Categorías (pestañas, chips) | Sans 600 | 16–18 px | 16 px |
| Nombre de plato | Sans 600 | 17–20 px | 17–18 px |
| Descripción de plato | Sans 400 | 14–16 px | 14–16 px |
| Precio | Sans 600–700 | 17–20 px | 17–18 px |
| Botones | Sans 600 | 15–16 px | 15–16 px |
| Formularios | Sans: label 500, campo 400 | 15–16 px | 16 px |
| Mensajes y validaciones | Sans 400–600 | 14–16 px | 14–16 px |
| Pie y contacto | Sans 400–500 | 14–16 px | 14–16 px |
| Frase promocional | Serif 400, uso puntual | 28–44 px | 24–32 px |

Las pantallas operativas (consolas y terminales) usan las reglas de `02`, que adapta esta escala a interfaces densas.

## 3. Coherencia

1. Mantener el logotipo y los tonos oficiales.
2. Escribir «ÁUREA» con tilde y respetar el lema exacto.
3. Respetar la jerarquía H1 → H2 → H3; no usar títulos solo para agrandar texto.
4. Mayúsculas solo para marca y etiquetas cortas.
5. Verificar contraste y estados de interacción antes de cerrar un diseño.
6. Los tokens de Tailwind son la fuente única de verdad; no duplicar HEX en componentes.
7. Si cambia una decisión de marca, actualizar este documento y luego `tailwind.config.ts`.

## 4. Fuentes web

Cargadas desde Google Fonts en `index.html`: `DM Sans` (400, 500, 600, 700) y `DM Serif Display`, con `display=swap`. Para producción conviene alojarlas localmente tras revisar licencia, rendimiento y privacidad.
