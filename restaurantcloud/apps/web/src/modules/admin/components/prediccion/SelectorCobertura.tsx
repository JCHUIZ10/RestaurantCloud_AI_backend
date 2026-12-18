import React from 'react';
import { CalendarDays, CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { CoberturaDias } from '@/types/prediccion';
import { diaConNumero } from './utilidades';

interface SelectorCoberturaProps {
  valor: CoberturaDias;
  onChange: (cobertura: CoberturaDias) => void;
  /** Primer día pronosticado, para decir hasta qué día alcanza cada opción */
  fechaInicio: string;
  deshabilitado?: boolean;
}

const OPCIONES: CoberturaDias[] = [3, 5, 7];

function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  const f = new Date(a, m - 1, d + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

/** Cuántos días quiere cubrir la compra: 3, 5 o 7, en tarjetas. */
export const SelectorCobertura: React.FC<SelectorCoberturaProps> = ({ valor, onChange, fechaInicio, deshabilitado }) => (
  <section aria-labelledby="titulo-cobertura" className="bg-white rounded-2xl border border-aurea-champagne/50 shadow-sm p-4 sm:p-5 space-y-3">
    <div className="flex items-center gap-2.5">
      <span className="w-9 h-9 rounded-xl bg-champan-100 text-cobre-700 grid place-items-center shrink-0" aria-hidden="true">
        <CalendarDays className="w-5 h-5" />
      </span>
      <h2 id="titulo-cobertura" className="font-serif font-bold text-lg leading-tight text-aurea-navy">¿Para cuántos días quieres comprar?</h2>
    </div>
    <div role="radiogroup" aria-labelledby="titulo-cobertura" className="grid grid-cols-3 gap-2.5">
      {OPCIONES.map((n) => {
        const activa = n === valor;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={activa}
            disabled={deshabilitado}
            onClick={() => !activa && onChange(n)}
            className={cn(
              'min-h-tactil rounded-2xl border-2 px-3 sm:px-4 py-2.5 sm:py-3 text-left transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2',
              activa ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory shadow-md' : 'bg-white border-aurea-champagne text-aurea-navy hover:border-aurea-copper'
            )}
          >
            <span className="flex items-center justify-between gap-1">
              <span className="font-serif font-bold leading-none tabular-nums text-3xl sm:text-4xl">{n}</span>
              {activa ? <CheckCircle2 className="w-5 h-5 text-aurea-champagne" aria-hidden="true" /> : <Circle className="w-5 h-5 text-aurea-navy/30" aria-hidden="true" />}
            </span>
            <span className="block text-sm font-semibold mt-1">días</span>
            <span className={cn('block text-xs mt-0.5', activa ? 'text-aurea-champagne' : 'text-aurea-navy/70')}>
              Hasta el {diaConNumero(sumarDias(fechaInicio, n - 1))}
            </span>
          </button>
        );
      })}
    </div>
  </section>
);
