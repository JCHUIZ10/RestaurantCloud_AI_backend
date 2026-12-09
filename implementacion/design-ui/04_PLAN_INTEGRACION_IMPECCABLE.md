# Plan de integración de Impeccable (solo este proyecto)

> **Qué es:** pasos para probar la skill [Impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0) sin afectar otros proyectos. Documento temporal.
> **Estado:** pendiente; nada instalado.
> **Base:** README y documentación de impeccable.style consultados el 2026-12-09. El `SKILL.md` aún no se ha leído (paso 3).

## 0. Qué toca la instalación

| Elemento | Dónde | Alcance |
|---|---|---|
| Skill | `.claude/skills/impeccable/` | Proyecto |
| Configuración | `.impeccable/` | Proyecto |
| `PRODUCT.md`, `DESIGN.md` | Raíz del repositorio | Proyecto |
| Hooks (opcionales) | `.claude/settings.local.json` | Proyecto |
| Motor binario | `~/.impeccable/bin/` | **Carpeta de usuario** |

El motor se descarga fuera del repositorio. No activa la skill en otros proyectos, pero sí deja archivos en tu usuario.

Además, la skill usa red (catálogo de estilos y revisión diaria de actualizaciones) y envía telemetría anónima salvo que se desactive.

**No usar** `/plugin marketplace add`: esa vía no queda limitada al proyecto.

## 1. Preparación

1. Hacer commit de los cambios de documentación pendientes, para que el diff de la instalación se vea limpio.
2. Crear una rama de prueba (`chore/probar-impeccable`).
3. Añadir a `.gitignore`: `.claude/settings.local.json` y el bloque de `.impeccable` que publica el README.

## 2. Instalación sin hooks

Desde la raíz del repositorio:

```bash
npx impeccable install --providers=claude --scope=project --no-hooks
npx impeccable telemetry off
```

Sin hooks, la skill solo actúa cuando se la pide. Los hooks revisan cada edición de `.tsx`, `.ts` y `.css` y se ejecutan sin pedir aprobación; se evalúan después del piloto (`/impeccable hooks on`).

## 3. Revisión antes de usarla

1. `git status`: solo deben aparecer las rutas de la sección 0.
2. Leer `.claude/skills/impeccable/SKILL.md` y sus referencias: instrucciones que ejecutan comandos, uso de red y reglas que choquen con ÁUREA.
3. Si algo no convence, desinstalar (sección 7).

## 4. Contexto del proyecto

1. Recargar Claude Code y ejecutar `/impeccable init`.
2. En `PRODUCT.md`: producto, roles (propietario, admin de sede, mozo, cocina, caja, SaaS) y superficies.
3. `DESIGN.md` debe ser **un puntero**, no una copia:
   > La autoridad de diseño es `implementacion/design-ui/01_IDENTIDAD_AUREA.md` y `02_SISTEMA_DISENO_UI.md`. Ante cualquier conflicto, prevalecen. No introducir colores ni fuentes fuera de ellos.
4. No ejecutar `/impeccable document`: generaría reglas duplicadas.

## 5. Piloto

Pantalla: lista de mesas de Caja (`MonitorCajaPosView`).

1. `/impeccable critique` y `/impeccable audit`: solo diagnóstico.
2. Acordar el breve de pantalla (`02`, sección 4.8).
3. Probar un comando de cambio a la vez (`colorize`, `layout`, `animate`, `polish`) y revisar el resultado.
4. Respetar la zona congelada (`03`, sección 0).

## 6. Criterio para quedársela

- La pantalla mejora a tu juicio, comparada con capturas de antes y después.
- Sin colores ni fuentes ajenos a la marca.
- `npm run build`, `npm run lint` y `check:ui` en verde en lo tocado.
- Sin cambios fuera de la capa visual.

Si se adopta: decidir si `.claude/skills/impeccable/` se versiona en git.

## 7. Desinstalación

La documentación consultada no describe un comando. Manualmente:

1. Borrar `.claude/skills/impeccable/`, `.impeccable/`, `PRODUCT.md` y `DESIGN.md`.
2. Quitar sus hooks de `.claude/settings.local.json`, si se activaron.
3. Opcional: borrar `~/.impeccable/` (carpeta de usuario).
