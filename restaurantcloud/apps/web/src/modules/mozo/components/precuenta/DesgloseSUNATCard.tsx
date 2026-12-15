import React from 'react';
import { FileText } from 'lucide-react';
import type { DesgloseSUNATMozoDTO } from '../../../../types/mozo';

interface DesgloseSUNATCardProps {
  desglose: DesgloseSUNATMozoDTO;
}

export const DesgloseSUNATCard: React.FC<DesgloseSUNATCardProps> = ({ desglose }) => {
  return (
    <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <FileText className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Resumen de la cuenta</h2>
      </div>

      <dl className="px-4 pb-3 flex flex-col gap-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-tinta-300">Consumo</dt>
          <dd className="tabular-nums text-white">S/ {desglose.consumo_bruto.toFixed(2)}</dd>
        </div>
        {desglose.descuento_comercial > 0 && (
          <div className="flex justify-between text-estado-ok-300">
            <dt>Descuento</dt>
            <dd className="tabular-nums">-S/ {desglose.descuento_comercial.toFixed(2)}</dd>
          </div>
        )}
      </dl>

      <div className="mx-4 py-3 border-y border-white/10 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Total a pagar</p>
          <p className="text-xs text-tinta-300">IGV incluido</p>
        </div>
        <span className="font-serif font-bold text-4xl text-aurea-copper tabular-nums leading-none">
          S/ {desglose.total_neto.toFixed(2)}
        </span>
      </div>

      <dl className="px-4 py-3 flex flex-col gap-1 text-xs">
        <div className="flex justify-between">
          <dt className="text-tinta-300">Base imponible</dt>
          <dd className="tabular-nums text-white">S/ {desglose.base_imponible.toFixed(2)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-tinta-300">IGV (18 %)</dt>
          <dd className="tabular-nums text-white">S/ {desglose.igv.toFixed(2)}</dd>
        </div>
      </dl>
    </section>
  );
};
