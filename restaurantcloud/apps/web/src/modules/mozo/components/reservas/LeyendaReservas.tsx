import React from 'react';
import { cn } from '@/shared/utils';
import { ESTILOS_ESTADO } from './estadosReserva';

/** Qué significa cada color de la agenda de reservas. */
export const LeyendaReservas: React.FC = () => (
  <ul
    aria-label="Significado de los colores"
    className="flex flex-wrap items-center justify-center gap-x-3 md:gap-x-4 gap-y-1 text-xs text-aurea-navy"
  >
    {Object.values(ESTILOS_ESTADO).map((estado) => (
      <li key={estado.nombre} className="inline-flex items-center gap-1.5">
        <span className={cn('w-3 h-3 rounded-full', estado.punto)} aria-hidden="true" />
        {estado.nombre}
      </li>
    ))}
  </ul>
);
