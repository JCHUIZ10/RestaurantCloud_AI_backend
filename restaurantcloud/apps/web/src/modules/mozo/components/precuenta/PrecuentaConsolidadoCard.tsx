import React from 'react';
import { Receipt } from 'lucide-react';
import type { PrecuentaItemDTO } from '../../../../types/mozo';
import { EstadoCocinaBadge } from './EstadoCocinaBadge';
import { cn } from '@/shared/utils';

interface PrecuentaConsolidadoCardProps {
  items: PrecuentaItemDTO[];
  className?: string;
  /** Sustituye el alto máximo de la lista cuando el contenedor la estira */
  claseLista?: string;
}

export const PrecuentaConsolidadoCard: React.FC<PrecuentaConsolidadoCardProps> = ({ items, className, claseLista }) => {
  const consumoAcumulado = items.reduce((acc, i) => acc + i.subtotal, 0);

  return (
    <section className={cn('rounded-xl border border-aurea-copper/25 bg-aurea-navy', className)}>
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <Receipt className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Consumo de la mesa</h2>
        <span className="ml-auto text-xs text-tinta-300">
          {items.length} {items.length === 1 ? 'producto' : 'productos'}
        </span>
      </div>

      <ul className={cn('divide-y divide-white/10 border-t border-white/10 max-h-[380px] overflow-y-auto scroll-fino', claseLista)}>
        {items.map((item, index) => (
          <li
            key={`${item.producto_id || item.id || index}-${index}`}
            className="px-4 py-3 flex items-start gap-3"
          >
            <span className="mt-0.5 shrink-0 rounded-md bg-aurea-copper/20 text-aurea-champagne text-sm font-semibold tabular-nums px-2 py-0.5 border border-aurea-copper/30">
              {item.cantidad}×
            </span>

            <div className="mr-auto min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-white">
                  {item.nombre || item.producto_nombre || 'Producto'}
                </span>
                <EstadoCocinaBadge estado={item.estado_cocina} />
              </div>
              {item.nota_cocina && (
                <p className="text-sm text-aurea-copper italic mt-0.5">Nota: {item.nota_cocina}</p>
              )}
              <p className="text-xs text-tinta-300 tabular-nums">S/ {item.precio_unitario.toFixed(2)} c/u</p>
            </div>

            <span className="text-sm font-semibold text-white tabular-nums whitespace-nowrap">
              S/ {item.subtotal.toFixed(2)}
            </span>
          </li>
        ))}

        {items.length === 0 && (
          <li className="px-4 py-8 text-center text-tinta-300 text-sm">
            Todavía no hay consumos registrados en esta mesa.
          </li>
        )}
      </ul>

      <div className="px-4 py-2.5 border-t border-white/10 flex justify-between text-sm text-tinta-300">
        <span>Consumo acumulado</span>
        <span className="tabular-nums font-semibold text-white">S/ {consumoAcumulado.toFixed(2)}</span>
      </div>
    </section>
  );
};
