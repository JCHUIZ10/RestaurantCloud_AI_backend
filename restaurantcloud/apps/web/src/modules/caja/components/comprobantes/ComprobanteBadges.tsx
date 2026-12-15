import React from 'react';
import { Banknote, Ban, CircleCheck, FileMinus2 } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import type { ComprobanteHistorialItemDTO, MedioPagoCodigo } from '@/types/caja';
import { ICONOS_MEDIO_PAGO, NOMBRES_MEDIO_DEFECTO } from './comprobanteFormato';

interface MedioPagoChipProps {
  medio: MedioPagoCodigo;
  nombre?: string;
  numeroOperacion?: string | null;
}

/** Medio de pago con su ícono y, si existe, el N° de operación (Yape / Plin). */
export const MedioPagoChip: React.FC<MedioPagoChipProps> = ({ medio, nombre, numeroOperacion }) => {
  const Icono = ICONOS_MEDIO_PAGO[medio] ?? Banknote;

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
        <Icono className="w-4 h-4 text-cobre-600" aria-hidden="true" />
        {nombre || NOMBRES_MEDIO_DEFECTO[medio]}
      </span>
      {numeroOperacion && <span className="text-xs tabular-nums text-aurea-navy/70">Op. {numeroOperacion}</span>}
    </span>
  );
};

interface EstadoFiscalBadgeProps {
  comprobante: ComprobanteHistorialItemDTO;
}

/**
 * Estado fiscal del comprobante. Una nota de crédito no es "vigente" ni "anulada": se muestra
 * como NC junto al documento que modifica, para no confundirla con una venta.
 */
export const EstadoFiscalBadge: React.FC<EstadoFiscalBadgeProps> = ({ comprobante }) => {
  if (comprobante.tipo_comprobante === 'nota_credito') {
    return (
      <span className="inline-flex flex-col items-start gap-0.5">
        <EstadoBadge tono="alerta" icono={FileMinus2}>
          Nota de crédito
        </EstadoBadge>
        {comprobante.documento_modificado && (
          <span className="text-xs text-aurea-navy/70 tabular-nums">Anula {comprobante.documento_modificado}</span>
        )}
      </span>
    );
  }

  if (comprobante.estado === 'anulado') {
    return (
      <span className="inline-flex flex-col items-start gap-0.5">
        <EstadoBadge tono="error" icono={Ban}>
          Anulado
        </EstadoBadge>
        {comprobante.nota_credito_serie_numero && (
          <span className="text-xs text-estado-error-700 tabular-nums">Por {comprobante.nota_credito_serie_numero}</span>
        )}
      </span>
    );
  }

  return (
    <EstadoBadge tono="ok" icono={CircleCheck}>
      Emitido
    </EstadoBadge>
  );
};
