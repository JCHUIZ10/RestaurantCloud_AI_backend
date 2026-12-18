import React from 'react';
import { Check, TriangleAlert } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import { cn } from '@/shared/utils';
import { formatoSoles } from './utilidades';

interface InterruptorReservaProps {
  conReserva: boolean;
  onCambiar: (conReserva: boolean) => void;
  /** Lo que cuesta la reserva en lo que está pendiente: lo que se ahorraría al apagarla */
  diferencia: number;
}

/**
 * «Incluir reserva de seguridad»: suma un margen para los días de mucho movimiento (lo calcula el servidor).
 * Apagarlo no cambia lo ya decidido ni lo que el usuario escribió a mano.
 */
export const InterruptorReserva: React.FC<InterruptorReservaProps> = ({ conReserva, onCambiar, diferencia }) => {
  const sinDiferencia = diferencia < 0.005;
  const pista = sinDiferencia
    ? 'Esta semana no hay reserva que sumar: lo que tienes ya la cubre. Puedes dejarlo como está.'
    : conReserva
      ? `Suma un poco más para los días de mucho movimiento (≈ ${formatoSoles(diferencia)} del total). Lo que cambies a mano no se toca.`
      : `Compras solo lo que esperamos que uses y ahorras ≈ ${formatoSoles(diferencia)}, pero podrías quedarte corto si vendes más de lo previsto.`;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={conReserva}
      onClick={() => onCambiar(!conReserva)}
      className={cn(
        'flex items-start gap-3 rounded-xl border-2 bg-white px-3.5 py-3 shadow-sm md:max-w-md text-left min-h-tactil focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper focus-visible:ring-offset-2',
        conReserva ? 'border-aurea-champagne/70' : 'border-estado-alerta-500'
      )}
    >
      <span aria-hidden="true" className={cn('mt-0.5 w-11 h-6 rounded-full relative shrink-0 transition-colors', conReserva ? 'bg-aurea-navy' : 'bg-tinta-400')}>
        <span className={cn('absolute top-0.5 w-5 h-5 rounded-full bg-white shadow grid place-items-center text-aurea-navy transition-all', conReserva ? 'right-0.5' : 'left-0.5')}>
          {conReserva && <Check className="w-3 h-3" />}
        </span>
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-aurea-navy">
          Incluir reserva de seguridad
          {!conReserva && <EstadoBadge tono="alerta" icono={TriangleAlert}>Sin reserva</EstadoBadge>}
        </span>
        <span className="block text-xs text-aurea-navy/70 mt-0.5">{pista}</span>
      </span>
    </button>
  );
};
