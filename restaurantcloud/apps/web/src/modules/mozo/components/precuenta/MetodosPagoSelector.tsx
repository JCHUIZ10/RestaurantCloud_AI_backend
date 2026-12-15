import React from 'react';
import { Banknote, QrCode, CreditCard, Send, CheckCircle2, Wallet, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { CodigoMetodoPago, OpcionPagoMozoDTO } from '../../../../types/mozo';

interface MetodosPagoSelectorProps {
  opcionesPago: OpcionPagoMozoDTO[];
  metodoSeleccionado: CodigoMetodoPago;
  onSeleccionarMetodo: (metodo: CodigoMetodoPago) => void;
  onAbrirModalQR: () => void;
  onNotificarCaja: () => void;
  enviandoNotificacion: boolean;
  cuentaPedidaExitosa: boolean;
  actor?: 'mozo' | 'cajero';
  isComprobanteValido?: boolean;
  motivoBloqueoComprobante?: string;
  /** En pantallas pequeñas el botón principal lo dibuja la página en una barra fija; aquí solo se oculta */
  accionEnBarraFija?: boolean;
  /** El contenedor dibuja su propio botón principal */
  sinAccion?: boolean;
}

const ICONOS: Partial<Record<CodigoMetodoPago, React.ElementType>> = {
  efectivo: Banknote,
  yape: QrCode,
  plin: QrCode,
  billetera_digital: QrCode,
  tarjeta: CreditCard,
};

const formatoPorcentaje = (n: number) => String(n).replace('.', ',');

export const MetodosPagoSelector: React.FC<MetodosPagoSelectorProps> = ({
  opcionesPago,
  metodoSeleccionado,
  onSeleccionarMetodo,
  onAbrirModalQR,
  onNotificarCaja,
  enviandoNotificacion,
  cuentaPedidaExitosa,
  actor = 'mozo',
  isComprobanteValido = true,
  motivoBloqueoComprobante,
  accionEnBarraFija = false,
  sinAccion = false,
}) => {
  const esCajero = actor === 'cajero';
  // Sin recargo no se muestra nada: un "0 %" solo genera dudas
  const getSubtitulo = (opcion: OpcionPagoMozoDTO): string | null =>
    opcion.comision_porcentaje > 0
      ? `Incluye ${formatoPorcentaje(opcion.comision_porcentaje)} % de recargo`
      : null;

  const textoAccion = esCajero ? 'Generar cuenta' : 'Notificar a Caja';
  const textoEnviado = esCajero ? 'Cuenta generada' : 'Cuenta enviada a Caja';

  return (
    <section className="rounded-xl border border-aurea-copper/25 bg-aurea-navy">
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <Wallet className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-white">Método de pago</h2>
        <span className="ml-auto text-xs text-tinta-300">Elige cómo pagará el cliente</span>
      </div>

      <div className="px-4 pb-4 flex flex-col gap-2">
        <div role="radiogroup" aria-label="Método de pago" className="flex flex-col gap-2">
          {opcionesPago.map((opcion) => {
            const seleccionado = metodoSeleccionado === opcion.codigo;
            const Icono = ICONOS[opcion.codigo] ?? Wallet;
            const subtitulo = getSubtitulo(opcion);

            return (
              <button
                key={opcion.codigo}
                type="button"
                role="radio"
                aria-checked={seleccionado}
                onClick={() => onSeleccionarMetodo(opcion.codigo)}
                className={cn(
                  'w-full text-left rounded-xl border px-3 py-2.5 min-h-14 flex items-center gap-3 transition-colors',
                  seleccionado
                    ? 'border-aurea-copper bg-aurea-copper/15 ring-1 ring-aurea-copper'
                    : 'border-white/15 bg-white/5 hover:bg-white/10'
                )}
              >
                <span className="w-9 h-9 shrink-0 rounded-lg bg-black/30 grid place-items-center text-aurea-copper">
                  <Icono className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="mr-auto min-w-0">
                  <span className="block text-sm font-semibold text-white">{opcion.nombre}</span>
                  {subtitulo && <span className="block text-xs text-tinta-300">{subtitulo}</span>}
                </span>
                <span className="text-right">
                  <span className="block text-xs text-tinta-300">Total</span>
                  <span className="block text-sm font-semibold tabular-nums text-aurea-champagne whitespace-nowrap">
                    S/ {opcion.total_estimado.toFixed(2)}
                  </span>
                </span>
                <span className="w-5 shrink-0">
                  {seleccionado && <CheckCircle2 className="w-5 h-5 text-aurea-copper" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>

        {['yape', 'plin', 'billetera_digital'].includes(metodoSeleccionado) && (
          <div className="mt-1 rounded-xl border border-aurea-copper/40 bg-aurea-copper/10 p-3 flex items-center gap-3">
            <span className="w-9 h-9 shrink-0 rounded-lg bg-aurea-copper/20 text-aurea-copper grid place-items-center">
              <QrCode className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="text-sm text-tinta-100 mr-auto">Muestra el QR al cliente para que pague.</p>
            <Button tema="oscuro" onClick={onAbrirModalQR} className="px-3 whitespace-nowrap">
              Mostrar QR
            </Button>
          </div>
        )}

        {!isComprobanteValido && !cuentaPedidaExitosa && (
          <div
            role="status"
            className="mt-1 rounded-xl border border-estado-alerta-800 bg-estado-alerta-950/50 p-3 text-sm text-tinta-100 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-estado-alerta-300 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{motivoBloqueoComprobante || 'Completa los datos del comprobante para poder emitir la cuenta.'}</span>
          </div>
        )}

        {!sinAccion && (
        <div className="pt-3 mt-1 border-t border-white/10 flex flex-col gap-2">
          <Button
            tema="oscuro"
            size="lg"
            loading={enviandoNotificacion}
            disabled={cuentaPedidaExitosa || !isComprobanteValido}
            onClick={onNotificarCaja}
            leftIcon={
              enviandoNotificacion ? undefined : cuentaPedidaExitosa ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Send className="w-4 h-4" aria-hidden="true" />
              )
            }
            className={cn(
              'w-full',
              accionEnBarraFija && 'hidden lg:inline-flex',
              cuentaPedidaExitosa && 'bg-estado-ok-950/60 text-estado-ok-300 disabled:opacity-100',
              !cuentaPedidaExitosa && !isComprobanteValido && 'bg-tinta-800 text-tinta-400'
            )}
          >
            {enviandoNotificacion
              ? esCajero
                ? 'Generando cuenta…'
                : 'Enviando a Caja…'
              : cuentaPedidaExitosa
                ? textoEnviado
                : textoAccion}
          </Button>
          <p className="text-xs text-tinta-300 text-center">
            {cuentaPedidaExitosa
              ? 'La mesa ya está en Cuenta pedida.'
              : esCajero
                ? 'La mesa quedará en Cuenta pedida hasta que se cobre.'
                : 'La mesa pasará a Cuenta pedida y Caja recibirá el aviso.'}
          </p>
        </div>
        )}
      </div>
    </section>
  );
};
