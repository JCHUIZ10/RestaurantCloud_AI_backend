import React from 'react';
import { HandCoins, Info, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn, formatPEN } from '@/shared/utils';
import type { CuentaFiscalItem } from './cuentaFiscal';
import { MEDIOS_PAGO } from './mediosPago';
import { montosSugeridos } from './montosSugeridos';

interface PanelPagoProps {
  cuenta: CuentaFiscalItem;
  montoTexto: string;
  recibidoInsuficiente: boolean;
  numeroOperacionInvalido: boolean;
  onCambiarMonto: (texto: string) => void;
  onMontoExacto: () => void;
  onCambiarNumeroOperacion: (texto: string) => void;
}

const CAJA_DATO =
  'w-full rounded-xl border-2 px-4 py-2 text-center font-bold tabular-nums text-3xl bg-white focus:outline-none focus:ring-2 focus:ring-aurea-copper/40';

/** Cómo se paga: medio definido en la precuenta y el dato que caja debe confirmar. */
export const PanelPago: React.FC<PanelPagoProps> = ({
  cuenta,
  montoTexto,
  recibidoInsuficiente,
  numeroOperacionInvalido,
  onCambiarMonto,
  onMontoExacto,
  onCambiarNumeroOperacion,
}) => {
  const medio = MEDIOS_PAGO[cuenta.medio_pago];
  const Icono = medio.icono;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <span className={cn('w-10 h-10 rounded-xl grid place-items-center shrink-0', medio.tono)}>
          <Icono className="w-5 h-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-bold">{medio.nombre}</p>
          <p className="text-xs text-aurea-navy/70">Medio indicado en la precuenta</p>
        </div>
      </div>

      {cuenta.medio_pago === 'efectivo' && (
        <>
          <div>
            <label htmlFor="cobro-monto-recibido" className="block text-sm font-semibold mb-1.5">
              Monto recibido (S/)
            </label>
            <input
              id="cobro-monto-recibido"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={montoTexto}
              onChange={(e) => onCambiarMonto(e.target.value)}
              aria-invalid={recibidoInsuficiente}
              className={cn(CAJA_DATO, recibidoInsuficiente ? 'border-estado-error-400' : 'border-aurea-copper')}
            />
            <div className="grid grid-cols-4 gap-2 mt-2">
              <Button variant="outline" className="!px-1" onClick={onMontoExacto}>
                Exacto
              </Button>
              {montosSugeridos(cuenta.total_neto).map((monto) => (
                <Button
                  key={monto}
                  variant="outline"
                  className={cn('!px-1 tabular-nums', cuenta.monto_recibido === monto && '!bg-cobre-100')}
                  onClick={() => onCambiarMonto(monto.toFixed(2))}
                >
                  {monto}
                </Button>
              ))}
            </div>
          </div>

          {recibidoInsuficiente ? (
            <p role="alert" className="rounded-xl bg-estado-error-100 text-estado-error-800 px-4 py-3 text-sm font-semibold flex gap-2">
              <TriangleAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
              El monto recibido es menor al total a cobrar.
            </p>
          ) : (
            <p className="rounded-xl bg-estado-ok-50 border border-estado-ok-200 text-estado-ok-800 px-4 py-3 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-bold">
                <HandCoins className="w-5 h-5" aria-hidden="true" />
                Vuelto
              </span>
              <span className="font-serif font-bold text-3xl tabular-nums">{formatPEN(cuenta.vuelto)}</span>
            </p>
          )}
        </>
      )}

      {cuenta.medio_pago === 'billetera_digital' && (
        <>
          <div>
            <label htmlFor="cobro-numero-operacion" className="block text-sm font-semibold mb-1.5">
              N° de operación
            </label>
            <input
              id="cobro-numero-operacion"
              type="text"
              maxLength={30}
              autoComplete="off"
              value={cuenta.numero_operacion}
              onChange={(e) => onCambiarNumeroOperacion(e.target.value)}
              aria-invalid={numeroOperacionInvalido}
              className={cn(CAJA_DATO, 'uppercase', numeroOperacionInvalido ? 'border-estado-error-400' : 'border-aurea-copper')}
            />
          </div>
          <p
            className={cn(
              'rounded-xl p-3 text-sm flex gap-2',
              numeroOperacionInvalido ? 'bg-estado-error-100 text-estado-error-800' : 'bg-champan-100'
            )}
          >
            <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            {numeroOperacionInvalido
              ? 'Ingresa el N° de operación (4 a 30 letras o números) para emitir.'
              : 'Compáralo con la notificación de Yape/Plin del local antes de confirmar.'}
          </p>
        </>
      )}
    </div>
  );
};
