import React from 'react';
import { ArrowLeft, ArrowRight, Ban, OctagonAlert, Receipt, type LucideIcon } from 'lucide-react';
import { ValidacionSeparacionMesaDTO } from '@/types/mozo';
import { Button, Modal, useToast } from '@/components/ui';
import { cn } from '@/shared/utils';
import { Aviso } from '../reservas/piezasModalReserva';

interface ModalBloqueoSeparacionProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  validacion: ValidacionSeparacionMesaDTO | null;
  onSolicitarCuenta: (mesaId: string) => void;
  onAnularComanda?: (mesaId: string) => void;
}

interface OpcionProps {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
  accion: string;
  peligro?: boolean;
  onClick: () => void;
}

const Opcion: React.FC<OpcionProps> = ({ icono: Icono, titulo, descripcion, accion, peligro = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'w-full min-h-16 text-left rounded-xl border-2 p-3 flex items-start gap-3 transition-colors motion-safe:active:scale-[0.99]',
      peligro
        ? 'border-estado-error-200 bg-estado-error-50 hover:border-estado-error-400'
        : 'border-aurea-champagne bg-white hover:border-cobre-400'
    )}
  >
    <span
      className={cn(
        'w-10 h-10 shrink-0 rounded-xl grid place-items-center',
        peligro ? 'bg-estado-error-100 text-estado-error-700' : 'bg-cobre-100 text-cobre-600'
      )}
      aria-hidden="true"
    >
      <Icono className="w-5 h-5" />
    </span>
    <span className="mr-auto min-w-0">
      <span className={cn('block font-bold', peligro && 'text-estado-error-800')}>{titulo}</span>
      <span className={cn('mt-0.5 block text-sm', peligro ? 'text-estado-error-800/80' : 'text-aurea-navy/70')}>
        {descripcion}
      </span>
    </span>
    <span
      className={cn(
        'hidden sm:flex items-center gap-1 self-center text-sm font-semibold',
        peligro ? 'text-estado-error-700' : 'text-cobre-700'
      )}
      aria-hidden="true"
    >
      {accion}
      <ArrowRight className="w-4 h-4" />
    </span>
  </button>
);

export const ModalBloqueoSeparacion: React.FC<ModalBloqueoSeparacionProps> = ({
  isOpen,
  onClose,
  mesaId,
  validacion,
  onSolicitarCuenta,
  onAnularComanda,
}) => {
  const toast = useToast();

  if (!isOpen || !validacion) return null;

  const labelMesa = validacion.mesa_label || 'Mesa unificada';
  const hayDetalle = validacion.total_consumo !== undefined && validacion.items_activos !== undefined;

  return (
    <Modal
      abierto
      onCerrar={onClose}
      etiqueta="Salón · Cuenta abierta"
      titulo="No se puede separar"
      icono={OctagonAlert}
      tono="alerta"
      cabeceraMarina
      contraste
      tamano="md"
      claseCuerpo="bg-aurea-ivory space-y-3 p-4 sm:px-4 sm:py-4"
      pie={
        <Button variant="outline" onClick={onClose} leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}>
          Mantener unidas y volver al salón
        </Button>
      }
    >
      <Aviso tono="alerta" alerta>
        {hayDetalle ? (
          <>
            La <strong>{labelMesa}</strong> tiene{' '}
            <strong>
              {validacion.items_activos} {validacion.items_activos === 1 ? 'plato' : 'platos'}
            </strong>{' '}
            sin cobrar, por <strong className="tabular-nums">S/ {validacion.total_consumo!.toFixed(2)}</strong>.
          </>
        ) : (
          <>
            La <strong>{labelMesa}</strong> tiene una cuenta sin cobrar.
          </>
        )}{' '}
        Mientras la cuenta siga abierta, las mesas no se pueden separar.
      </Aviso>

      <h3 className="text-xs font-bold uppercase tracking-wide text-cobre-700">¿Qué quieres hacer?</h3>

      <Opcion
        icono={Receipt}
        titulo="Pedir la cuenta a Caja"
        descripcion="Abre la precuenta para revisarla y avisar a Caja que ya puede cobrar."
        accion="Pedir cuenta"
        onClick={() => {
          onClose();
          onSolicitarCuenta(mesaId);
        }}
      />

      <Opcion
        icono={Ban}
        titulo="Anular la comanda"
        descripcion="Úsalo si los clientes ya se fueron: se cancelan los pedidos no consumidos y se liberan las mesas unidas."
        accion="Anular"
        peligro
        onClick={() => {
          if (onAnularComanda) {
            onAnularComanda(mesaId);
          } else {
            toast.mostrar('Para anular la comanda, abre la mesa y usa «Anular toda la comanda».', 'info');
          }
        }}
      />
    </Modal>
  );
};
