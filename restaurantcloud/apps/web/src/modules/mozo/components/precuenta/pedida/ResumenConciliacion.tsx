import React from 'react';
import { AlertCircle, CheckCircle2, Scale } from 'lucide-react';
import type { PrecuentaSubcuentaDTO } from '../../../../../types/mozo';
import { formatearSoles } from '../estilosComprobante';

interface ResumenConciliacionProps {
  subcuentas: PrecuentaSubcuentaDTO[];
  /** Consumo bruto de toda la mesa, antes de descuentos y recargos. */
  consumoMesa: number;
}

const redondear = (valor: number) => Math.round(valor * 100) / 100;

/** Compara la suma de las subcuentas con el consumo de la mesa para detectar diferencias. */
export const ResumenConciliacion: React.FC<ResumenConciliacionProps> = ({ subcuentas, consumoMesa }) => {
  const sumaBruta = redondear(
    subcuentas.reduce((acc, s) => acc + Number(s.subtotal_bruto ?? s.total_neto), 0)
  );
  const descuentos = redondear(subcuentas.reduce((acc, s) => acc + Number(s.descuento ?? 0), 0));
  const recargos = redondear(subcuentas.reduce((acc, s) => acc + Number(s.monto_recargo ?? 0), 0));
  const totalComprobantes = redondear(subcuentas.reduce((acc, s) => acc + Number(s.total_neto), 0));
  const igvTotal = redondear(subcuentas.reduce((acc, s) => acc + Number(s.igv ?? 0), 0));
  const diferencia = redondear(consumoMesa - sumaBruta);
  const cuadra = Math.abs(diferencia) < 0.01;

  return (
    <aside className="rounded-2xl border border-aurea-champagne/80 bg-white shadow-sm p-4 space-y-2">
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cobre-700">
        <Scale className="w-4 h-4" aria-hidden="true" />
        Resumen de la mesa
      </h3>

      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-tinta-600">Consumo de la mesa</dt>
          <dd className="tabular-nums">{formatearSoles(consumoMesa)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-tinta-600">Suma de subcuentas</dt>
          <dd className="tabular-nums">{formatearSoles(sumaBruta)}</dd>
        </div>
        {descuentos > 0 && (
          <div className="flex justify-between text-estado-ok-700">
            <dt>Descuentos</dt>
            <dd className="tabular-nums">- {formatearSoles(descuentos)}</dd>
          </div>
        )}
        {recargos > 0 && (
          <div className="flex justify-between text-estado-alerta-800">
            <dt>Recargos</dt>
            <dd className="tabular-nums">+ {formatearSoles(recargos)}</dd>
          </div>
        )}
        <div className="flex justify-between text-xs text-tinta-600">
          <dt>IGV incluido</dt>
          <dd className="tabular-nums">{formatearSoles(igvTotal)}</dd>
        </div>
      </dl>

      <div className="border-t border-aurea-champagne/70 pt-2 flex items-end justify-between gap-3">
        <p className="text-sm font-bold text-aurea-navy">Total a cobrar</p>
        <p className="font-serif font-bold text-3xl leading-none text-aurea-navy tabular-nums whitespace-nowrap">
          {formatearSoles(totalComprobantes)}
        </p>
      </div>

      {cuadra ? (
        <p className="flex items-start gap-2.5 rounded-xl border border-estado-ok-200 bg-estado-ok-50 px-3 py-2.5 text-sm text-estado-ok-800">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <strong className="font-semibold">Las subcuentas cubren todo el consumo.</strong>
        </p>
      ) : (
        <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-estado-error-200 bg-estado-error-50 px-3 py-2.5 text-sm text-estado-error-800">
          <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Las subcuentas no cuadran:</strong>{' '}
            {diferencia > 0
              ? `faltan ${formatearSoles(Math.abs(diferencia))} por asignar.`
              : `sobran ${formatearSoles(Math.abs(diferencia))}.`}
          </span>
        </p>
      )}
    </aside>
  );
};
