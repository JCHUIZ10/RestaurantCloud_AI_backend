import React from 'react';
import { AlertTriangle, Hourglass } from 'lucide-react';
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
      <p
        role="status"
        className="flex items-start gap-2.5 text-sm rounded-xl border border-estado-alerta-200 bg-estado-alerta-50 px-3 py-2.5 text-estado-alerta-900"
      >
        <AlertTriangle className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
        <span>
          El PDF no está disponible por ahora. Este comprobante es válido: guarda el enlace y vuelve a intentarlo más
          tarde.
        </span>
      </p>
    );
  }

  if (estado === 'generando') {
    return (
      <p
        role="status"
        className="flex items-start gap-2.5 text-sm rounded-xl border border-aurea-navy/25 bg-aurea-navy/5 px-3 py-2.5 text-aurea-navy"
      >
        <Hourglass className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
        <span>
          {demorado
            ? 'El PDF está tardando más de lo normal. Puedes seguir usando este comprobante y recargar la página en unos minutos.'
            : 'Estamos preparando tu PDF. Esta página se actualiza sola cuando esté listo.'}
        </span>
      </p>
    );
  }

  return null;
};
