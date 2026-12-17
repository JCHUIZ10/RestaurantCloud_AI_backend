import React, { useState } from 'react';
import { Check, CheckCircle2, CircleAlert, CircleDashed, Copy, Info, QrCode, ScanLine, Smartphone } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { QRCodeSVG } from 'qrcode.react';
import type { DetalleBilleteraDigitalDTO } from '../../../../types/mozo';
import { cn, esNumeroOperacionValido, normalizarNumeroOperacion } from '@/shared/utils';
import { EmblemaModal } from '../reservas/piezasModalReserva';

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

// Panel marino con cobre de acento, igual que el resto de modales oscuros de la precuenta
const CLASE_PANEL = 'bg-aurea-navy border-aurea-copper/40 text-tinta-100 md:max-w-3xl';
const CLASE_PIE = 'border-t-2 border-aurea-copper/50 bg-black/25';

const AVISOS = {
  error: 'bg-estado-error-950/60 border-estado-error-800 text-estado-error-200',
  info: 'bg-white/5 border-white/15 text-tinta-100',
};

const AvisoOscuro: React.FC<{ tono: keyof typeof AVISOS; icono: React.ElementType; alerta?: boolean; children: React.ReactNode }> = ({
  tono,
  icono: Icono,
  alerta,
  children,
}) => (
  <div role={alerta ? 'alert' : undefined} className={cn('rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-sm', AVISOS[tono])}>
    <Icono className="w-5 h-5 mt-px shrink-0" aria-hidden="true" />
    <div>{children}</div>
  </div>
);

const Rotulo: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-xs font-bold uppercase tracking-wide text-aurea-copper">{children}</h3>
);

const PASOS = [
  'El cliente escanea el código o transfiere al número.',
  'Pídele la constancia y escribe el N° de operación.',
  'Marca que viste la transferencia en su pantalla.',
];

const FilaDato: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div className="flex items-center justify-between gap-3 py-1.5">
    <dt className="text-sm text-tinta-300">{titulo}</dt>
    <dd className="text-sm font-semibold text-right text-white flex items-center gap-1.5">{children}</dd>
  </div>
);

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

  // Los datos de cobro salen solo de la configuración de la sede; no hay valores de respaldo
  const qrPayload = detalle?.qr_payload || '';
  const telefono = detalle?.telefono || '';
  const titular = detalle?.titular || '';
  const ruc = detalle?.ruc || '';

  if (!qrPayload.trim()) {
    return (
      <Modal
        abierto={isOpen}
        onCerrar={onClose}
        cabeceraMarina
        etiqueta="Cobro con billetera digital"
        titulo="No se puede cobrar con QR"
        emblema={<EmblemaModal icono={Smartphone} />}
        tamano="sm"
        clasePanel={cn(CLASE_PANEL, 'md:max-w-md')}
        clasePie={CLASE_PIE}
        pie={<Button tema="oscuro" onClick={onClose}>Entendido</Button>}
      >
        <div className="flex flex-col items-center text-center gap-3 py-2">
          <span
            className="w-12 h-12 rounded-2xl border grid place-items-center bg-estado-alerta-950/60 text-estado-alerta-300 border-estado-alerta-800"
            aria-hidden="true"
          >
            <QrCode className="w-6 h-6" />
          </span>
          <h3 className="font-serif font-bold text-xl text-white">Yape o Plin sin configurar</h3>
          <p className="text-sm text-tinta-300 max-w-sm">
            La sede no tiene registrado el QR de Yape o Plin, así que no se puede cobrar por este medio.
          </p>
          <div className="w-full text-left">
            <AvisoOscuro tono="info" icono={Info}>
              Un administrador debe subirlo en <strong className="font-semibold">Formas de pago</strong>. Mientras tanto,
              elige otro medio de pago.
            </AvisoOscuro>
          </div>
        </div>
      </Modal>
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
  const falta = enviando
    ? ''
    : !numeroValido
      ? 'Falta: escribir el N° de operación.'
      : !verificadoMozo
        ? 'Falta: marcar que validaste la transferencia.'
        : '';
  const etiquetaConfirmar = actor === 'cajero' ? 'Generar cuenta' : 'Notificar a Caja';
  const textoCasilla =
    actor === 'cajero'
      ? 'Validé la transferencia en la pantalla del cliente o en el voucher'
      : 'Validé la transferencia en la pantalla del cliente';

  const handleConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeConfirmar) return;
    onConfirmarPago(normalizarNumeroOperacion(numeroOperacion));
  };

  const claseCampo = mostrarErrorNumero
    ? 'border-estado-error-400 focus:ring-estado-error-400'
    : numeroValido
      ? 'border-estado-ok-400 focus:ring-estado-ok-400'
      : 'border-white/25 focus:ring-aurea-copper';

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!enviando}
      cabeceraMarina
      etiqueta="El cliente escanea el código"
      titulo="Pago con Yape o Plin"
      emblema={<EmblemaModal icono={Smartphone} />}
      tamano="lg"
      clasePanel={CLASE_PANEL}
      clasePie={CLASE_PIE}
      pie={
        <>
          <Button variant="outline" tema="oscuro" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button
            type="submit"
            tema="oscuro"
            form="qr-form-cobro"
            loading={enviando}
            disabled={!puedeConfirmar}
            leftIcon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
          >
            {enviando ? 'Notificando…' : etiquetaConfirmar}
          </Button>
          {falta && (
            <p className="sm:mr-auto sm:order-first flex items-center gap-1.5 text-sm text-tinta-100">
              <CircleDashed className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />
              {falta}
            </p>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] gap-4 items-start">
        <div className="flex flex-col gap-3">
          <section className="rounded-2xl border border-aurea-copper/40 bg-black/25 px-4 py-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-tinta-300">Monto exacto a transferir</p>
            <p className="font-serif font-bold text-4xl leading-tight text-aurea-copper tabular-nums">S/ {monto.toFixed(2)}</p>
          </section>

          <section className="mx-auto w-52 rounded-2xl bg-white p-3 flex flex-col items-center gap-1.5">
            <QRCodeSVG value={qrPayload} size={172} level="M" includeMargin={false} className="w-40 h-40 md:w-44 md:h-44" />
            <p className="text-sm font-semibold text-aurea-navy flex items-center gap-1.5">
              <ScanLine className="w-4 h-4 text-cobre-700 shrink-0" aria-hidden="true" />
              Escanea con Yape o Plin
            </p>
          </section>

          <dl className="rounded-2xl border border-white/15 bg-white/5 px-3 divide-y divide-white/10">
            {telefono && (
              <FilaDato titulo="Número">
                <span className="tabular-nums">{telefono}</span>
                <button
                  type="button"
                  onClick={handleCopiarNumero}
                  aria-label="Copiar número"
                  title="Copiar número"
                  className="min-h-11 min-w-11 -my-2 -mr-2 rounded-lg grid place-items-center text-aurea-copper hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-aurea-copper"
                >
                  {copiado ? (
                    <Check className="w-4 h-4 text-estado-ok-300" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </FilaDato>
            )}
            <FilaDato titulo="Titular">{titular}</FilaDato>
            {ruc && (
              <FilaDato titulo="RUC">
                <span className="tabular-nums">{ruc}</span>
              </FilaDato>
            )}
          </dl>
        </div>

        <form id="qr-form-cobro" onSubmit={handleConfirmar} className="flex flex-col gap-3.5">
          <Rotulo>Cómo cobrar</Rotulo>
          <ol className="flex flex-col gap-2.5">
            {PASOS.map((texto, i) => (
              <li key={texto} className="flex items-start gap-2.5 text-sm text-tinta-100">
                <span
                  className="w-6 h-6 rounded-full bg-aurea-copper/20 border border-aurea-copper/50 text-aurea-copper grid place-items-center text-xs font-bold shrink-0"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{texto}</span>
              </li>
            ))}
          </ol>

          <Rotulo>Registrar el cobro</Rotulo>
          <div className="flex flex-col gap-1.5">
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
              aria-describedby="qr-ayuda-operacion"
              className={cn(
                'w-full min-h-11 px-3 rounded-xl bg-black/30 border text-white text-sm uppercase placeholder:normal-case placeholder:text-tinta-400 focus:outline-none focus:ring-2',
                claseCampo
              )}
            />
            <div id="qr-ayuda-operacion" className="flex items-start justify-between gap-2 text-xs">
              <span className="text-tinta-300">Lo ves en la constancia de pago del cliente.</span>
              {numeroValido ? (
                <span className="flex items-center gap-1 text-estado-ok-300 font-semibold shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Número válido
                </span>
              ) : (
                <span className="text-tinta-300 shrink-0">{numeroOperacion.length} caracteres · de 4 a 30</span>
              )}
            </div>
            {mostrarErrorNumero && (
              <AvisoOscuro tono="error" icono={CircleAlert} alerta>
                Debe tener de 4 a 30 letras o números.
              </AvisoOscuro>
            )}
          </div>

          <label
            className={cn(
              'relative flex items-start gap-3 rounded-xl border p-3 min-h-11 cursor-pointer select-none',
              verificadoMozo ? 'border-aurea-copper bg-aurea-copper/10' : 'border-white/25 bg-white/5'
            )}
          >
            <input
              type="checkbox"
              checked={verificadoMozo}
              onChange={(e) => setVerificadoMozo(e.target.checked)}
              className="sr-only peer"
            />
            <span
              className={cn(
                'w-7 h-7 rounded-lg border-2 shrink-0 grid place-items-center peer-focus-visible:ring-2 peer-focus-visible:ring-aurea-copper',
                verificadoMozo ? 'bg-aurea-copper border-aurea-copper text-aurea-navy' : 'border-tinta-400 bg-black/20'
              )}
              aria-hidden="true"
            >
              {verificadoMozo && <Check className="w-4 h-4" />}
            </span>
            <span className="text-sm mr-auto leading-snug">
              <strong className="block font-semibold text-white">{textoCasilla}</strong>
              <span className="text-tinta-300">Confirma que el dinero ya llegó antes de avisar a Caja.</span>
            </span>
            <span
              className={cn(
                'shrink-0 mt-0.5 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                verificadoMozo
                  ? 'bg-estado-ok-950/60 text-estado-ok-300 border-estado-ok-800'
                  : 'bg-estado-alerta-950/60 text-estado-alerta-300 border-estado-alerta-800'
              )}
            >
              {verificadoMozo ? 'Confirmado' : 'Falta marcar'}
            </span>
          </label>

          {errorExterno && (
            <AvisoOscuro tono="error" icono={CircleAlert} alerta>
              <strong className="font-semibold">No se pudo registrar el cobro.</strong> {errorExterno}
            </AvisoOscuro>
          )}
        </form>
      </div>
    </Modal>
  );
};
