import React from 'react';
import { EstadoBadge } from '@/components/ui';

/**
 * Hoy la reserva para días de mucho movimiento siempre se incluye (la calcula el servidor).
 * El interruptor se muestra bloqueado hasta que el servidor acepte comprar sin reserva.
 */
export const InterruptorReserva: React.FC = () => (
  <div className="flex items-start gap-3 rounded-xl border border-aurea-champagne/70 bg-white px-3.5 py-2.5 shadow-sm md:max-w-md">
    <span role="switch" aria-checked="true" aria-disabled="true" aria-label="Incluir reserva de seguridad" className="mt-0.5 w-11 h-6 rounded-full bg-tinta-300 relative shrink-0">
      <span className="absolute right-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow" />
    </span>
    <span className="min-w-0">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-aurea-navy">
        Incluir reserva de seguridad <EstadoBadge tono="neutro">Próximamente</EstadoBadge>
      </span>
      <span className="block text-xs text-aurea-navy/60 mt-0.5">Cubre los días de mucho movimiento. Hoy siempre se incluye.</span>
    </span>
  </div>
);
