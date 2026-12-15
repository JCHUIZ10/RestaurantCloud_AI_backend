import React, { useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Lock,
  Minus,
  MessageSquare,
  Plus,
  Receipt,
  RotateCcw,
  Send,
  ShoppingCart,
  Trash2,
  Zap,
} from 'lucide-react';
import { ItemPedidoBorrador, ItemDetalleComandaDTO } from '@/types/mozo';
import { DIVISOR_IGV } from '@/shared/constants/tributario';
import { Button, EstadoVacio } from '@/components/ui';
import { cn } from '@/shared/utils';

interface TicketComandaPanelProps {
  mesaNumero: string;
  rondaActual: number;
  itemsBorrador: ItemPedidoBorrador[];
  rondaPreviaItems?: ItemDetalleComandaDTO[];
  totalPrevio?: number;
  onIncrementarCantidad: (itemId: string) => void;
  onDecrementarCantidad: (itemId: string) => void;
  onEliminarItem: (itemId: string) => void;
  onAbrirModalNota: (item: ItemPedidoBorrador) => void;
  onConfirmarEnvio: () => void;
  onDescartarBorrador: () => void;
  enviando: boolean;
  /** La mesa pidió la cuenta: la comanda queda cerrada y no se puede enviar. */
  bloqueada?: boolean;
  /** Dentro de un panel que ya tiene su cabecera y su pie (móvil): solo se dibuja el contenido. */
  incrustado?: boolean;
}

const soles = (n: number) => `S/ ${n.toFixed(2)}`;

type DatosPie = Pick<
  TicketComandaPanelProps,
  'rondaActual' | 'itemsBorrador' | 'totalPrevio' | 'onConfirmarEnvio' | 'enviando' | 'bloqueada'
>;

/** Resumen de importes y botón de envío; en móvil se usa como pie fijo del panel. */
export const PieTicketComanda: React.FC<DatosPie> = ({
  rondaActual,
  itemsBorrador,
  totalPrevio = 0,
  onConfirmarEnvio,
  enviando,
  bloqueada = false,
}) => {
  const itemsCocina = itemsBorrador.filter((it) => it.requiere_preparacion);
  const itemsDirecto = itemsBorrador.filter((it) => !it.requiere_preparacion);
  const totalRonda = itemsBorrador.reduce((acc, it) => acc + it.precio_unitario * it.cantidad, 0);
  const subtotalSinIgv = totalRonda / DIVISOR_IGV;
  const igvCalculado = totalRonda - subtotalSinIgv;
  const tieneItems = itemsBorrador.length > 0;
  const esRondaAdicional = rondaActual > 1;
  const puedeEnviar = tieneItems && !enviando && !bloqueada;

  return (
    <div className="shrink-0 bg-aurea-ivory border-t border-aurea-champagne/70 p-4 flex flex-col gap-2">
      <dl className="text-sm flex flex-col gap-1 text-aurea-navy/70">
        <div className="flex justify-between">
          <dt>Subtotal (sin IGV)</dt>
          <dd className="tabular-nums">{soles(subtotalSinIgv)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>IGV incluido</dt>
          <dd className="tabular-nums">{soles(igvCalculado)}</dd>
        </div>
        {esRondaAdicional && totalPrevio > 0 && (
          <div className="flex justify-between pt-1 border-t border-aurea-champagne">
            <dt>Ronda 1 ya enviada</dt>
            <dd className="tabular-nums font-semibold">{soles(totalPrevio)}</dd>
          </div>
        )}
      </dl>
      <div className="flex items-baseline justify-between pt-2 border-t border-aurea-champagne">
        <span className="text-sm font-semibold text-aurea-navy">{esRondaAdicional ? 'Total de la mesa' : 'Total de la comanda'}</span>
        <span className="font-serif font-bold text-2xl text-aurea-navy tabular-nums">
          {soles(esRondaAdicional ? totalPrevio + totalRonda : totalRonda)}
        </span>
      </div>

      <Button
        size="lg"
        className={cn('w-full', !puedeEnviar && !enviando && 'bg-tinta-100 text-tinta-400 shadow-none')}
        disabled={!puedeEnviar}
        loading={enviando}
        leftIcon={bloqueada ? <Lock className="w-4 h-4" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
        onClick={onConfirmarEnvio}
      >
        {enviando
          ? 'Enviando a cocina…'
          : bloqueada
            ? 'Comanda cerrada'
            : !tieneItems
              ? 'Agrega platos para enviar'
              : esRondaAdicional
                ? `Enviar ronda ${rondaActual}`
                : 'Enviar comanda'}
      </Button>
      {puedeEnviar && (
        <p className="text-xs text-aurea-navy/60 text-center">
          {itemsCocina.length} {itemsCocina.length === 1 ? 'plato' : 'platos'} a cocina · {itemsDirecto.length}{' '}
          {itemsDirecto.length === 1 ? 'producto' : 'productos'} de entrega directa
        </p>
      )}
    </div>
  );
};

const FilaItem: React.FC<{
  item: ItemPedidoBorrador;
  directo: boolean;
  bloqueada: boolean;
  onIncrementar: (id: string) => void;
  onDecrementar: (id: string) => void;
  onEliminar: (id: string) => void;
  onNota: (item: ItemPedidoBorrador) => void;
}> = ({ item, directo, bloqueada, onIncrementar, onDecrementar, onEliminar, onNota }) => (
  <div
    className={cn(
      'relative overflow-hidden rounded-xl border bg-white p-3 pl-4 flex flex-col gap-2 shrink-0',
      directo ? 'border-estado-ok-300' : 'border-aurea-champagne/70'
    )}
  >
    <span className={cn('absolute inset-y-0 left-0 w-1', directo ? 'bg-estado-ok-500' : 'bg-aurea-copper')} aria-hidden="true" />
    <div className="flex items-start justify-between gap-2">
      <div>
        <h4 className="text-sm font-semibold text-aurea-navy">{item.nombre}</h4>
        <span className="text-xs text-aurea-navy/60 tabular-nums">{soles(item.precio_unitario)} c/u</span>
      </div>
      <span className="font-serif font-bold text-lg text-aurea-navy tabular-nums">{soles(item.precio_unitario * item.cantidad)}</span>
    </div>

    <div className="pt-2 border-t border-aurea-champagne/50 flex items-center justify-between gap-2">
      <button
        type="button"
        disabled={bloqueada}
        onClick={() => onNota(item)}
        className={cn(
          'min-h-tactil px-3 rounded-xl border text-sm font-semibold flex items-center gap-1.5 min-w-0 disabled:opacity-50',
          item.nota_cocina
            ? 'bg-aurea-champagne/40 border-aurea-copper/50 text-aurea-navy'
            : 'bg-white border-aurea-champagne text-aurea-navy/70 hover:bg-aurea-champagne/25'
        )}
      >
        <MessageSquare className="w-4 h-4 text-cobre-700 shrink-0" aria-hidden="true" />
        <span className="truncate max-w-[150px]">{item.nota_cocina ? item.nota_cocina : directo ? 'Indicación' : 'Nota'}</span>
      </button>

      <div className="flex items-center rounded-xl border border-aurea-champagne bg-white shrink-0">
        <button
          type="button"
          aria-label={`Quitar una unidad de ${item.nombre}`}
          disabled={bloqueada}
          onClick={() => onDecrementar(item.id)}
          className="min-h-tactil min-w-tactil grid place-items-center text-aurea-navy hover:bg-aurea-champagne/25 rounded-l-xl disabled:opacity-50"
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="w-7 text-center font-semibold tabular-nums text-aurea-navy" aria-live="polite">
          {item.cantidad}
        </span>
        <button
          type="button"
          aria-label={`Sumar una unidad de ${item.nombre}`}
          disabled={bloqueada}
          onClick={() => onIncrementar(item.id)}
          className="min-h-tactil min-w-tactil grid place-items-center text-aurea-navy hover:bg-aurea-champagne/25 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Quitar ${item.nombre} de la comanda`}
          disabled={bloqueada}
          onClick={() => onEliminar(item.id)}
          className="min-h-tactil min-w-tactil grid place-items-center text-estado-error-700 hover:bg-estado-error-50 border-l border-aurea-champagne rounded-r-xl disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
);

const Grupo: React.FC<{ icono: typeof ChefHat; titulo: string; cantidad: number; children: React.ReactNode }> = ({
  icono: Icono,
  titulo,
  cantidad,
  children,
}) => (
  <section className="flex flex-col gap-2 shrink-0">
    <div className="flex items-center gap-2">
      <Icono className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-aurea-navy">{titulo}</h3>
      <span className="rounded-full bg-aurea-champagne/50 px-2 text-xs font-semibold tabular-nums text-aurea-navy">{cantidad}</span>
    </div>
    {children}
  </section>
);

export const TicketComandaPanel: React.FC<TicketComandaPanelProps> = ({
  mesaNumero,
  rondaActual,
  itemsBorrador,
  rondaPreviaItems = [],
  totalPrevio = 0,
  onIncrementarCantidad,
  onDecrementarCantidad,
  onEliminarItem,
  onAbrirModalNota,
  onConfirmarEnvio,
  onDescartarBorrador,
  enviando,
  bloqueada = false,
  incrustado = false,
}) => {
  const [mostrarRondaPrevia, setMostrarRondaPrevia] = useState(false);

  const itemsCocina = itemsBorrador.filter((it) => it.requiere_preparacion);
  const itemsDirecto = itemsBorrador.filter((it) => !it.requiere_preparacion);
  const tieneItems = itemsBorrador.length > 0;

  const contenido = (
    <>
      {rondaPreviaItems.length > 0 && (
        <section className="shrink-0 rounded-xl border border-aurea-champagne/70 bg-white overflow-hidden">
          <button
            type="button"
            aria-expanded={mostrarRondaPrevia}
            onClick={() => setMostrarRondaPrevia(!mostrarRondaPrevia)}
            className="w-full min-h-tactil px-3 flex items-center gap-2 text-sm font-semibold text-aurea-navy hover:bg-aurea-champagne/20"
          >
            <CheckCircle2 className="w-4 h-4 text-estado-ok-600" aria-hidden="true" />
            <span className="mr-auto text-left">Ronda 1 · ya enviada</span>
            <span className="font-serif font-bold tabular-nums">{soles(totalPrevio)}</span>
            {mostrarRondaPrevia ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
          </button>
          {mostrarRondaPrevia && (
            <ul className="border-t border-aurea-champagne/50 px-3 py-1 text-sm divide-y divide-aurea-champagne/40">
              {rondaPreviaItems.map((prev) => (
                <li key={prev.id} className="py-2 flex justify-between gap-2">
                  <span>
                    <strong className="tabular-nums text-cobre-700">{prev.cantidad}×</strong> {prev.producto_nombre}
                    {prev.nota_cocina && <span className="block text-xs text-aurea-navy/60">Nota: {prev.nota_cocina}</span>}
                  </span>
                  <span className="tabular-nums shrink-0">{soles(prev.subtotal)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!tieneItems && (
        <div className="shrink-0 rounded-xl border-2 border-dashed border-aurea-champagne bg-white">
          <EstadoVacio
            icono={ShoppingCart}
            titulo="Aún no hay platos"
            descripcion={
              <>
                Toca <strong>Añadir</strong> en la carta para armar el pedido de la mesa {mesaNumero}.
              </>
            }
            className="py-10"
          />
        </div>
      )}

      {itemsCocina.length > 0 && (
        <Grupo icono={ChefHat} titulo="En cocina" cantidad={itemsCocina.length}>
          {itemsCocina.map((item) => (
            <FilaItem
              key={item.id}
              item={item}
              directo={false}
              bloqueada={bloqueada}
              onIncrementar={onIncrementarCantidad}
              onDecrementar={onDecrementarCantidad}
              onEliminar={onEliminarItem}
              onNota={onAbrirModalNota}
            />
          ))}
        </Grupo>
      )}

      {itemsDirecto.length > 0 && (
        <Grupo icono={Zap} titulo="Entrega directa" cantidad={itemsDirecto.length}>
          {itemsDirecto.map((item) => (
            <FilaItem
              key={item.id}
              item={item}
              directo
              bloqueada={bloqueada}
              onIncrementar={onIncrementarCantidad}
              onDecrementar={onDecrementarCantidad}
              onEliminar={onEliminarItem}
              onNota={onAbrirModalNota}
            />
          ))}
        </Grupo>
      )}
    </>
  );

  if (incrustado) {
    return <div className="flex flex-col gap-4">{contenido}</div>;
  }

  return (
    <div className="w-full lg:w-[460px] xl:w-[480px] flex flex-col h-full bg-white border-l border-aurea-champagne/70 shrink-0 shadow-lg">
      <div className="shrink-0 bg-aurea-navy text-white px-4 py-3 flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-aurea-copper/20 border border-aurea-copper/40 text-aurea-copper grid place-items-center" aria-hidden="true">
          <Receipt className="w-5 h-5" />
        </span>
        <div className="mr-auto min-w-0">
          <h2 className="font-serif font-bold text-xl leading-none">Comanda de la mesa {mesaNumero}</h2>
          <p className="text-sm text-tinta-200 mt-1">
            {rondaActual === 1 ? 'Ronda 1 · pedido inicial' : `Ronda ${rondaActual} · consumos adicionales`}
          </p>
        </div>
        {tieneItems && !bloqueada && (
          <button
            type="button"
            onClick={onDescartarBorrador}
            className="min-h-tactil px-3 rounded-xl text-sm font-semibold text-estado-error-300 hover:bg-white/10 flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Descartar
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scroll-fino p-4 flex flex-col gap-4">{contenido}</div>

      <PieTicketComanda
        rondaActual={rondaActual}
        itemsBorrador={itemsBorrador}
        totalPrevio={totalPrevio}
        onConfirmarEnvio={onConfirmarEnvio}
        enviando={enviando}
        bloqueada={bloqueada}
      />
    </div>
  );
};
