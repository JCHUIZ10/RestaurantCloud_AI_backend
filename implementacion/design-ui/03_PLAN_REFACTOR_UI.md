# Plan de refactorización UI — seguimiento

> **Qué es:** el estado y las etapas pendientes para llevar el frontend a las reglas de [`02_SISTEMA_DISENO_UI.md`](./02_SISTEMA_DISENO_UI.md). Es un documento **temporal**: se elimina cuando el refactor termine.
> **Alcance físico:** únicamente `restaurantcloud/apps/web/`.
> **Medición del estado:** `npm run check:ui` (resumen de `src/`) o `npm run check:ui -- <ruta>` (detalle; falla si hay hallazgos).

---

## 0. Frontera de trabajo

La integración con la API está cerrada. Todo el refactor es **presentacional**: cualquier cambio que altere qué datos se envían o reciben queda fuera de alcance.

| Zona | Estado | Regla |
|---|---|---|
| `src/services/**` | **Congelado** | Solo se consumen sus métodos. |
| `src/modules/*/services/**` (mocks) | **Congelado** | No editar, aunque tengan emojis en datos de prueba. |
| `src/types/**` (DTOs) | **Congelado** | No añadir, quitar ni renombrar campos. |
| `src/stores/authStore.ts` | **Congelado** | Se puede leer y llamar a `logout()`; no cambiar su lógica. |
| `src/shared/utils/**` | **Congelado** | Formatos de negocio. |
| Handlers de páginas que llaman a servicios | **Firma y payload congelados** | Se puede mover el JSX que los dispara, nunca los argumentos que pasan al servicio. |
| `components/**`, `modules/*/components/**`, `modules/*/pages/**` (JSX y `className`), `router/**`, `components/layout/**`, `tailwind.config.ts`, `globals.css`, `index.html` | **Editable** | Objeto del refactor. |

**Prueba antes de cada PR:** `git diff --stat` no debe mostrar archivos de `src/services`, `src/modules/*/services`, `src/types`, `src/stores` ni `src/shared/utils`.

---

## 1. Estado

### Hecho

| Etapa | Resultado |
|---|---|
| **0 — Base** | `darkMode: 'class'`, escala `tinta`, tokens `estado-*`, `focus-visible` global, `reduced-motion`, viewport sin bloqueo de zoom, `SoloDemo` y `check:ui`. |
| **1 — Navegación y acceso** | `RequireRole` en todos los árboles privados, `?next=` en login, `HOME_POR_ROL`, `useCerrarSesion`, menú por rol, acceso estricto por rol (sin conmutador de terminales), `/carta` corregido. `TerminalLayout` sin cabecera: cada terminal trae la suya con `BotonSalir`. |
| **2 — Componentes base** | Catálogo completo en `02`, sección 3. Piloto de consola `AdminCategoriasPage` y de terminal `CocinaStockRapidoPage`, ambos con `check:ui` en 0. |
| **6 (parcial) — Páginas de Admin** | Las páginas de Productos, Categorías, Insumos, Proveedores, Compras, Personal, Plano de mesas, Horario, Métodos de pago y Configuración KDS pasan `check:ui` a nivel de página. Quedan con restos: Promociones (10), Flujo de caja (4), Anulaciones (1). |

### Pendiente (hallazgos de `check:ui` por módulo)

| Módulo | Hallazgos | Etapa |
|---|---:|---|
| `mozo` | 1 262 | 5 |
| `caja` | 1 187 | 4 |
| `admin` (sobre todo `components/`) | 1 009 | 6 |
| `propietario` | 404 | 6 |
| `cliente` | 191 | 7 |
| `cocina` | 184 | 3 |
| `saas` | 88 | 6 |
| `components/` (compartidos y layouts) | 45 | transversal |
| `auth` | 30 | 7 |
| **Total `src/`** | **4 405** | |

Por regla: color fuera de paleta (C2) 2 501, texto < 12 px (T3) 1 076, `dark:` (C5) 603, emojis (I1) 184, códigos `CU-` (L4) 30, rutas literales (NV9) 11.

---

## 2. Etapas pendientes

Cada etapa es mergeable por separado, deja `npm run build` y `npm run lint` en verde y no toca la zona congelada. Las etapas 3, 4 y 5 son independientes entre sí.

### Etapa 3 — Terminal de Cocina (KDS)

1. Una sola barra de cabecera + una fila de filtros en `KdsHeader`; reloj, conexión, sonido y usuario una sola vez (L1).
2. `KdsTicketCard`: sin emojis ni corchetes (I1, I6); acciones como `Button` táctil de 48 px; tiempo con `EstadoBadge` según semáforo.
3. Tema oscuro explícito (`tema="oscuro"`, `aurea-navy` / `tinta`); eliminar `slate-*` y `dark:` del módulo.
4. Grilla 1 col `< md`, 2 `md`, 3 `lg`, 4 `xl`.
5. Modales (`ModalDetalleComanda`, `ModalDisponibilidadPlatos`, `ModalHistorialDespachados`, `ModalAlertaParadaFogones`) → `Modal` base; `ToastAlertaStock` → `useToast`.

**Hecho cuando:** en 1024×768 se ven ≥ 2 filas de tickets sin scroll; `check:ui src/modules/cocina` en 0.

### Etapa 4 — Terminal de Caja

1. Quitar la cabecera duplicada de `MonitorCajaPosView` (cajero, sede y estado ya están en la barra de turno); dejar solo métricas.
2. Métricas en 2 col móvil / 4 col `md`, `tabular-nums`, etiquetas ≥ 12 px.
3. Lista de mesas: tarjeta con `EstadoBadge` y **una** acción primaria según estado (L6); secundarias en menú.
4. Modales de alto volumen (`ModalCobroFiscalPos`, `ModalEmisionNotaCredito`, `ModalHistorialComprobantesPos`, `ModalArqueoConteo`, y los de cierre) → `Modal` base, bottom sheet en móvil, pasos con indicador. **Solo JSX y estilos**: los handlers que arman el payload no se tocan.
5. Lenguaje de usuario (L5): «409 Conflicto» → «Turno pendiente de cierre».
6. `CajeroTurnoCierrePage`: «Volver a caja» y «Cerrar sesión» coherentes (NV6).

**Hecho cuando:** un cobro completo se hace en 768 px sin scroll horizontal ni botones ocultos tras el teclado; `check:ui src/modules/caja` en 0.

### Etapa 5 — Terminal de Mozo

1. `MozoMesasPage` y `MesaInspeccionDrawer`: emojis → lucide; drawer → `Drawer` base.
2. Plano de mesas: grilla fluida, mesas ≥ 64 px, leyenda con `EstadoBadge`.
3. Comanda: catálogo + ticket en 2 paneles desde `lg`; ticket como bottom sheet con resumen fijo en móvil.
4. Precuenta y dividir cuenta: pasos claros, botones fijos abajo.
5. «Volver a mesas» jerárquico con `ROUTES`.

**Hecho cuando:** el flujo mesa → comanda → precuenta funciona con una mano a 360 px; `check:ui src/modules/mozo` en 0.

### Etapa 6 — Consolas Admin, Propietario y SaaS

Un PR por lote. Por pantalla: `PageHeader`, tabla dual (RS3), modales base, `EstadoBadge`, 5 estados, sin emojis / CU / `dark:`, y colores de marca en lugar de `slate`.

1. **Admin — cierre de lo pendiente:** componentes de `modules/admin/components` (flujo de caja, anulaciones, promociones, etc.).
2. **Propietario:** sedes, administradores, suscripción, cambiar plan, registro.
3. **SaaS:** tenants y onboarding.

### Etapa 7 — Público y cliente QR

1. `Navbar` / `PublicLayout`: enlaces válidos, un CTA destacado, footer sin jerga técnica («PostgreSQL RLS», «Latencia < 25 ms»).
2. `CartaDigitalPage`, `PlatoCard`, `PlatoModal`: tarjeta dual (fila en móvil, tarjeta en `lg`); bottom sheet para el detalle. Tipografía de `01` (nombre de plato en Sans 600).
3. Comprobante digital: revisar tamaños mínimos y botones táctiles.
4. `LoginPage`: `BetaCredentialsWidget` bajo `SoloDemo`.

### Etapa 8 — Cierre

1. `npm run check:ui -- --estricto` en verde en todo `src/`.
2. Recorrido de la matriz de navegación (sección 3) y de los 5 anchos RS8.
3. Eliminar componentes UI huérfanos (`Card`, `TiltCard`, `PlaceholderView`… si ya nadie los usa); nunca servicios.
4. Borrar este documento.

---

## 3. Matriz de verificación de navegación

| Escenario | Resultado esperado |
|---|---|
| Sin sesión, abrir `/cajero/pos` | Redirige a `/login?next=/cajero/pos`; tras el login de cajero vuelve a `/cajero/pos`. |
| Cocina abre `/admin/carta` | Redirige a `/cocina/kds`. |
| Mozo en terminal | Sin conmutador ni «Panel Admin»; ve «Salir». |
| Cajero en el modal de apertura pulsa «Cerrar sesión» | Sesión limpia y vuelve a `/login`. |
| Cualquier rol cierra sesión y pulsa «Atrás» | No vuelve a la pantalla privada. |
| Propietario entra a una sede | Menú de administración + «Volver a mis sedes». |
| Login de propietario | Llega a `/propietario/sedes`. |
| Logo en consola | Lleva al home del rol. |
| Enlaces del navbar público | Ninguno termina en la landing por ruta inexistente. |

---

## 4. Decisión pendiente

**Marca visible por superficie.** Conviven «RestaurantCloud AI» (navbar, consolas, KDS) y «ÁUREA» (`<title>`, identidad). Propuesta: plataforma SaaS (landing, login, consola SaaS) = RestaurantCloud; superficies del restaurante (carta QR, comprobante, terminales) = nombre del local de la sesión, con ÁUREA como identidad visual de la demo. Confirmar antes de la Etapa 7.
