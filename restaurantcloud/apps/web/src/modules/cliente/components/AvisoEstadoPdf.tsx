import React from 'react';
import type { ComprobantePublicoDTO } from '@/types/comprobante';

interface AvisoEstadoPdfProps {
  estado?: NonNullable<ComprobantePublicoDTO['documento_digital']>['estado'];
  /** Verdadero cuando el PDF sigue en preparación tras el tiempo de espera de la página. */
  demorado?: boolean;
}

/** Explica al cliente por qué el PDF no está disponible, sin dejar el botón desactivado sin motivo. */
export const AvisoEstadoPdf: React.FC<AvisoEstadoPdfProps> = ({ estado, demorado = false }) => {
  if (estado === 'error') {
    return (
      <p role="status" className="text-[11px] leading-snug text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
        El PDF no está disponible por ahora. Este comprobante web es válido: guarda el enlace y vuelve a intentarlo
        más tarde.
      </p>
    );
  }

  if (estado === 'generando' && demorado) {
    return (
      <p role="status" className="text-[11px] leading-snug text-aurea-navy/70 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
        El PDF está tardando más de lo normal. Puedes seguir usando este comprobante y recargar la página en unos minutos.
      </p>
    );
  }

  return null;
};
