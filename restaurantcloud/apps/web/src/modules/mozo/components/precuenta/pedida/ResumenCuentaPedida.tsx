import React from 'react';
import type { DesgloseSUNATMozoDTO } from '../../../../../types/mozo';
import { formatearSoles } from '../estilosComprobante';

interface ResumenCuentaPedidaProps {
  desglose: DesgloseSUNATMozoDTO;
}

/** Total a pagar con su desglose de impuestos, sobre fondo claro. */
export const ResumenCuentaPedida: React.FC<ResumenCuentaPedidaProps> = ({ desglose }) => (
  <section className="rounded-2xl border border-aurea-champagne/80 bg-white shadow-sm p-4 space-y-2">
    <h3 className="text-xs font-bold uppercase tracking-wide text-cobre-700">Resumen de la cuenta</h3>

    <dl className="text-sm space-y-1.5">
      <div className="flex justify-between">
        <dt className="text-tinta-600">Consumo</dt>
        <dd className="tabular-nums">{formatearSoles(desglose.consumo_bruto)}</dd>
      </div>
      {desglose.descuento_comercial > 0 && (
        <div className="flex justify-between text-estado-ok-700">
          <dt>Descuento</dt>
          <dd className="tabular-nums">- {formatearSoles(desglose.descuento_comercial)}</dd>
        </div>
      )}
    </dl>

    <div className="border-t border-aurea-champagne/70 pt-2 flex items-end justify-between gap-3">
      <div>
        <p className="text-sm font-bold text-aurea-navy">Total a pagar</p>
        <p className="text-xs text-tinta-600">IGV incluido</p>
      </div>
      <p className="font-serif font-bold text-3xl leading-none text-aurea-navy tabular-nums whitespace-nowrap">
        {formatearSoles(desglose.total_neto)}
      </p>
    </div>

    <dl className="text-xs text-tinta-600 space-y-1 border-t border-aurea-champagne/50 pt-2">
      <div className="flex justify-between">
        <dt>Base imponible</dt>
        <dd className="tabular-nums">{formatearSoles(desglose.base_imponible)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>IGV (18 %)</dt>
        <dd className="tabular-nums">{formatearSoles(desglose.igv)}</dd>
      </div>
    </dl>
  </section>
);
