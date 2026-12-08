# Sistema de diseño UI — `restaurantcloud/apps/web`

> **Qué es:** las reglas vigentes para crear o revisar cualquier vista. Es la norma; no lleva seguimiento de tareas.
> **Marca (colores, fuentes, lema):** [`01_IDENTIDAD_AUREA.md`](./01_IDENTIDAD_AUREA.md).
> **Estado de la migración del código a estas reglas:** [`03_PLAN_REFACTOR_UI.md`](./03_PLAN_REFACTOR_UI.md).
> **Verificación automática:** `npm run check:ui` (reglas marcadas con su identificador).

Cada regla tiene un identificador para citarla en PRs y revisiones.

---

## 1. Tipos de superficie

| Superficie | Dónde | Tema |
|---|---|---|
| **Pública / cliente QR** | Landing, login, carta digital, comprobante `/c/{token}` | Claro, marca ÁUREA completa |
| **Consola** | Admin de sede, Propietario, SaaS | Claro, paleta cálida (marfil, champán, cobre, navy) |
| **Terminal** | Mozo, Cocina (KDS), Caja | Claro; el **KDS es oscuro** por decisión explícita |

---

## 2. Reglas

### 2.1 Color

- **C1 — Paleta de marca inmutable:** `aurea-navy`, `aurea-copper`, `aurea-champagne`, `aurea-ivory` (valores en `01`).
- **C2 — Neutros.** En consolas y superficies públicas se usan los colores de marca (marfil de fondo, bordes `aurea-champagne/70`, texto `aurea-navy` con opacidad). La escala `tinta` (derivada de navy) es **solo para el KDS oscuro**. No se usan `slate`, `sky`, `indigo`, `purple`, `violet` ni `teal`.
- **C3 — Colores de estado únicos y semánticos.** Ningún otro color expresa estado:

  | Token | Uso | Base |
  |---|---|---|
  | `estado-ok` | disponible, pagado, listo | emerald |
  | `estado-alerta` | en espera, por vencer | amber |
  | `estado-error` | agotado, anulado, error, tiempo vencido | rose |
  | `estado-info` | informativo, en preparación | navy / tinta |

  Patrón: fondo tenue + texto oscuro + borde suave, **siempre con icono y texto** (nunca solo color). Se materializa con `EstadoBadge`.
- **C4 — El cobre no es color de texto pequeño** sobre marfil o blanco; va en iconos, bordes y acentos.
- **C5 — Un solo tema por superficie, sin depender del SO.** `darkMode: 'class'`; no se escriben variantes `dark:`. El tema oscuro del KDS se logra con la prop `tema="oscuro"` de los componentes base y fondos `aurea-navy` / `tinta-950`.

### 2.2 Tipografía

- **T1 — DM Serif Display** solo en: marca, H1/H2 de página, títulos de modal, cifras de indicadores y títulos de estado vacío. En consolas y terminales se usa `font-serif font-bold` (el negro sintetizado `font-black` está prohibido). Prohibido en botones, tablas, inputs, badges y cabeceras de terminal.
- **T2 — DM Sans** para el resto de la interfaz operativa.
- **T3 — Tamaños mínimos:** 12 px (`text-xs`) para metadatos; 14 px (`text-sm`) para texto secundario legible; 16 px en inputs móviles (evita el zoom automático de iOS). Prohibidos `text-[9px]`, `text-[10px]` y `text-[11px]`.
- **T4 — `font-mono` solo en datos tabulares donde importe la alineación** (correlativos, RUC). Para importes y cifras, `tabular-nums` con DM Sans.
- **T5 — Mayúsculas** solo en etiquetas cortas (≤ 3 palabras) con `tracking-wide`; nunca en frases ni botones.

### 2.3 Responsive

| Superficie | Móvil `< 768` | Tablet `768–1023` | Escritorio `≥ 1024` |
|---|---|---|---|
| Pública / QR | 1 columna, `max-w-xl`, tarjetas horizontales, bottom sheets | 2 columnas | `max-w-7xl`, grilla 3–4 col o maestro-detalle 4/8 |
| Consola | Barra mínima + menú; tablas → lista de tarjetas | Sidebar colapsable | Sidebar fijo `w-64` + contenido a **ancho completo** |
| Terminal | Mozo prioritario; Cocina y Caja con degradación digna (1 col) | **Objetivo principal** (tablet horizontal) | Grilla densa 3–4 col |

- **RS1 — Mobile-first.** Clases base para móvil; `md:`/`lg:` para ampliar.
- **RS2 — Sin anchos fijos en píxeles** (`w-[420px]`), salvo drawers con `max-w-full`.
- **RS3 — Sin scroll horizontal de página a 360 px.** Tablas anchas: patrón dual con `ListaResponsive` (tabla en `md:`, tarjetas en móvil). Referencia: `TenantsTablaDesktop` / `TenantCardMobile`.
- **RS4 — Modales:** bottom sheet a ancho completo en móvil (alto máx. `90dvh`, scroll interno); centrado `max-w-lg`–`max-w-3xl` desde `md:`. Cabecera y pie de acciones siempre visibles.
- **RS5 — Objetivos táctiles ≥ 44×44 px** (`min-h-11`) en terminales y móvil; separación mínima de 8 px.
- **RS6 — `dvh` en lugar de `vh` / `min-h-screen`** en terminales y modales.
- **RS7 — Zoom permitido:** viewport `width=device-width, initial-scale=1`, sin `maximum-scale` ni `user-scalable=no`.
- **RS8 — Puntos de control** para validar cada pantalla: **360, 768, 1024, 1280 y 1536 px**.
- **Grillas de tarjetas:** 1 columna móvil, 2 en `md`, 3 en `lg`; el KDS añade 4 en `xl`.
- **Tarjeta dual** (ej. plato): fila con imagen lateral en móvil, tarjeta vertical con imagen superior desde `lg:` (`flex-row lg:flex-col`), sin duplicar componentes.

### 2.4 Iconografía — cero emojis

- **I1 — Prohibidos emojis y pictogramas Unicode** (`✓ ⚠ ⚡ 🔥 🟢 …`) en JSX, `title`, `aria-label`, toasts y botones. Se permiten en comentarios y en datos de servicios mock.
- **I2 — Fuente única: `lucide-react`.** Tamaños: `w-4 h-4` en texto/botón, `w-5 h-5` en acciones táctiles, `w-6 h-6` en cabeceras, `w-10`–`w-12` en estados vacíos.
- **I3 —** Icono decorativo con `aria-hidden="true"`; si es el único contenido de un botón, el botón lleva `aria-label` (`IconButton` lo exige).
- **I4 — Semáforos** (`🟢🔴🟡`) se sustituyen por `EstadoBadge` (punto de color + texto).
- **I5 — Datos con emoji de servicios mock** no se editan: la UI no los renderiza y resuelve su icono con un diccionario propio en la capa de componentes.
- **I6 — Sin pseudo-botones con corchetes** (`[ Acción ]`).

| Emoji | Lucide | Emoji | Lucide |
|---|---|---|---|
| ✓ | `Check` / `CheckCircle2` | ✕ | `X` |
| ⚠ | `AlertTriangle` | 🚫 | `Ban` |
| ⚡ | `Zap` | 🛑 | `OctagonAlert` |
| ⏱ 🕒 | `Timer` / `Clock` | ⏳ | `Hourglass` |
| 🔥 | `Flame` | 🚨 | `Siren` |
| 📱 | `Smartphone` | 💡 | `Lightbulb` |
| 🔗 | `Link2` | ↳ ➔ | `CornerDownRight` / `ArrowRight` |
| 🎉 | `CheckCircle2` | 🧾 | `Receipt` |
| 👤 | `User` | 🍽 | `UtensilsCrossed` |
| 🌐 | `Globe` | 🔔 🛎 | `Bell` / `ConciergeBell` |
| ✉ 📧 | `Mail` | 🔒 🔑 | `Lock` / `KeyRound` |
| ➗ ✂ | `Divide` / `Scissors` | 📝 | `NotebookPen` |
| 📅 | `CalendarDays` | 💵 💳 🏦 | `Banknote` / `CreditCard` / `Landmark` |
| 🔄 ↺ | `RefreshCw` / `RotateCcw` | 📍 📞 | `MapPin` / `Phone` |
| ☰ | `Menu` | ⚙ | `Settings` |
| 🚀 👑 ✨ | Eliminar (decorativos) | 🟢🔴🟡🔵⚪ | `EstadoBadge` |

### 2.5 Limpieza y densidad

- **L1 — Una sola fuente por dato de contexto.** Usuario, sede, hora y conectividad se muestran una vez; las páginas no los repiten (la sede ya está en la sidebar).
- **L2 — Sin datos inventados.** Usuario, rol y sede salen de `useAuthStore().usuario`; la hora, de un reloj real. Sin dato, no se muestra.
- **L3 — Widgets de demo/QA** (`Demo*Widget`, `BetaCredentialsWidget`) solo dentro de `<SoloDemo>` (visibles con `import.meta.env.DEV` o `VITE_SHOW_DEMO_WIDGETS === 'true'`).
- **L4 — Sin códigos de caso de uso en la interfaz** (`CU-XXX-NN`); solo en comentarios.
- **L5 — Lenguaje de usuario, no técnico.** Ni códigos HTTP (`409`), ni códigos de error (`ERR_…`), ni IDs internos, ni coordenadas, ni términos como «RLS», «SSE» o «Chime». Ej.: «409 Conflicto» → «Turno pendiente de cierre»; «Chime ON» → «Sonido activado».
- **L6 — Una acción primaria por vista o modal** (navy sólido). Las secundarias van en `outline` (fondo blanco, borde cobre); las destructivas, en tono `estado-error`. `ghost` solo para iconos dentro de tarjetas o tablas. Ningún botón del color del fondo.
- **L7 — Una acción, un lugar.** Si una acción vive en su contexto (ej. «+ Ambiente» en la barra de ambientes), no se repite en el encabezado.
- **L8 — Sin relleno decorativo:** ni migas de pan que no reflejen navegación real, ni paneles laterales decorativos, ni indicadores repetidos entre la página y sus paneles.
- **L9 — Animaciones con propósito.** `animate-ping`/`animate-pulse` permanentes solo en alertas que exigen acción; respetar `prefers-reduced-motion` (`motion-safe:`). No usar clases de animación no definidas en `tailwind.config.ts`.

### 2.6 Navegación y acceso

- **NV1 — Toda ruta privada** pasa por `<RequireRole roles={[…]}/>`. Sin sesión → `/login?next=<ruta>`; rol incorrecto → home de su rol.
- **NV2 — Acceso estricto por rol y home único** (`HOME_POR_ROL` en `router/accesoPorRol.ts`, usado por login, activación, registro y guards):

  | Rol | Home | Acceso |
  |---|---|---|
  | `admin_saas` | `/saas/tenants` | Solo `/saas` |
  | `propietario` | `/propietario/sedes` | Su consola; entra a la administración de una sede desde «Mis sedes» |
  | `admin_local` | `/admin/plano-mesas` | Solo administración de sede |
  | `mozo` | `/mozo/mesas` | Solo su terminal |
  | `cocina` | `/cocina/kds` | Solo su terminal |
  | `cajero` | `/cajero/pos` | Solo su terminal |

- **NV3 — Salida visible siempre.** Toda pantalla autenticada ofrece «Cerrar sesión» en ≤ 2 toques: pie de la sidebar (consolas) o `BotonSalir` en la cabecera de cada terminal. Se usa el hook `useCerrarSesion`.
- **NV4 — Terminales sin enlaces a otras áreas.** Sin «Panel Admin» ni conmutador de terminales; cada terminal trae su propia cabecera (el `TerminalLayout` no pinta una).
- **NV5 — Menú lateral por rol, no por URL.** El propietario dentro de una sede ve el menú de administración más un enlace fijo «Volver a mis sedes».
- **NV6 — «Atrás» jerárquico.** Las subpantallas muestran «Volver a <padre>» con destino fijo vía `ROUTES` (no `navigate(-1)`); `PageHeader` admite la prop `volver`.
- **NV7 — El logo de una consola lleva al home del rol**, no a la landing.
- **NV8 — Sin rutas muertas ni duplicadas;** los alias se resuelven con `<Navigate replace>`.
- **NV9 — Solo `ROUTES`** en `navigate()` y `<Link>`; nunca rutas literales.
- **NV10 — Los placeholders («Próximo entregable») no son destino de login ni enlace principal del menú.**

### 2.7 Los 5 estados de una vista con datos remotos

1. **Carga** → `Skeleton` con la forma del contenido (no spinners a pantalla completa).
2. **Con datos** → contenido.
3. **Vacío** → `EstadoVacio`: icono, título, una frase y CTA si aplica.
4. **Error** → `EstadoError`: mensaje claro y «Reintentar», que llama a la misma función de carga.
5. **Conflicto** → modal o banner con la decisión que debe tomar el usuario.

Las acciones destructivas o de archivado abren `ModalConfirmacion`; no se usa `window.confirm` ni `alert()` (se usa `useToast`).

### 2.8 Accesibilidad

- **A1 — Foco visible** en todo elemento interactivo: `focus-visible:ring-2 ring-aurea-copper ring-offset-2` (definido globalmente).
- **A2 — Modales accesibles:** `role="dialog"`, `aria-modal`, `aria-labelledby`, cierre con Esc, foco atrapado y devuelto (lo resuelve `useCapaModal` dentro de `Modal`/`Drawer`).
- **A3 — Contraste AA:** 4.5:1 para texto normal, 3:1 para texto grande e iconos.
- **A4 — El estado nunca se comunica solo con color** (ver C3, I4).
- **A5 — Elementos interactivos reales** (`<button>`, `<Link>`), no `div` con `onClick`.

---

## 3. Componentes base (`src/components/ui/`, importar desde `@/components/ui`)

Presentacionales: reciben props y callbacks, no llaman a servicios. Usarlos en lugar de clases sueltas.

| Componente | Para qué | Notas |
|---|---|---|
| `Button` | Acciones | Variantes `primary`, `secondary`, `outline`, `ghost`, `danger`; `leftIcon`, `loading`; `type="button"` por defecto (el submit se declara, con `form={id}` si está en el pie de un modal); prop `tema`. |
| `IconButton` | Acción solo icono | `aria-label` obligatorio. |
| `Modal`, `ModalConfirmacion` | Diálogos | Bottom sheet en móvil; prop `barra` para pasos o resumen fijo bajo la cabecera. |
| `Drawer` | Paneles laterales | Hoja completa en móvil. |
| `EstadoBadge` | Estados | Tonos `ok`, `alerta`, `error`, `info`, `neutro`; pastilla rellena con punto, sin borde. |
| `PageHeader` | Encabezado de página | `icono` (bloque navy), título serif, descripción, acciones, `volver`, `compacto` para terminales. |
| `TarjetaIndicador` | Cifras clave | Tarjeta blanca con borde del tono, rótulo en mayúsculas, cifra en serif con unidad. |
| `Skeleton`, `EstadoVacio`, `EstadoError` | Los 5 estados | Ver 2.7. |
| `ListaResponsive` / `DataTable` | Tablas | Patrón dual RS3; `cabecera` para alojar los filtros dentro de la tarjeta. |
| `Pestanas`, `CampoBusqueda`, `Paginacion` | Filtros y paginación | `Paginacion`: rango, tamaño de página y anterior/siguiente. |
| `ToastProvider` + `useToast` | Avisos | Montado en `main.tsx`; abajo-centro en móvil, arriba-derecha en `md:`. |
| `SoloDemo` | Widgets de demo | Regla L3. |
| `BotonSalir` | Cerrar sesión en terminales | Dentro de la cabecera de cada terminal. |

**Convenciones visuales de consola:**

- Tabla: estado en `EstadoBadge` de solo lectura; el cambio de estado va en un `IconButton` dentro de las acciones de la fila. Conteos y unidades en etiqueta `rounded-lg` con borde champán.
- Indicadores: `TarjetaIndicador`; no repetir como tarjetas lo que ya dice la descripción de la página.
- Vistas espaciales (plano de mesas): una sola tarjeta con barra superior de selector y controles, lienzo sobre `aurea-ivory` y simbología breve abajo; el color de estado va en el elemento (fondo `-50`, borde `-300`) y en su `EstadoBadge`.
- Los filtros van dentro de la tarjeta de la tabla.

---

## 4. Checklist por PR

- [ ] `npm run build` y `npm run lint` sin errores.
- [ ] `npm run check:ui -- <rutas tocadas>` sin hallazgos.
- [ ] Revisado a 360 / 768 / 1024 / 1280 / 1536 px sin scroll horizontal (RS8).
- [ ] Objetivos táctiles ≥ 44 px en terminales y móvil (RS5).
- [ ] Sin emojis, códigos CU, `text-[9|10|11px]` ni `dark:`; sin `slate`/colores fuera de paleta.
- [ ] Usuario, sede y hora no duplicados (L1); sin jerga técnica (L5).
- [ ] Una acción primaria por vista (L6).
- [ ] Los 5 estados representados con componentes base (2.7).
- [ ] Navegación con `ROUTES` y salida visible (NV3, NV9).
- [ ] Foco visible y modales accesibles (A1, A2).
- [ ] Marca respetada: colores y tipografías de `01`.
