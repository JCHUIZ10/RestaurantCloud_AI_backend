import React from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  X,
  Timer,
  Users,
  User,
  ChefHat,
  PackageCheck,
  CheckCircle2,
  Receipt,
  Plus,
  Link2,
  Split,
  Trash2,
  Scissors,
  AlertTriangle,
  OctagonAlert,
  RefreshCw,
  UserX,
  Bell,
  Flame,
  Clock,
  Undo2,
  NotebookPen,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MesaDetalleMozoDTO, ItemDetalleComandaDTO } from '@/types/mozo';
import { ROUTES } from '@/router/routes.constants';
import { Button, EstadoBadge, IconButton, ModalConfirmacion, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';

interface MesaInspeccionDrawerProps {
  abierto: boolean;
  onCerrar: () => void;
  detalle: MesaDetalleMozoDTO | null;
  cargando: boolean;
  onSolicitarOVerCuenta: (mesaId: string) => void;
  onMarcarItemServido: (itemId: string) => void;
  onLiberarMesaSinConsumo?: (mesaId: string) => void;
  onAbrirModalUnir?: (mesaId: string) => void;
  onAbrirModalSeparar?: (mesaId: string) => void;
  onAbrirModalDividir?: (mesaId: string) => void;
  onAbrirModalAnular?: (item: ItemDetalleComandaDTO) => void;
  onAbrirModalAnularComanda?: (mesaId: string) => void;
  onAtenderQuiebre?: (item: ItemDetalleComandaDTO) => void;
  onSustituirPlato?: (item: ItemDetalleComandaDTO) => void;
  onAnularPorQuiebre?: (item: ItemDetalleComandaDTO) => void;
  onReabrirCuenta?: (mesaId: string) => void;
}

const soles = (n: number) => `S/ ${n.toFixed(2)}`;

/** El verde marca las acciones que resuelven o completan algo (servir, sustituir, liberar). */
const CLASE_VERDE = 'bg-estado-ok-600 text-white hover:bg-estado-ok-700 shadow-sm';
const CLASE_PELIGRO = 'text-estado-error-700 border-estado-error-300 hover:bg-estado-error-50 hover:border-estado-error-400';

const Seccion: React.FC<{
  icono: LucideIcon;
  titulo: string;
  cantidad: number;
  nota: string;
  children: React.ReactNode;
}> = ({ icono: Icono, titulo, cantidad, nota, children }) => (
  <section className="flex flex-col gap-2 shrink-0">
    <div className="flex items-center gap-2">
      <Icono className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-aurea-navy">{titulo}</h3>
      <span className="rounded-full bg-aurea-champagne/50 px-2 text-xs font-semibold tabular-nums text-aurea-navy">{cantidad}</span>
      <span className="text-xs text-aurea-navy/60 ml-auto">{nota}</span>
    </div>
    <div className="flex flex-col gap-2">{children}</div>
  </section>
);

const TarjetaItem: React.FC<{ franja?: string; className?: string; children: React.ReactNode }> = ({ franja, className, children }) => (
  <div className={cn('relative overflow-hidden rounded-xl border bg-white p-3 flex flex-col gap-2 shrink-0', franja && 'pl-4', className)}>
    {franja && <span className={cn('absolute inset-y-0 left-0 w-1', franja)} aria-hidden="true" />}
    {children}
  </div>
);

const CabeceraItem: React.FC<{ item: ItemDetalleComandaDTO; estado: React.ReactNode }> = ({ item, estado }) => (
  <div className="flex items-start justify-between gap-2">
    <div className="min-w-0">
      <p className="text-sm font-semibold text-aurea-navy">
        <span className="text-cobre-700 tabular-nums">{item.cantidad}×</span> {item.producto_nombre}
      </p>
      {item.nota_cocina && (
        <p className="text-xs text-aurea-navy/70 mt-0.5 flex items-start gap-1">
          <NotebookPen className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
          {item.nota_cocina}
        </p>
      )}
    </div>
    <div className="flex flex-col items-end gap-1 shrink-0">
      <span className="font-serif font-bold text-aurea-navy tabular-nums">{soles(item.subtotal)}</span>
      {estado}
    </div>
  </div>
);

const FilaPagado: React.FC = () => (
  <div className="pt-2 border-t border-aurea-champagne/50 flex items-center justify-between gap-2">
    <EstadoBadge tono="ok" icono={CheckCircle2}>Pagado</EstadoBadge>
    <span className="text-xs text-aurea-navy/70 text-right">Para devolverlo, caja debe emitir una nota de crédito.</span>
  </div>
);

const FilaAnular: React.FC<{ nota: string; texto: string; onClick: () => void }> = ({ nota, texto, onClick }) => (
  <div className="pt-2 border-t border-aurea-champagne/50 flex items-center justify-between gap-2">
    <span className="text-xs text-aurea-navy/60">{nota}</span>
    <button
      type="button"
      onClick={onClick}
      className="min-h-tactil px-2 -mr-2 rounded-lg text-sm font-semibold text-estado-error-700 hover:bg-estado-error-50 flex items-center gap-1.5"
    >
      <Trash2 className="w-4 h-4" aria-hidden="true" />
      {texto}
    </button>
  </div>
);

export const MesaInspeccionDrawer: React.FC<MesaInspeccionDrawerProps> = ({
  abierto,
  onCerrar,
  detalle,
  cargando,
  onSolicitarOVerCuenta,
  onMarcarItemServido,
  onLiberarMesaSinConsumo,
  onAbrirModalUnir,
  onAbrirModalSeparar,
  onAbrirModalDividir,
  onAbrirModalAnular,
  onAbrirModalAnularComanda,
  onAtenderQuiebre,
  onSustituirPlato,
  onAnularPorQuiebre,
  onReabrirCuenta,
}) => {
  const navigate = useNavigate();
  const [modalConfirmarLiberar, setModalConfirmarLiberar] = React.useState(false);

  if (!abierto) return null;

  const tieneItems = Boolean(detalle?.items && detalle.items.length > 0);
  const esCuentaPedida = detalle?.estado === 'cuenta_pedida';
  const platosCocina = detalle?.items.filter((i) => i.requiere_preparacion) || [];
  const bebidasSalon = detalle?.items.filter((i) => !i.requiere_preparacion) || [];
  const hayCobrados = Boolean(detalle?.items?.some((i) => i.estado_pago === 'cobrado'));

  const irAComanda = () => {
    if (detalle?.mesa_id) {
      navigate(ROUTES.MOZO_COMANDA(detalle.mesa_id));
    }
  };

  const botonUnirSeparar = (className?: string) =>
    detalle?.es_mesa_unida ? (
      <Button
        variant="outline"
        className={cn(CLASE_PELIGRO, className)}
        leftIcon={<Scissors className="w-4 h-4" aria-hidden="true" />}
        onClick={() => detalle?.mesa_id && onAbrirModalSeparar && onAbrirModalSeparar(detalle.mesa_id)}
      >
        Separar mesas
      </Button>
    ) : (
      <Button
        variant="outline"
        className={className}
        leftIcon={<Link2 className="w-4 h-4" aria-hidden="true" />}
        onClick={() => detalle?.mesa_id && onAbrirModalUnir && onAbrirModalUnir(detalle.mesa_id)}
      >
        Unir mesas
      </Button>
    );

  const estadoItemCocina = (item: ItemDetalleComandaDTO) => {
    if (item.estado === 'no_disponible') return <EstadoBadge tono="error" icono={OctagonAlert}>Plato agotado</EstadoBadge>;
    if (item.estado === 'listo') return <EstadoBadge tono="alerta" icono={Bell}>Listo para servir</EstadoBadge>;
    if (item.estado === 'en_preparacion') return <EstadoBadge tono="info" icono={Flame}>En preparación · {item.minutos_en_estado} min</EstadoBadge>;
    if (item.estado === 'entregado') return <EstadoBadge tono="ok" icono={CheckCircle2}>Servido</EstadoBadge>;
    return <EstadoBadge tono="neutro" icono={Clock}>En espera</EstadoBadge>;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Fondo que cierra el panel */}
      <div
        className="fixed inset-0 bg-aurea-navy/50 backdrop-blur-xs transition-opacity animate-fade-in"
        onClick={onCerrar}
        aria-hidden="true"
      />

      {/* Panel lateral */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Detalle de la mesa ${detalle?.numero || ''}`}
        className="relative w-full max-w-[440px] bg-white h-full shadow-2xl flex flex-col z-10 animate-slide-left select-none border-l border-aurea-champagne/70"
      >
        {/* Encabezado */}
        <div className="shrink-0 bg-aurea-navy text-white px-4 py-4 flex items-start gap-3 border-b border-aurea-copper/30">
          <div className="mr-auto min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-serif font-bold text-2xl leading-none">
                {detalle?.etiqueta_union ? detalle.etiqueta_union : `Mesa ${detalle?.numero || '--'}`}
              </h2>
              {esCuentaPedida ? (
                <EstadoBadge tono="alerta" tema="oscuro" icono={Receipt}>Cuenta pedida</EstadoBadge>
              ) : (
                <EstadoBadge tono="info" tema="oscuro">Ocupada</EstadoBadge>
              )}
            </div>
            <p className="text-sm text-tinta-200 mt-1.5">
              {detalle?.ambiente || 'Salón Principal'} · Comanda #{detalle?.numero_comanda || '149'}
            </p>
            <p className="text-sm text-aurea-champagne mt-1 flex items-center gap-3 tabular-nums">
              <span className="flex items-center gap-1">
                <Timer className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
                {detalle?.minutos_en_mesa || 0} min en mesa
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
                {detalle?.comensales || 1} comensales
              </span>
            </p>
          </div>
          <IconButton etiqueta="Cerrar" icono={X} tema="oscuro" onClick={onCerrar} className="-mr-2 -mt-1" />
        </div>

        {/* Franja de mesas unidas */}
        {detalle?.es_mesa_unida && (
          <div className="shrink-0 bg-aurea-champagne/40 border-b border-aurea-champagne px-4 py-2.5 flex items-center gap-2 text-sm text-aurea-navy">
            <Link2 className="w-4 h-4 text-cobre-700 shrink-0" aria-hidden="true" />
            <span className="mr-auto font-semibold truncate">{detalle.mesas_agrupadas_detalle || 'Mesas unidas'}</span>
            <EstadoBadge tono="info" icono={Link2}>Unida</EstadoBadge>
          </div>
        )}

        {/* Contenido desplazable */}
        <div className="flex-1 min-h-0 overflow-y-auto scroll-fino p-4 flex flex-col gap-4 text-sm">
          {cargando ? (
            <div aria-busy="true" className="flex flex-col gap-3">
              <Skeleton className="h-11" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-24" />
            </div>
          ) : (
            <>
              <div className="shrink-0 rounded-xl bg-white border border-aurea-champagne/70 px-3 py-2.5 flex items-center gap-2">
                <User className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
                <span className="text-aurea-navy/70">Atiende</span>
                <strong className="font-semibold text-aurea-navy ml-auto">
                  {detalle?.mozo_nombre} {detalle?.es_mi_mesa ? '(tú)' : ''}
                </strong>
              </div>

              {!tieneItems ? (
                <div className="shrink-0 rounded-xl border border-aurea-champagne/70 bg-white flex flex-col items-center text-center gap-2 px-4 py-8">
                  <span className="w-12 h-12 rounded-full bg-champan-100 text-cobre-700 grid place-items-center">
                    <UserX className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <h3 className="font-serif font-bold text-lg text-aurea-navy">Mesa sentada sin comanda</h3>
                  <p className="text-sm text-aurea-navy/70 max-w-[280px]">
                    Los comensales aún no piden platos ni bebidas. Si se retiran, puedes liberar la mesa de inmediato.
                  </p>
                </div>
              ) : (
                <>
                  {/* Platos que pasan por cocina */}
                  <Seccion icono={ChefHat} titulo="En cocina" cantidad={platosCocina.length} nota="Platos que se preparan">
                    {platosCocina.map((item) => {
                      const agotado = item.estado === 'no_disponible';
                      return (
                        <TarjetaItem
                          key={item.id}
                          franja={agotado ? 'bg-estado-error-600' : item.estado === 'listo' ? 'bg-estado-alerta-500' : undefined}
                          className={agotado ? 'border-estado-error-300 bg-estado-error-50/40' : 'border-aurea-champagne/70'}
                        >
                          <CabeceraItem item={item} estado={estadoItemCocina(item)} />

                          {item.estado_pago === 'cobrado' ? (
                            <FilaPagado />
                          ) : agotado ? (
                            <div className="pt-2 border-t border-estado-error-200 flex flex-col gap-2">
                              <p className="text-sm font-semibold text-estado-error-800 flex items-start gap-1.5">
                                <OctagonAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                                Plato agotado. Elige cómo resolverlo:
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                <Button
                                  className={CLASE_VERDE}
                                  leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                                  onClick={() => (onSustituirPlato ? onSustituirPlato(item) : onAtenderQuiebre && onAtenderQuiebre(item))}
                                >
                                  Sustituir
                                </Button>
                                <Button
                                  variant="outline"
                                  className={CLASE_PELIGRO}
                                  leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                                  onClick={() => (onAnularPorQuiebre ? onAnularPorQuiebre(item) : onAtenderQuiebre && onAtenderQuiebre(item))}
                                >
                                  Anular
                                </Button>
                              </div>
                            </div>
                          ) : (
                            !esCuentaPedida &&
                            onAbrirModalAnular && (
                              <FilaAnular
                                nota={item.estado === 'entregado' ? 'Ya servido: queda como merma' : 'Se cancela en cocina'}
                                texto="Anular plato"
                                onClick={() => onAbrirModalAnular(item)}
                              />
                            )
                          )}
                        </TarjetaItem>
                      );
                    })}
                  </Seccion>

                  {/* Productos que se entregan sin pasar por cocina */}
                  <Seccion icono={PackageCheck} titulo="Entrega directa" cantidad={bebidasSalon.length} nota="No pasan por cocina">
                    {bebidasSalon.map((item) => (
                      <TarjetaItem
                        key={item.id}
                        franja={item.estado === 'listo' ? 'bg-estado-ok-500' : undefined}
                        className={item.estado === 'listo' ? 'border-estado-ok-300' : 'border-aurea-champagne/70'}
                      >
                        <CabeceraItem
                          item={item}
                          estado={
                            item.estado === 'listo' ? (
                              <EstadoBadge tono="ok" icono={PackageCheck}>Listo para entregar</EstadoBadge>
                            ) : (
                              <EstadoBadge tono="ok" icono={CheckCircle2}>Servido</EstadoBadge>
                            )
                          }
                        />

                        {item.estado === 'listo' && (
                          <Button
                            className={cn('w-full', CLASE_VERDE)}
                            leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                            onClick={() => onMarcarItemServido(item.id)}
                          >
                            Marcar como servido
                          </Button>
                        )}

                        {item.estado_pago === 'cobrado' ? (
                          <FilaPagado />
                        ) : (
                          !esCuentaPedida &&
                          onAbrirModalAnular && (
                            <FilaAnular
                              nota={item.estado === 'entregado' ? 'Ya servido: queda como merma' : 'Salón'}
                              texto="Anular producto"
                              onClick={() => onAbrirModalAnular(item)}
                            />
                          )
                        )}
                      </TarjetaItem>
                    ))}
                  </Seccion>

                  {detalle?.nota_general && (
                    <div className="shrink-0 rounded-xl bg-aurea-champagne/30 border border-aurea-champagne px-3 py-2.5 text-sm text-aurea-navy flex items-start gap-2">
                      <NotebookPen className="w-4 h-4 mt-0.5 text-cobre-700 shrink-0" aria-hidden="true" />
                      <span>
                        <strong className="font-semibold">Nota de la comanda:</strong> {detalle.nota_general}
                      </span>
                    </div>
                  )}

                  {/* Cuenta dividida en subcuentas */}
                  {detalle?.es_cuenta_dividida && detalle?.subcuentas_resumen && detalle.subcuentas_resumen.length > 0 && (
                    <section className="relative overflow-hidden shrink-0 rounded-xl border border-estado-alerta-300 bg-estado-alerta-50/40 p-3 pl-4 flex flex-col gap-2">
                      <span className="absolute inset-y-0 left-0 w-1 bg-estado-alerta-500" aria-hidden="true" />
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-aurea-navy flex items-center gap-1.5">
                          <Split className="w-4 h-4 text-estado-alerta-700" aria-hidden="true" />
                          Cuenta dividida · {detalle.partes_subcuentas || detalle.subcuentas_resumen.length} comprobantes
                        </h3>
                        <span className="ml-auto">
                          <EstadoBadge tono="alerta" icono={Receipt}>En caja</EstadoBadge>
                        </span>
                      </div>
                      {detalle.subcuentas_resumen.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-lg bg-white border border-estado-alerta-200 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-aurea-navy truncate">
                              <span className="capitalize">{sub.tipo_comprobante}</span> · {sub.cliente}
                            </p>
                            <p className="text-xs text-aurea-navy/70">
                              {sub.documento ? `Doc. ${sub.documento} · ` : ''}
                              {sub.medio_pago.toUpperCase()} · {sub.total_items} ítems
                            </p>
                          </div>
                          <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                            <span className="font-serif font-bold text-aurea-navy tabular-nums">{soles(sub.total)}</span>
                            {sub.estado === 'cobrado' ? (
                              <EstadoBadge tono="ok" icono={CheckCircle2}>Cobrado</EstadoBadge>
                            ) : (
                              <EstadoBadge tono="neutro" icono={Clock}>Pendiente de cobro</EstadoBadge>
                            )}
                          </div>
                        </div>
                      ))}
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Total */}
        <div className="shrink-0 px-4 py-3 bg-aurea-ivory border-t border-aurea-champagne/70 flex items-center justify-between">
          <span className="text-sm font-semibold text-aurea-navy/70">Total del consumo</span>
          <span className="font-serif font-bold text-2xl text-aurea-navy tabular-nums">
            {soles(detalle?.total_subtotal ?? 0)}
          </span>
        </div>

        {/* Acciones de la mesa */}
        <div className="shrink-0 bg-white border-t border-aurea-champagne/70 p-4 flex flex-col gap-2">
          {!tieneItems ? (
            <>
              <Button
                className="w-full bg-aurea-copper text-aurea-navy hover:bg-aurea-copper/85"
                leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                onClick={irAComanda}
              >
                Tomar pedido
              </Button>
              {botonUnirSeparar('w-full')}
              <Button
                variant="outline"
                className="w-full bg-estado-ok-50 text-estado-ok-800 border-estado-ok-300 hover:bg-estado-ok-100 hover:border-estado-ok-400"
                leftIcon={<UserX className="w-4 h-4" aria-hidden="true" />}
                onClick={() => setModalConfirmarLiberar(true)}
              >
                Liberar mesa
              </Button>
              <p className="text-xs text-aurea-navy/60 text-center">Úsalo si el cliente se retiró sin consumir.</p>
            </>
          ) : esCuentaPedida ? (
            <>
              <Button
                className="w-full bg-estado-alerta-400 text-estado-alerta-950 hover:bg-estado-alerta-500"
                leftIcon={<Receipt className="w-4 h-4" aria-hidden="true" />}
                onClick={() => detalle?.mesa_id && onSolicitarOVerCuenta(detalle.mesa_id)}
              >
                {detalle?.es_cuenta_dividida ? 'Ver precuenta por subcuentas' : 'Ver precuenta'}
              </Button>
              {onReabrirCuenta && !hayCobrados && (
                <>
                  <Button
                    variant="outline"
                    className="w-full"
                    leftIcon={<Undo2 className="w-4 h-4" aria-hidden="true" />}
                    onClick={() => detalle?.mesa_id && onReabrirCuenta(detalle.mesa_id)}
                  >
                    Reabrir cuenta
                  </Button>
                  <p className="text-xs text-aurea-navy/60 text-center">Reabrir permite corregir la comanda mientras no haya cobros.</p>
                </>
              )}
            </>
          ) : (
            <>
              {/* Móvil: dos acciones principales y tres secundarias en una fila compacta */}
              <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                <Button
                  className="bg-aurea-copper text-aurea-navy hover:bg-aurea-copper/85 px-2 whitespace-nowrap"
                  leftIcon={<Plus className="hidden sm:block w-4 h-4" aria-hidden="true" />}
                  onClick={irAComanda}
                >
                  Agregar pedido
                </Button>
                <Button
                  className="px-2 whitespace-nowrap"
                  leftIcon={<Receipt className="hidden sm:block w-4 h-4" aria-hidden="true" />}
                  onClick={() => detalle?.mesa_id && onSolicitarOVerCuenta(detalle.mesa_id)}
                >
                  Solicitar cuenta
                </Button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-2">
                {detalle?.es_mesa_unida ? (
                  <Button
                    variant="outline"
                    className={cn('px-1 text-xs sm:text-sm whitespace-nowrap', CLASE_PELIGRO)}
                    onClick={() => detalle?.mesa_id && onAbrirModalSeparar && onAbrirModalSeparar(detalle.mesa_id)}
                  >
                    Separar mesas
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    className="px-1 text-xs sm:text-sm whitespace-nowrap"
                    onClick={() => detalle?.mesa_id && onAbrirModalUnir && onAbrirModalUnir(detalle.mesa_id)}
                  >
                    Unir mesas
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="px-1 text-xs sm:text-sm whitespace-nowrap"
                  onClick={() => detalle?.mesa_id && onAbrirModalDividir && onAbrirModalDividir(detalle.mesa_id)}
                >
                  Dividir cuenta
                </Button>
                {detalle?.items && detalle.items.length > 0 && onAbrirModalAnularComanda && (
                  <Button
                    variant="outline"
                    disabled={hayCobrados}
                    title={
                      hayCobrados
                        ? 'Hay platos ya pagados: caja debe emitir la nota de crédito antes de anular la comanda.'
                        : undefined
                    }
                    className={cn('px-1 text-xs sm:text-sm whitespace-nowrap sm:col-span-2', CLASE_PELIGRO)}
                    leftIcon={<AlertTriangle className="hidden sm:block w-4 h-4" aria-hidden="true" />}
                    onClick={() => detalle?.mesa_id && onAbrirModalAnularComanda(detalle.mesa_id)}
                  >
                    <span className="sm:hidden">Anular comanda</span>
                    <span className="hidden sm:inline">Anular toda la comanda</span>
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirmación para liberar una mesa sin consumo */}
      <ModalConfirmacion
        abierto={modalConfirmarLiberar}
        onCerrar={() => setModalConfirmarLiberar(false)}
        onConfirmar={() => {
          if (detalle?.mesa_id && onLiberarMesaSinConsumo) {
            onLiberarMesaSinConsumo(detalle.mesa_id);
          }
          setModalConfirmarLiberar(false);
        }}
        titulo={`¿Liberar la mesa ${detalle?.numero ?? ''}?`}
        tono="alerta"
        textoConfirmar="Liberar mesa"
        mensaje={
          detalle?.es_mesa_unida
            ? 'Al liberarla, las mesas unidas se separarán y quedarán libres, cada una por su lado.'
            : 'El cliente se retiró sin pedir nada. La mesa quedará libre y la comanda vacía se anulará sin costo.'
        }
      />
    </div>
  );
};
