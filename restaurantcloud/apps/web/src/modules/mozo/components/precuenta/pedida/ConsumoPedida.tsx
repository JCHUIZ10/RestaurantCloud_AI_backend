import React from 'react';
import { Receipt } from 'lucide-react';
import type { PrecuentaItemDTO } from '../../../../../types/mozo';
import { EstadoCocinaBadge } from '../EstadoCocinaBadge';
import { formatearSoles } from '../estilosComprobante';

interface ConsumoPedidaProps {
  items: PrecuentaItemDTO[];
}

/** Platos de la mesa con su avance en cocina y el consumo acumulado. */
export const ConsumoPedida: React.FC<ConsumoPedidaProps> = ({ items }) => {
  const acumulado = items.reduce((acc, it) => acc + it.subtotal, 0);

  return (
    <section className="rounded-2xl border border-aurea-champagne/80 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-2 border-b border-aurea-champagne/60">
        <Receipt className="w-4 h-4 text-cobre-700" aria-hidden="true" />
        <h3 className="text-sm font-bold text-aurea-navy">Consumo de la mesa</h3>
        <span className="ml-auto text-xs text-tinta-600">
          {items.length} {items.length === 1 ? 'producto' : 'productos'}
        </span>
      </div>

      <ul className="divide-y divide-aurea-champagne/50">
        {items.map((item, indice) => (
          <li key={`${item.id ?? item.producto_id}-${indice}`} className="px-4 py-2.5 flex items-start gap-3">
            <span className="min-w-9 h-7 px-1.5 rounded-lg bg-cobre-100 text-cobre-800 text-xs font-bold grid place-items-center shrink-0">
              {item.cantidad}×
            </span>
            <div className="min-w-0 mr-auto">
              <p className="text-sm font-semibold leading-snug text-aurea-navy">{item.nombre || item.producto_nombre}</p>
              <p className="text-xs text-tinta-600">{formatearSoles(item.precio_unitario)} c/u</p>
            </div>
            <div className="shrink-0 flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <EstadoCocinaBadge estado={item.estado_cocina} tema="claro" />
              <span className="text-sm font-bold tabular-nums text-aurea-navy sm:w-20 sm:text-right">
                {formatearSoles(item.subtotal)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div className="px-4 py-2.5 flex justify-between text-sm bg-champan-50 border-t border-aurea-champagne/60">
        <span className="text-tinta-600">Consumo acumulado</span>
        <strong className="tabular-nums text-aurea-navy">{formatearSoles(acumulado)}</strong>
      </div>
    </section>
  );
};
