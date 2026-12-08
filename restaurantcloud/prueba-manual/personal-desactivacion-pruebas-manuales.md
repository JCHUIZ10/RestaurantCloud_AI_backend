# Pruebas manuales: desactivación de personal (Personal 4B)

Lista para comprobar a mano la desactivación segura de un colaborador desde **Admin → Personal**. Cada prueba tiene un **paso**, lo que **debes ver** y una casilla para marcar.

- **Ya probado por código:** 5 pruebas del núcleo (`PersonalDesactivacionTest`): reasignación de mesas, sustituto inválido, caja abierta, sesión revocada, reactivación y otra sede. Hay además 2 pruebas del modal. La suite completa del núcleo (737) y la del frontend (247) pasan.
- **Lo que esta lista añade:** la pantalla real, dos navegadores con sesiones distintas y lo que ve el colaborador desactivado.

## 0. Preparación

Desde `restaurantcloud/`:

```bash
docker compose up -d
cd apps/web && npm run dev      # con VITE_USE_REAL_API=true
```

Cuentas de ÁUREA: administrador `admin@aurea.local` / `admin-local2026`; mozos `mozo2@aurea.local` / `mozo2-2026` y `mozo3@aurea.local` / `mozo3-2026`; cajera `cajero@aurea.local` / `cajero2026`; cocina `cocina@aurea.local` / `cocina2026`.

Usa **dos navegadores** (o una ventana normal y otra privada): en uno el administrador y en el otro el colaborador que vas a desactivar.

## 1. Colaborador sin pendientes (cocina)

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| 1.1 | En el navegador B, entra como `cocina@aurea.local` y deja abierto el KDS | El KDS carga | ☐ |
| 1.2 | En A (admin), Personal → «Desactivar» en Roberto Vargas | El modal dice que perderá el acceso de inmediato y pide un motivo | ☐ |
| 1.3 | Confirma con un motivo | Aviso «Roberto Vargas ya no tiene acceso.»; la fila pasa a inactivo y se libera un cupo | ☐ |
| 1.4 | En B, espera el siguiente ciclo del KDS y luego recarga | El KDS deja de actualizarse (la API responde `401 SESION_REVOCADA`) y al recargar aparece el login. Hoy la pantalla no redirige sola al login: solo borra el token | ☐ |
| 1.5 | En B, intenta iniciar sesión otra vez | El login lo rechaza por usuario inactivo | ☐ |

## 2. Mozo con mesas abiertas

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| 2.1 | En B, entra como `mozo2@aurea.local` y abre un pedido en una mesa libre con dos platos | La mesa queda ocupada a su nombre | ☐ |
| 2.2 | En A, «Desactivar» en Ana Ríos | El modal lista la mesa con su consumo y minutos, y el selector «Pasar sus mesas a» muestra a los demás mozos activos de la sede, cada uno con su número de mesas | ☐ |
| 2.3 | Filtra la tabla por rol «Cajero» y vuelve a abrir el modal de Ana | El selector sigue mostrando a los mozos de la sede (no depende de la página ni del filtro) | ☐ |
| 2.4 | Elige a Diego Salas y confirma | Aviso «… Sus mesas pasaron a Diego Salas.» | ☐ |
| 2.5 | Entra como `mozo3@aurea.local` y abre el plano | La mesa aparece a nombre de Diego, con sus platos; puede seguir el pedido hasta el cobro | ☐ |
| 2.6 | En B (sesión de Ana), toca cualquier acción y recarga | La acción falla y al recargar aparece el login | ☐ |

## 3. Cajero con caja abierta

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| 3.1 | Entra como `cajero@aurea.local` y abre caja | Caja abierta | ☐ |
| 3.2 | En A, «Desactivar» en Lucía Quispe | El modal dice «Primero debe cerrar su caja», con el turno, la hora de apertura y el monto; no hay botón para desactivar | ☐ |
| 3.3 | Cierra la caja y repite el paso 3.2 | Ahora se puede desactivar | ☐ |

## 4. Reactivar

| # | Paso | Debes ver | ✔ |
|---|---|---|---|
| 4.1 | En A, «Reactivar» a un colaborador desactivado en los bloques anteriores | Vuelve a activo y ocupa un cupo | ☐ |
| 4.2 | Ese colaborador inicia sesión | Entra y opera con normalidad (la revocación anterior no le afecta) | ☐ |

## 5. Auditoría (opcional, por SQL)

```sql
SELECT fecha, usuario_id, detalle->>'nombre' AS colaborador, detalle->>'motivo' AS motivo,
       detalle->>'mozo_sustituto_nombre' AS sustituto, detalle->'pedidos_reasignados' AS pedidos
FROM log_auditoria WHERE accion = 'personal.desactivado' ORDER BY fecha DESC LIMIT 5;
```

| # | Debes ver | ✔ |
|---|---|---|
| 5.1 | Una fila por desactivación, con el administrador, el motivo y los pedidos reasignados | ☐ |

## 6. Cierre

- Si todo pasó: elimina `implementacion/pendientes-por-probar/PLAN_PENDIENTE_PERSONAL_4B.md` y su fila en el README de esa carpeta.
- Reactiva a los colaboradores de ÁUREA que desactivaste para dejar los datos de prueba como estaban.
