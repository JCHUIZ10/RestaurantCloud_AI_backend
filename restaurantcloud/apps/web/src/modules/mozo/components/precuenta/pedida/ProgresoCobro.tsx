import React from 'react';
import { Wallet } from 'lucide-react';
import type { PrecuentaSubcuentaDTO } from '../../../../../types/mozo';
import { formatearSoles } from '../estilosComprobante';

interface ProgresoCobroProps {
  subcuentas: PrecuentaSubcuentaDTO[];
}

/** Avance de cobro de la cuenta dividida: subcuentas cobradas e importe cobrado frente al pendiente. */
export const ProgresoCobro: React.FC<ProgresoCobroProps> = ({ subcuentas }) => {
  const cobradas = subcuentas.filter((s) => s.estado === 'cobrado');
  const importeTotal = subcuentas.reduce((acc, s) => acc + Number(s.total_neto), 0);
  const importeCobrado = cobradas.reduce((acc, s) => acc + Number(s.total_neto), 0);
  const porcentaje = importeTotal > 0 ? Math.round((importeCobrado / importeTotal) * 100) : 0;

  return (
    <section aria-label="Avance de cobro" className="rounded-2xl border border-aurea-champagne/80 bg-white shadow-sm p-3.5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-lg bg-aurea-navy/10 text-aurea-navy grid place-items-center" aria-hidden="true">
            <Wallet className="w-4 h-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-aurea-navy">
              {cobradas.length} de {subcuentas.length} subcuentas cobradas
            </p>
            <p className="text-xs text-tinta-600">El cobro de cada comprobante se hace en Caja</p>
          </div>
        </div>
        <div className="text-xs font-semibold sm:text-right">
          <p className="text-estado-ok-700">Cobrado {formatearSoles(importeCobrado)}</p>
          <p className="text-estado-alerta-800">Pendiente {formatearSoles(importeTotal - importeCobrado)}</p>
        </div>
      </div>

      <div
        className="mt-3 h-2.5 rounded-full bg-tinta-100 overflow-hidden"
        role="progressbar"
        aria-label="Importe cobrado"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentaje}
      >
        <div
          className="h-full rounded-full bg-estado-ok-600 transition-all duration-500"
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </section>
  );
};
