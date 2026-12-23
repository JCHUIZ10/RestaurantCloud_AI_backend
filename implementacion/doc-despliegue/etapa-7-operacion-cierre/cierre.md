# Etapa 7 – Operación, recuperación y costos: cierre

**Fecha:** 22/12/2026 · **Ejecutó:** integrante del grupo con Claude Code · **Plan:** [plan.md](plan.md) · **Estado:** cerrada; queda la comprobación del día de la entrega.

## 1. Resultado

| Tarea | Resultado | Evidencia |
|---|---|---|
| O1. Recuperación desde un snapshot | API disponible en **2 min 25 s** de trabajo técnico; bases y funciones comprobadas | [restauracion-snapshot.txt](evidencias/restauracion-snapshot.txt) |
| O2. Reversión por etiqueta | Ida y vuelta entre dos versiones de la API, con cortes de **4,2 y 3,4 s** en la copia | [reversion-etiqueta.txt](evidencias/reversion-etiqueta.txt) |
| O2b. Restauración de MongoDB | 500 avisos sintéticos y el respaldo real, idénticos al origen | [restauracion-mongo.txt](evidencias/restauracion-mongo.txt) |
| O3. Costos | S/ 8,74 en GCP y US$ 0,0057 en AWS, cubiertos por los créditos. Estimación: unos S/ 140 al mes | [costos.md](costos.md) |
| O4. Procedimientos | Publicar, revertir, respaldar, restaurar y recuperar | [operacion.md](operacion.md) |
| O5. Verificación | URLs, contenedores, respaldo y GKE correctos | [verificacion-2026-12-22.txt](evidencias/verificacion-2026-12-22.txt) |
| D3. Copia fuera de GCP | Respaldo del 23/12 (UTC) en el equipo del propietario, con las sumas verificadas | Igual |
| D4. Regla de firewall del laboratorio | Borrada | [plan.md](plan.md), avance |

La restauración de PostgreSQL se había probado el 20/12 ([respaldos.md](respaldos.md)).

## 2. Qué cambió respecto del plan

| Plan | Realidad | Motivo |
|---|---|---|
| Pruebas el 23/12 | Todas el 22/12 | Disponibilidad del grupo |
| Una sola copia desde el snapshot automático | Dos copias; la segunda, desde el snapshot manual `rc-manual-o2` | El snapshot automático del 22/12 era anterior a la API `v3.0.3` |
| Respaldo automático del 23/12 para MongoDB | El mismo servicio, lanzado a mano | No esperar a la madrugada |
| Costos hasta el 23/12 | Corte al 22/12 | Decisión del grupo |

## 3. Hallazgos

1. **La IP interna está fija en `docker-compose.nube.yml`.** En una VM con otra IP, `analitica` y `db-pronostico` no arrancan. El procedimiento de recuperación ya lo incluye.
2. **El contenedor `web` da el HTTPS de la API.** Revertirlo a `v3.0.1` o anterior dejaría caída `api.aurea.it.com`.
3. **No hay una versión anterior segura de la API.** `v3.0.0` tiene el fallo S1; un problema se resuelve publicando una corrección.
4. **`kong reload` es parte de la publicación.** Con ese paso el corte fue de unos 4 s en la copia, frente a unos 75 s el 22/12 en producción, cuando se ejecutó tarde.

## 4. Recursos

| Recurso | Estado |
|---|---|
| VM `rc-vm-prueba` y su disco (dos veces), snapshot `rc-manual-o2` | Borrados el 22/12; comprobado (`captura-ope-02-vm-restaurada.png` muestra la copia encendida) |
| 13 snapshots antiguos de `vm-cloud-web` | Borrados el 22/12, a pedido del propietario |
| Regla `rc-permitir-gke-a-datos` | Borrada el 22/12 |

## 5. Pendiente

| Punto | Responsable |
|---|---|
| 24/12: comprobar las URLs, que GKE siga apagado y el respaldo del día | Claude, cuando el grupo lo pida |
| D5, decidido el 22/12: GCP **se detiene el 29/12** (acuerdo [A-08](../etapa-0-preparacion/acuerdos.md)). Antes: grabar un video del sistema y descargar un último respaldo | Grupo y Claude |
| Pasar los resultados a los capítulos XI y XII y a los manuales | Grupo y Claude |

## 6. Qué no se puede afirmar

- Que la reversión se probó en producción: se probó en una copia sin usuarios.
- Que el sistema se recupera en 2 min 25 s de una caída real: ese tiempo no incluye detectar la falla ni mover la IP pública.
- Que haya respaldo automático fuera de GCP: la copia externa es manual y de un solo día.
- Un costo mensual real: la cifra a 30 días es una estimación.
