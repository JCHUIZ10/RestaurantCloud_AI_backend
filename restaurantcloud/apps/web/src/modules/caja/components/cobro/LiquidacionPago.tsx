import React from 'react';
import { Hash, Receipt, Wallet, type LucideIcon } from 'lucide-react';
import { formatPEN } from '@/shared/utils';
import type { CuentaFiscalItem } from './cuentaFiscal';
import { MEDIOS_PAGO } from './mediosPago';

const Fila: React.FC<{ icono: LucideIcon; rotulo: string; valor: string }> = ({ icono: Icono, rotulo, valor }) => (
  <div className="flex items-center gap-3 py-2">
    <span className="w-8 h-8 rounded-lg grid place-items-center shrink-0 bg-cobre-100 text-cobre-700">
      <Icono className="w-4 h-4" aria-hidden="true" />
    </span>
    <dt className="text-sm mr-auto">{rotulo}</dt>
    <dd className="text-lg font-bold tabular-nums whitespace-nowrap">{valor}</dd>
  </div>
);

/** Detalle de una cuenta ya cobrada: lo recibido, el total y el vuelto a entregar. */
export const LiquidacionPago: React.FC<{ cuenta: CuentaFiscalItem }> = ({ cuenta }) => {
  const medio = MEDIOS_PAGO[cuenta.medio_pago];
  const Icono = medio.icono;
  // Sin token el cobro es anterior a esta sesión y no se conoce cuánto se recibió
  const cobradoAhora = Boolean(cuenta.token_digital);
  const enEfectivo = cobradoAhora && cuenta.medio_pago === 'efectivo';

  let rotulo = 'Pagado';
  let nota = cobradoAhora ? 'Sin vuelto que entregar' : 'Cobrada anteriormente';
  let monto = cuenta.total_neto;
  if (enEfectivo) {
    rotulo = cuenta.vuelto > 0 ? 'Vuelto' : 'Sin vuelto';
    nota = cuenta.vuelto > 0 ? 'Entrégalo al cliente' : 'Pago exacto';
    monto = cuenta.vuelto;
  }

  return (
    <div className="rounded-2xl border border-aurea-champagne overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-champan-100">
        <p className="text-xs font-bold uppercase tracking-wide">Detalle del pago</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold">
          <Icono className="w-3.5 h-3.5" aria-hidden="true" />
          {medio.nombre}
        </span>
      </div>
      <dl className="px-4 py-1 divide-y divide-cobre-200">
        {enEfectivo && <Fila icono={Wallet} rotulo="Recibido del cliente" valor={formatPEN(cuenta.monto_recibido)} />}
        {cuenta.medio_pago === 'billetera_digital' && cuenta.numero_operacion && (
          <Fila icono={Hash} rotulo="N° de operación" valor={cuenta.numero_operacion} />
        )}
        <Fila
          icono={Receipt}
          rotulo="Total de la cuenta"
          valor={`${enEfectivo ? '− ' : ''}${formatPEN(cuenta.total_neto)}`}
        />
      </dl>
      <div className="mt-auto flex items-center justify-between gap-3 px-4 py-3 bg-estado-ok-700 text-white">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide">{rotulo}</p>
          <p className="text-xs">{nota}</p>
        </div>
        <p className="font-serif font-bold text-4xl tabular-nums whitespace-nowrap">{formatPEN(monto)}</p>
      </div>
    </div>
  );
};
