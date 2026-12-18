import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Download, Info, ListChecks, ShoppingBasket, Store } from 'lucide-react';
import { Button, EstadoError, EstadoVacio, Modal, PageHeader, Skeleton, useToast } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';
import { prediccionService } from '@/services/serviceAdapter';
import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import { cn } from '@/shared/utils';
import type { CompraSugerida, DecisionLoteDTO, LineaReposicionDTO } from '@/types/prediccion';
import {
  SinPlanPrediccion,
  agruparPorProveedor,
  cantidadAComprar,
  esElegible,
  formatoCantidad,
  formatoSoles,
  leerCantidad,
  MenuExportar,
  nombreUnidad,
  sugeridaVigente,
  textoEstado,
  useSeleccionCompra,
  useUltimaPrediccion,
} from '../components/prediccion';

/** Preparar la compra: revisar las cantidades por proveedor y llevarlas al registro de compras. */
export const AdminPrepararCompraPage: React.FC = () => {
  const { estado, datos, error, recargar } = useUltimaPrediccion();
  const { mostrar } = useToast();
  const navigate = useNavigate();
  // Lo elegido y escrito en «Planificar la semana»; si se llega directo, se muestran todos los pendientes
  const { sel, acciones, hayGuardada } = useSeleccionCompra(datos, 'todas');
  const escritas = sel.cantidades;
  const [verTodos, setVerTodos] = useState(false);
  const [guardando, setGuardando] = useState<string | 'descarga' | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const cantidadEfectiva = (l: LineaReposicionDTO): number => {
    if (l.estado !== 'pendiente') return cantidadAComprar(l);
    const escrita = escritas[l.id];
    const sugerida = sugeridaVigente(l, sel.conReserva);
    return escrita === undefined ? sugerida : (leerCantidad(escrita) ?? sugerida);
  };
  const fueEditada = (l: LineaReposicionDTO): boolean =>
    l.estado === 'pendiente' && escritas[l.id] !== undefined && leerCantidad(escritas[l.id]) !== null && leerCantidad(escritas[l.id]) !== sugeridaVigente(l, sel.conReserva);

  const lineasVisibles = (datos?.reposicion ?? []).filter(
    (l) => l.estado !== 'pendiente' || (!sel.descartadas.includes(l.id) && (verTodos || !hayGuardada || sel.elegidas.includes(l.id)))
  );
  const sinElegir = hayGuardada && !verTodos ? (datos?.reposicion ?? []).filter((l) => esElegible(l, sel.conReserva) && !sel.elegidas.includes(l.id) && !sel.descartadas.includes(l.id)).length : 0;

  const grupos = useMemo(
    () =>
      agruparPorProveedor(lineasVisibles).map((g) => ({
        ...g,
        subtotal: g.lineas.reduce((n, l) => n + (l.proveedor?.precio ?? 0) * cantidadEfectiva(l), 0),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [datos, escritas, sel, verTodos]
  );
  const total = grupos.reduce((n, g) => n + g.subtotal, 0);
  const esInvalida = (l: LineaReposicionDTO): boolean => l.estado === 'pendiente' && escritas[l.id] !== undefined && leerCantidad(escritas[l.id]) === null;
  const hayInvalidas = grupos.some((g) => g.lineas.some(esInvalida));
  const hayInvalidasEn = (lineas: LineaReposicionDTO[]): boolean => lineas.some(esInvalida);
  const editadas = grupos.flatMap((g) => g.lineas).filter(fueEditada).length;

  /** Guarda lo que el administrador decidió: lo cambiado se ajusta y, si se pide, el resto se acepta. */
  const guardarDecisiones = async (lineas: LineaReposicionDTO[], aceptarElResto: boolean): Promise<boolean> => {
    const decisiones: DecisionLoteDTO[] = [];
    // Lo que se dijo «no lo necesito» en Planificar la semana se guarda junto con lo demás
    for (const l of datos?.reposicion ?? []) {
      if (l.estado === 'pendiente' && sel.descartadas.includes(l.id)) decisiones.push({ id: l.id, estado: 'descartada' });
    }
    for (const l of lineas) {
      if (l.estado !== 'pendiente') continue;
      const cantidad = cantidadEfectiva(l);
      if (cantidad <= 0) decisiones.push({ id: l.id, estado: 'descartada' });
      else if (fueEditada(l)) decisiones.push({ id: l.id, estado: 'ajustada', cantidad_final: cantidad });
      // Sin reserva la cantidad ya no es la que sugirió el servidor: queda registrada como ajustada
      else if (aceptarElResto) decisiones.push(cantidad === l.cantidad_sugerida ? { id: l.id, estado: 'aceptada' } : { id: l.id, estado: 'ajustada', cantidad_final: cantidad });
    }
    if (decisiones.length === 0) return true;

    try {
      const res = await prediccionService.decidirLote(decisiones);
      if (!res.exito) {
        mostrar(res.errores?.[0]?.mensaje ?? 'No se pudieron guardar tus cantidades.', 'error');
        await recargar(true);
        return false;
      }
      await recargar(true);
      return true;
    } catch (e) {
      mostrar(mensajeDeErrorApi(e, 'No se pudieron guardar tus cantidades. Intenta de nuevo.'), 'error');
      return false;
    }
  };

  const registrarCompra = async (clave: string) => {
    const grupo = grupos.find((g) => g.clave === clave);
    if (!grupo || hayInvalidasEn(grupo.lineas)) return;
    setGuardando(clave);
    const compra: CompraSugerida = {
      proveedorId: grupo.proveedorId,
      lineas: grupo.lineas
        .map((l) => ({
          insumo_id: l.insumo_id,
          insumo_nombre: l.insumo,
          unidad_medida: l.unidad_medida,
          cantidad: cantidadEfectiva(l),
          precio_unitario: l.proveedor?.precio ?? 0,
        }))
        .filter((l) => l.cantidad > 0),
    };
    const guardado = await guardarDecisiones(grupo.lineas, true);
    setGuardando(null);
    setConfirmando(null);
    if (guardado) navigate(ROUTES.ADMIN_COMPRAS, { state: { compraSugerida: compra } });
  };

  /** Lo que se ve y las cantidades escritas: el archivo sale de aquí, sin guardar ninguna decisión */
  const lineasAExportar = grupos.flatMap((g) => g.lineas).map((l) => ({ id: l.id, cantidad: cantidadEfectiva(l) }));

  const cabecera = (
    <PageHeader
      titulo="Preparar la compra"
      icono={ShoppingBasket}
      volver={{ etiqueta: 'Volver a Planificar la semana', to: ROUTES.ADMIN_PLANIFICAR_SEMANA }}
      acciones={
        datos && datos.reposicion.length > 0 ? (
          <MenuExportar
            total={lineasAExportar.length}
            lineas={lineasAExportar}
            nota="Trae solo lo que estás viendo, con las cantidades que escribiste. Descargar no guarda nada."
            siempreConTexto
            deshabilitado={hayInvalidas || (guardando !== null && guardando !== 'descarga')}
            onOcupado={(o) => setGuardando(o ? 'descarga' : null)}
          />
        ) : undefined
      }
      descripcion={
        datos ? `Para ${datos.cobertura_dias} días. Es una recomendación: revisa las cantidades y cambia las que quieras.` : 'Revisa las cantidades antes de registrar tu compra.'
      }
    />
  );

  if (estado === 'cargando') return <div className="space-y-6">{cabecera}<Skeleton className="h-64" /><Skeleton className="h-64" /></div>;
  if (estado === 'sin_plan') return <div className="space-y-6">{cabecera}<SinPlanPrediccion /></div>;
  if (estado === 'error') return <div className="space-y-6">{cabecera}<EstadoError mensaje={error ?? 'No se pudo cargar la predicción.'} onReintentar={() => recargar()} /></div>;
  if (estado === 'vacio' || datos === null || grupos.length === 0) {
    return (
      <div className="space-y-6">
        {cabecera}
        <EstadoVacio
          icono={ShoppingBasket}
          titulo="No hay nada que comprar"
          descripcion="Todo está cubierto o descartado. Si recalculas la semana, aquí aparecerá lo que haga falta."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {cabecera}

      {sinElegir > 0 && (
        <div className="rounded-xl border border-aurea-copper/40 bg-champan-100 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm text-aurea-navy">
          <span className="flex items-start gap-2">
            <ListChecks className="w-4 h-4 mt-0.5 shrink-0 text-cobre-700" aria-hidden="true" />
            <span>
              Estás viendo los insumos que elegiste. Otros <strong>{sinElegir}</strong> {sinElegir === 1 ? 'pendiente sigue' : 'pendientes siguen'} en Planificar la semana.
            </span>
          </span>
          <button type="button" onClick={() => setVerTodos(true)} className="font-semibold underline underline-offset-2 min-h-tactil inline-flex items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper">
            Ver todos los pendientes
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex-[999_1_34rem] min-w-0 space-y-5">
          {grupos.map((g) => (
            <section key={g.clave} aria-label={g.nombre} className="bg-white border border-tinta-100 rounded-3xl overflow-hidden">
              <div className="bg-aurea-navy text-aurea-ivory px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-aurea-champagne/15 text-aurea-champagne flex items-center justify-center shrink-0" aria-hidden="true">
                    <Store className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold truncate">{g.nombre}</h2>
                    <p className="text-sm text-aurea-ivory/80">{g.lineas.length} {g.lineas.length === 1 ? 'insumo' : 'insumos'}</p>
                  </div>
                </div>
                <p className="text-xl font-bold text-aurea-champagne tabular-nums">{formatoSoles(g.subtotal)}</p>
              </div>

              <ul className="divide-y divide-tinta-50">
                {g.lineas.map((l) => {
                  const editable = l.estado === 'pendiente';
                  const cambiada = fueEditada(l);
                  const precio = l.proveedor?.precio ?? 0;
                  return (
                    <li key={l.id} className={cn('px-5 py-3 grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1fr)] sm:items-center', cambiada && 'bg-estado-alerta-50')}>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-aurea-navy">{l.insumo}</p>
                        <p className={cn('text-xs', cambiada ? 'font-semibold text-estado-alerta-800' : 'text-tinta-500')}>
                          {cambiada ? `Cambiada por ti · sugerimos ${formatoCantidad(sugeridaVigente(l, sel.conReserva), l.unidad_medida)}` : editable ? 'Sugerido por la predicción' : textoEstado(l)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="sr-only" htmlFor={`cantidad-${l.id}`}>Cantidad de {l.insumo}</label>
                        <input
                          id={`cantidad-${l.id}`}
                          type="text"
                          inputMode="decimal"
                          disabled={!editable}
                          value={escritas[l.id] ?? String(cantidadEfectiva(l))}
                          onChange={(e) => acciones.cambiarCantidad(l.id, e.target.value)}
                          aria-invalid={escritas[l.id] !== undefined && leerCantidad(escritas[l.id]) === null}
                          className={cn(
                            'w-24 min-h-tactil px-3 rounded-xl border bg-white text-right text-base font-semibold text-aurea-navy tabular-nums focus:outline-none focus:ring-2 focus:ring-aurea-copper disabled:bg-tinta-50 disabled:text-tinta-500',
                            escritas[l.id] !== undefined && leerCantidad(escritas[l.id]) === null ? 'border-estado-error-500' : cambiada ? 'border-estado-alerta-500' : 'border-tinta-200'
                          )}
                        />
                        <span className="text-sm text-tinta-600">{nombreUnidad(l.unidad_medida, cantidadEfectiva(l))}</span>
                        {esInvalida(l) && (
                          <span role="alert" className="text-xs font-semibold text-estado-error-700 sm:basis-full">
                            Escribe un número mayor o igual a 0 (con 0 se descarta).
                          </span>
                        )}
                      </div>
                      <div className="flex sm:flex-col sm:items-end justify-between gap-1 text-sm">
                        <span className="text-tinta-500">{g.proveedorId ? `último ${formatoSoles(precio)} c/u` : 'Sin precio'}</span>
                        <span className="font-bold text-aurea-navy tabular-nums">{formatoSoles(precio * cantidadEfectiva(l))}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="px-5 py-4 border-t border-tinta-50 flex justify-end">
                <Button
                  variant="secondary"
                  className="bg-aurea-copper text-aurea-navy hover:brightness-95"
                  onClick={() => setConfirmando(g.clave)}
                  loading={guardando === g.clave}
                  disabled={(guardando !== null && guardando !== g.clave) || hayInvalidasEn(g.lineas)}
                  leftIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
                >
                  Registrar compra
                </Button>
              </div>
            </section>
          ))}
        </div>

        <aside aria-labelledby="titulo-resumen" className="flex-[1_1_18rem] lg:sticky lg:top-4 bg-white border border-aurea-copper/40 rounded-3xl p-5 space-y-4">
          <h2 id="titulo-resumen" className="font-serif text-2xl text-aurea-navy">Resumen</h2>
          <dl className="space-y-2 text-sm">
            {grupos.map((g) => (
              <div key={g.clave} className="flex justify-between gap-3">
                <dt className="text-tinta-600 truncate">{g.nombre}</dt>
                <dd className="font-semibold text-aurea-navy tabular-nums shrink-0">{formatoSoles(g.subtotal)}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-3 border-t border-tinta-100 pt-3">
              <dt className="font-bold text-aurea-navy">Total estimado</dt>
              <dd className="text-2xl font-bold text-aurea-navy tabular-nums">{formatoSoles(total)}</dd>
            </div>
          </dl>

          <p className="flex items-start gap-2 text-xs text-aurea-navy/70">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            <span>Total estimado con el último precio registrado de cada insumo. Puede cambiar cuando compres.</span>
          </p>

          {!sel.conReserva && (
            <p className="rounded-xl bg-aurea-navy/5 border border-aurea-navy/10 text-sm text-aurea-navy p-3">
              Sin reserva de seguridad: compras solo lo que esperamos que uses.
            </p>
          )}

          {editadas > 0 && (
            <p role="status" className="rounded-xl bg-estado-alerta-50 text-estado-alerta-900 text-sm p-3">
              Cambiaste {editadas} {editadas === 1 ? 'cantidad' : 'cantidades'}. Revisa que te alcance para los días que elegiste.
            </p>
          )}

          <p className="flex gap-2 text-xs text-tinta-500">
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            Al registrar, se abre tu formulario de compras con todo cargado. Lo que aceptes o cambies nos ayuda a sugerir mejor la próxima vez.
          </p>
        </aside>
      </div>

      {(() => {
        const g = grupos.find((x) => x.clave === confirmando);
        return (
          <Modal
            abierto={g !== undefined}
            onCerrar={() => setConfirmando(null)}
            titulo="¿Registrar esta compra?"
            icono={ShoppingBasket}
            tamano="lg"
            cerrable={guardando === null}
            pie={
              <>
                <Button variant="outline" onClick={() => setConfirmando(null)} disabled={guardando !== null}>Revisar de nuevo</Button>
                <Button variant="secondary" className="bg-aurea-copper text-aurea-navy hover:brightness-95" onClick={() => g && registrarCompra(g.clave)} loading={g !== undefined && guardando === g.clave} leftIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}>
                  Confirmar y registrar
                </Button>
              </>
            }
          >
            {g && (
              <div className="space-y-3 text-sm text-aurea-navy/80">
                <p>Revisa la compra a <strong className="text-aurea-navy">{g.nombre}</strong> antes de registrarla.</p>
                <ul className="rounded-xl border border-aurea-champagne/60 bg-aurea-ivory/50 px-3 divide-y divide-aurea-champagne/50 max-h-72 overflow-auto">
                  {g.lineas.map((l) => (
                    <li key={l.id} className="py-2 flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-semibold text-aurea-navy">{l.insumo}</span>
                        {fueEditada(l) && <span className="block text-xs font-semibold text-estado-alerta-800">Cambiada por ti · sugerimos {formatoCantidad(sugeridaVigente(l, sel.conReserva), l.unidad_medida)}</span>}
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block font-semibold tabular-nums text-aurea-navy">{formatoCantidad(cantidadEfectiva(l), l.unidad_medida)}</span>
                        <span className="block text-xs tabular-nums text-aurea-navy/60">{g.proveedorId ? formatoSoles((l.proveedor?.precio ?? 0) * cantidadEfectiva(l)) : 'Sin precio'}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between gap-3 px-1">
                  <span className="font-semibold text-aurea-navy">Total estimado</span>
                  <span className="font-serif font-bold text-2xl tabular-nums text-aurea-navy">{formatoSoles(g.subtotal)}</span>
                </div>
                <p className="px-1 -mt-1 text-xs text-aurea-navy/70">Calculado con el último precio registrado de cada insumo; puede cambiar cuando compres.</p>
                <p className="flex items-start gap-2 rounded-xl bg-aurea-navy/5 border border-aurea-navy/15 p-3">
                  <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>Al confirmar guardamos lo que elegiste (lo cambiado queda como ajustado) y abrimos Compras con todo cargado. Después ya no podrás cambiar estas cantidades aquí.</span>
                </p>
              </div>
            )}
          </Modal>
        );
      })()}
    </div>
  );
};
