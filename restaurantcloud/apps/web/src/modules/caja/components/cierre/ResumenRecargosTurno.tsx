import React from 'react';
import { formatPEN } from '@/shared/utils';
import { CLASE_TARJETA } from './estilosCierre';

interface ResumenRecargosTurnoProps {
  totalNeto: number;
  recargoTarjetas: number;
  recargoBilleteras: number;
  totalRecargos: number;
  ingresoConsumo: number;
}

/**
 * Del total cobrado, cuánto corresponde al consumo y cuánto es recargo por usar tarjeta o billetera
 * (el recargo cubre la comisión de la pasarela). Solo se dibuja cuando el turno tuvo recargos.
 */
export const ResumenRecargosTurno: React.FC<ResumenRecargosTurnoProps> = ({
  totalNeto,
  recargoTarjetas,
  recargoBilleteras,
  totalRecargos,
  ingresoConsumo,
}) => (
  <section className={`${CLASE_TARJETA} p-4 space-y-3`}>
    <h3 className="font-serif font-bold text-lg">Del total cobrado, qué es consumo y qué es recargo</h3>
    <dl className="text-sm space-y-1.5 tabular-nums">
      <div className="flex items-center justify-between gap-3">
        <dt>Cobrado neto (todos los medios)</dt>
        <dd className="font-bold">{formatPEN(totalNeto)}</dd>
      </div>
      {recargoTarjetas > 0 && (
        <div className="flex items-center justify-between gap-3 text-aurea-navy/70">
          <dt>− Recargo por uso de tarjeta</dt>
          <dd>{formatPEN(recargoTarjetas)}</dd>
        </div>
      )}
      {recargoBilleteras > 0 && (
        <div className="flex items-center justify-between gap-3 text-aurea-navy/70">
          <dt>− Recargo por uso de Yape / Plin</dt>
          <dd>{formatPEN(recargoBilleteras)}</dd>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-cobre-200">
        <dt className="font-bold">= Ingreso por consumo</dt>
        <dd className="font-bold text-estado-ok-700">{formatPEN(ingresoConsumo)}</dd>
      </div>
    </dl>
    <p className="text-xs text-aurea-navy/70 leading-snug">
      Los recargos ({formatPEN(totalRecargos)}) son lo que se cobró de más al cliente según el porcentaje configurado.
      La liquidación real del banco o la pasarela puede variar.
    </p>
  </section>
);
