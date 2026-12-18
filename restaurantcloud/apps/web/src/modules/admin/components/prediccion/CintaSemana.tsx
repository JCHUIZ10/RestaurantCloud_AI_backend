import React from 'react';
import { ShoppingBasket } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { PronosticoDTO } from '@/types/prediccion';
import { diaCorto, formatoEntero, totalesPorDia } from './utilidades';

interface CintaSemanaProps {
  pronostico: PronosticoDTO;
  /** Días que cubre la compra elegida: esos días se resaltan */
  cobertura: number;
  className?: string;
}

/** La semana de un vistazo: barras pequeñas de lo que se espera vender y el tramo que cubre tu compra. */
export const CintaSemana: React.FC<CintaSemanaProps> = ({ pronostico, cobertura, className }) => {
  const dias = totalesPorDia(pronostico);
  if (dias.length === 0) return null;

  const mayor = Math.max(...dias.map((d) => d.p50));
  const cubiertos = dias.slice(0, cobertura);
  const total = cubiertos.reduce((n, d) => n + d.p50, 0);

  return (
    <section aria-labelledby="titulo-semana" className={cn('bg-white rounded-2xl border border-aurea-champagne/50 shadow-sm p-4 sm:p-5 flex flex-col gap-3', className)}>
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
        <h2 id="titulo-semana" className="font-serif font-bold text-lg text-aurea-navy">Lo que esperamos vender</h2>
        <p className="text-sm text-aurea-navy/70">
          En esos {cubiertos.length} días: <strong className="text-aurea-navy tabular-nums">≈ {formatoEntero(Math.round(total))}</strong> platos y bebidas
        </p>
      </div>

      <ol aria-label="Platos y bebidas esperados por día" className="grid grid-cols-7 gap-2 items-end">
        {dias.map((d, i) => {
          const { dia, numero } = diaCorto(d.fecha);
          const dentro = i < cobertura;
          const cerrado = Math.round(d.p50) === 0;
          const alto = Math.max(6, Math.round((d.p50 / (mayor || 1)) * 60));
          return (
            <li key={d.fecha} className="flex flex-col items-center justify-end gap-1.5 min-w-0">
              <span className={cn('text-xs font-bold tabular-nums', dentro ? 'text-aurea-navy' : 'text-aurea-navy/60')}>{cerrado ? '—' : formatoEntero(Math.round(d.p50))}</span>
              <div className="w-full flex items-end justify-center h-[60px]" aria-hidden="true">
                {cerrado ? (
                  <div className="w-full max-w-9 h-3.5 rounded-md border border-dashed border-aurea-navy/30" />
                ) : (
                  <div className={cn('w-full max-w-9 rounded-t-md', dentro ? 'bg-aurea-navy' : 'bg-aurea-champagne')} style={{ height: `${alto}px` }} />
                )}
              </div>
              <span className={cn('text-xs text-center leading-tight', dentro ? 'font-semibold text-aurea-navy' : 'text-aurea-navy/70')}>
                {dia}
                <span className="block sm:inline sm:ml-1">{numero}</span>
              </span>
              {cerrado && <span className="text-xs text-aurea-navy/60 -mt-1">Cerrado</span>}
              {dentro && <span className="sr-only">Incluido en tu compra</span>}
            </li>
          );
        })}
      </ol>
      <div className="grid grid-cols-7 gap-2 -mt-0.5" aria-hidden="true">
        <div style={{ gridColumn: `1 / span ${Math.min(cobertura, dias.length)}` }} className="border-t-2 border-aurea-navy pt-1.5 text-xs font-semibold text-aurea-navy flex items-center gap-1.5">
          <ShoppingBasket className="w-3.5 h-3.5 text-cobre-600 shrink-0" />
          <span className="truncate">Tu compra cubre estos {cubiertos.length} días</span>
        </div>
      </div>
    </section>
  );
};
