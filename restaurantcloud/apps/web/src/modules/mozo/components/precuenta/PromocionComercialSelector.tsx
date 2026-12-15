import React from 'react';
import { Tag, Check } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { PromocionSedeDTO } from '../../../../types/mozo';
import { calcularDescuentoPromocion, etiquetaPromocion } from '../../utils/descuentoPromocion';

interface PromocionComercialSelectorProps {
  promocionesDisponibles: PromocionSedeDTO[];
  promocionSeleccionada: PromocionSedeDTO | null;
  onSeleccionarPromocion: (promocion: PromocionSedeDTO | null) => void;
  consumoBruto: number;
}

const claseOpcion = (seleccionada: boolean) =>
  cn(
    'text-left rounded-xl border p-3 flex flex-col gap-1 min-h-24 min-w-44 shrink-0 sm:min-w-0 transition-colors',
    seleccionada
      ? 'border-aurea-copper bg-aurea-copper/15 ring-1 ring-aurea-copper'
      : 'border-white/15 bg-white/5 hover:bg-white/10'
  );

export const PromocionComercialSelector: React.FC<PromocionComercialSelectorProps> = ({
  promocionesDisponibles,
  promocionSeleccionada,
  onSeleccionarPromocion,
  consumoBruto,
}) => {
  return (
    <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <Tag className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Promociones de la sede</h2>
      </div>

      <div className="px-4 pb-4 flex sm:grid sm:grid-cols-3 gap-2.5 overflow-x-auto scroll-fino">
        <button
          type="button"
          aria-pressed={promocionSeleccionada === null}
          onClick={() => onSeleccionarPromocion(null)}
          className={claseOpcion(promocionSeleccionada === null)}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-white truncate">Sin descuento</span>
            {promocionSeleccionada === null && <Check className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />}
          </span>
          <span className="text-xs text-tinta-300">Tarifa regular</span>
          <span className="mt-auto pt-1 text-sm font-semibold tabular-nums text-tinta-200">S/ 0.00</span>
        </button>

        {promocionesDisponibles.map((promo) => {
          const seleccionada = promocionSeleccionada?.id === promo.id;
          const montoAhorro = calcularDescuentoPromocion(promo, consumoBruto);

          return (
            <button
              key={promo.id}
              type="button"
              aria-pressed={seleccionada}
              onClick={() => onSeleccionarPromocion(promo)}
              className={claseOpcion(seleccionada)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white truncate">{promo.nombre}</span>
                {seleccionada && <Check className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />}
              </span>
              <span className="text-xs text-tinta-300 line-clamp-1">
                {promo.descripcion || (promo as any).descripcion_condicion || ''}
              </span>
              <span className="mt-auto flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-1">
                <EstadoBadge tema="oscuro" tono="ok">{etiquetaPromocion(promo)}</EstadoBadge>
                <span className="text-sm font-semibold tabular-nums text-estado-ok-300 whitespace-nowrap">
                  -S/ {montoAhorro.toFixed(2)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
