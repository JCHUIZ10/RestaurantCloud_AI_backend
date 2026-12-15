import React, { useState } from 'react';
import { X, Check, Copy, CheckCircle2, Smartphone, AlertCircle } from 'lucide-react';
import { Button, IconButton } from '@/components/ui';
import { QRCodeSVG } from 'qrcode.react';
import type { DetalleBilleteraDigitalDTO } from '../../../../types/mozo';
import { esNumeroOperacionValido, normalizarNumeroOperacion } from '@/shared/utils';

interface ModalQRBilleteraProps {
  isOpen: boolean;
  onClose: () => void;
  detalle?: DetalleBilleteraDigitalDTO | null;
  monto: number;
  /** Recibe el N° de operación ya normalizado; solo se llama con un número válido y el pago verificado */
  onConfirmarPago: (numeroOperacion: string) => void;
  actor?: 'mozo' | 'cajero';
  /** Mensaje de rechazo del servidor (por ejemplo, un N° de operación ya usado) */
  errorExterno?: string | null;
  enviando?: boolean;
}

export const ModalQRBilletera: React.FC<ModalQRBilleteraProps> = ({
  isOpen,
  onClose,
  detalle,
  monto,
  onConfirmarPago,
  actor = 'mozo',
  errorExterno = null,
  enviando = false,
}) => {
  const [numeroOperacion, setNumeroOperacion] = useState('');
  const [copiado, setCopiado] = useState(false);
  // Empieza desmarcada: confirmar el pago exige validar la transferencia de forma consciente
  const [verificadoMozo, setVerificadoMozo] = useState(false);

  if (!isOpen) return null;

  // Los datos de cobro salen solo de la configuración de la sede; no hay valores de respaldo
  const qrPayload = detalle?.qr_payload || '';
  const telefono = detalle?.telefono || '';
  const titular = detalle?.titular || '';
  const ruc = detalle?.ruc || '';

  if (!qrPayload.trim()) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
        <div role="dialog" aria-modal="true" aria-labelledby="qr-sin-configurar" className="bg-aurea-navy border border-aurea-copper/40 rounded-2xl max-w-md w-full shadow-2xl p-5 flex flex-col gap-4">
          <h2 id="qr-sin-configurar" className="font-serif font-bold text-xl text-white">Yape o Plin sin configurar</h2>
          <p className="text-sm text-tinta-200">
            La sede no tiene registrado el QR de Yape o Plin. Un administrador debe subirlo en
            Formas de pago antes de cobrar por este medio.
          </p>
          <Button tema="oscuro" size="lg" onClick={onClose} className="w-full">
            Cerrar
          </Button>
        </div>
      </div>
    );
  }

  const handleCopiarNumero = () => {
    navigator.clipboard.writeText(telefono.replace(/\s+/g, ''));
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const numeroValido = esNumeroOperacionValido(numeroOperacion);
  const mostrarErrorNumero = numeroOperacion.trim() !== '' && !numeroValido;
  const puedeConfirmar = verificadoMozo && numeroValido && !enviando;

  const handleConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeConfirmar) return;
    onConfirmarPago(normalizarNumeroOperacion(numeroOperacion));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-titulo"
        className="w-full max-w-md max-h-[92vh] rounded-2xl bg-aurea-navy border border-aurea-copper/40 shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="px-5 py-4 flex items-center gap-3 border-b border-aurea-copper/20 shrink-0">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-aurea-copper/20 text-aurea-copper grid place-items-center">
            <Smartphone className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="mr-auto min-w-0">
            <h2 id="qr-titulo" className="font-serif font-bold text-xl text-white leading-none">Pago con Yape o Plin</h2>
            <p className="text-sm text-tinta-300 mt-1">El cliente escanea el código</p>
          </div>
          <IconButton tema="oscuro" etiqueta="Cerrar" icono={X} onClick={onClose} className="-mr-2" />
        </div>

        <div className="p-5 flex flex-col gap-4 overflow-y-auto scroll-fino">
          <div className="text-center rounded-xl bg-black/30 border border-white/10 py-3">
            <p className="text-xs uppercase tracking-wide text-tinta-300">Monto exacto a transferir</p>
            <p className="font-serif font-bold text-4xl text-aurea-copper tabular-nums">S/ {monto.toFixed(2)}</p>
          </div>

          <div className="mx-auto w-48 rounded-xl bg-white p-3 flex flex-col items-center gap-1.5">
            <QRCodeSVG value={qrPayload} size={172} level="M" includeMargin={false} className="w-40 h-40" />
            <p className="text-xs font-semibold text-aurea-navy text-center">Escanea con Yape o Plin</p>
          </div>

          <dl className="rounded-xl bg-white/5 border border-white/10 p-3 flex flex-col gap-1.5 text-sm">
            {telefono && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-tinta-300">Número Yape o Plin</dt>
                <dd className="font-semibold tabular-nums flex items-center gap-1.5 text-white">
                  {telefono}
                  <button
                    type="button"
                    onClick={handleCopiarNumero}
                    aria-label="Copiar número"
                    title="Copiar número"
                    className="min-h-9 min-w-9 -my-1.5 -mr-1.5 rounded-lg grid place-items-center text-aurea-copper hover:bg-white/10"
                  >
                    {copiado ? <Check className="w-4 h-4 text-estado-ok-300" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-tinta-300">Titular</dt>
              <dd className="font-semibold text-white text-right">{titular}</dd>
            </div>
            {ruc && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-tinta-300">RUC</dt>
                <dd className="tabular-nums text-white">{ruc}</dd>
              </div>
            )}
          </dl>

          <form onSubmit={handleConfirmar} className="flex flex-col gap-4">
            <div>
              <label htmlFor="qr-numero-operacion" className="text-sm font-semibold text-white">
                N° de operación <span className="text-estado-error-300">*</span>
              </label>
              <input
                id="qr-numero-operacion"
                type="text"
                value={numeroOperacion}
                onChange={(e) => setNumeroOperacion(e.target.value)}
                placeholder="N° de operación de Yape o Plin"
                maxLength={30}
                autoComplete="off"
                aria-invalid={mostrarErrorNumero}
                className={`mt-1 w-full min-h-11 px-3 rounded-xl bg-black/30 border text-white text-sm uppercase placeholder:normal-case placeholder:text-tinta-400 focus:outline-none focus:ring-2 ${
                  mostrarErrorNumero
                    ? 'border-estado-error-400 focus:ring-estado-error-400'
                    : 'border-white/20 focus:ring-aurea-copper'
                }`}
              />
              <p className="text-xs text-tinta-300 mt-1">
                Lo ves en la constancia de pago del cliente. Es obligatorio para registrar el cobro.
              </p>
              {mostrarErrorNumero && (
                <p role="alert" className="mt-1 text-xs text-estado-error-300 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Debe tener de 4 a 30 letras o números.
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-tinta-100 min-h-11 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={verificadoMozo}
                onChange={(e) => setVerificadoMozo(e.target.checked)}
                className="w-5 h-5 rounded border-white/30 bg-black/30 text-aurea-copper focus:ring-aurea-copper"
              />
              {actor === 'cajero'
                ? 'Validé la transferencia en la pantalla del cliente o en el voucher'
                : 'Validé la transferencia en la pantalla del cliente'}
            </label>

            {errorExterno && (
              <p role="alert" className="text-sm text-estado-error-300 flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                {errorExterno}
              </p>
            )}

            <Button
              type="submit"
              tema="oscuro"
              size="lg"
              loading={enviando}
              disabled={!puedeConfirmar}
              leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
              className="w-full"
            >
              {actor === 'cajero' ? 'Generar cuenta' : 'Notificar a Caja'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
