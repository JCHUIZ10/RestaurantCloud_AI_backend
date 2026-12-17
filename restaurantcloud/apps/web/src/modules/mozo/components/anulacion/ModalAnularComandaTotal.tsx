import { mensajeDeErrorApi } from '@/shared/utils/errorApi';
import React, { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  ChefHat,
  DoorOpen,
  Ellipsis,
  FileWarning,
  Info,
  LogOut,
  Megaphone,
  OctagonAlert,
  Siren,
  Trash2,
  CircleAlert,
} from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { AnularPedidoCompletoRequestDTO, MotivoCategoriaComanda } from '@/types/mozo';
import { Aviso } from '../reservas/piezasModalReserva';
import {
  CampoDetalleAnulacion,
  CasillaConfirmacion,
  MINIMO_DETALLE,
  PendienteConfirmar,
  SelectorMotivo,
  type OpcionMotivo,
} from './piezasAnulacion';

interface ModalAnularComandaTotalProps {
  isOpen: boolean;
  onClose: () => void;
  mesaId: string;
  mesaNumero: string;
  totalConsumo: number;
  totalItems: number;
  onConfirmarAnulacionTotal: (request: AnularPedidoCompletoRequestDTO) => Promise<void>;
}

const OPCIONES_MOTIVO: OpcionMotivo<MotivoCategoriaComanda>[] = [
  { id: 'retiro_sin_consumo', label: 'El grupo se retiró sin consumir', icono: LogOut },
  { id: 'error_apertura', label: 'Error al abrir la mesa', icono: FileWarning },
  { id: 'reclamo_general', label: 'Reclamo general del grupo', icono: Megaphone },
  { id: 'emergencia', label: 'Emergencia en el salón', icono: Siren },
  { id: 'otro', label: 'Otro motivo de fuerza mayor', icono: Ellipsis },
];

const CABECERA_VINO = 'bg-gradient-to-r from-estado-error-950 via-estado-error-900 to-estado-error-800';

export const ModalAnularComandaTotal: React.FC<ModalAnularComandaTotalProps> = ({
  isOpen,
  onClose,
  mesaNumero,
  totalConsumo,
  totalItems,
  onConfirmarAnulacionTotal,
}) => {
  const [motivoCategoria, setMotivoCategoria] =
    useState<MotivoCategoriaComanda>('retiro_sin_consumo');
  const [motivoDetalle, setMotivoDetalle] = useState('');
  const [confirmarVacio, setConfirmarVacio] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const detalleListo = motivoDetalle.trim().length >= MINIMO_DETALLE;
  const puedeConfirmar = confirmarVacio && detalleListo && !enviando;
  const falta = !detalleListo
    ? 'Falta: escribir qué pasó (mínimo 10 letras).'
    : !confirmarVacio
      ? 'Falta: confirmar que la mesa queda desocupada.'
      : '';

  const handleSubmit = async () => {
    if (!confirmarVacio) {
      setErrorMsg('Debes marcar la casilla confirmando que la mesa queda desocupada.');
      return;
    }
    if (motivoDetalle.trim().length < MINIMO_DETALLE) {
      setErrorMsg('La justificación debe contener al menos 10 caracteres para la auditoría.');
      return;
    }

    setEnviando(true);
    setErrorMsg(null);
    try {
      await onConfirmarAnulacionTotal({
        motivo_categoria: motivoCategoria,
        motivo_detalle: motivoDetalle.trim(),
        confirmar_vacio: true,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(mensajeDeErrorApi(err, 'Error al anular la comanda completa'));
    } finally {
      setEnviando(false);
    }
  };

  const consecuencias: { icono: typeof ChefHat; texto: React.ReactNode }[] = [
    { icono: ChefHat, texto: 'Cocina y Caja dejan de ver todos los pedidos de la mesa.' },
    { icono: DoorOpen, texto: <>La mesa {mesaNumero} pasa a <strong>libre</strong> en el plano.</> },
    { icono: BellRing, texto: 'La administración recibe un aviso de auditoría.' },
  ];

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!enviando}
      soloCierreExplicito
      cabeceraMarina
      contraste
      claseCabecera={CABECERA_VINO}
      claseEtiqueta="text-estado-error-200"
      etiqueta={`Mesa ${mesaNumero} · No se deshace`}
      titulo="Anular toda la comanda"
      icono={OctagonAlert}
      tono="error"
      tamano="lg"
      clasePanel="md:max-w-3xl"
      pie={
        <>
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={onClose} disabled={enviando}>
            Mantener comanda
          </Button>
          <Button
            variant="danger"
            leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            loading={enviando}
            disabled={!puedeConfirmar}
            onClick={handleSubmit}
            className="disabled:border disabled:border-tinta-200 disabled:bg-tinta-100 disabled:text-tinta-500 disabled:opacity-100"
          >
            {enviando ? 'Anulando comanda…' : 'Anular y liberar mesa'}
          </Button>
          {falta && <PendienteConfirmar texto={falta} className="sm:order-first sm:mr-auto" />}
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:items-start">
        {/* Qué se anula y qué provoca */}
        <div className="flex flex-col gap-3">
          <section className="rounded-2xl border border-estado-error-200 bg-estado-error-50 p-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-estado-error-800">Total que se anula</h3>
            <p className="font-serif text-3xl font-bold leading-tight tabular-nums text-estado-error-800">
              S/ {totalConsumo.toFixed(2)}
            </p>
            <p className="text-sm text-estado-error-800">
              {totalItems} {totalItems === 1 ? 'plato' : 'platos'}, entre cocina y servidos
            </p>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border border-aurea-champagne/80 bg-white p-3 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wide text-cobre-700">Qué pasa al anular</h3>
            <ul className="flex flex-col gap-2.5">
              {consecuencias.map(({ icono: Icono, texto }, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-aurea-navy/10 text-aurea-navy" aria-hidden="true">
                    <Icono className="h-4 w-4" />
                  </span>
                  <span className="pt-0.5">{texto}</span>
                </li>
              ))}
            </ul>
          </section>

          <Aviso tono="info" icono={Info}>
            Se anula al instante, sin clave del gerente.
          </Aviso>
        </div>

        {/* Lo que completa el mozo */}
        <div className="flex flex-col gap-3">
          <SelectorMotivo
            nombre="motivo-anulacion-comanda"
            opciones={OPCIONES_MOTIVO}
            valor={motivoCategoria}
            onCambio={setMotivoCategoria}
            tono="error"
            deshabilitado={enviando}
          />

          <CampoDetalleAnulacion
            id="comandaMotivoDetalle"
            valor={motivoDetalle}
            deshabilitado={enviando}
            onCambio={(v) => {
              setMotivoDetalle(v);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          <CasillaConfirmacion
            titulo={`Confirmo que la mesa ${mesaNumero} queda desocupada`}
            ayuda="No se puede deshacer. La mesa quedará libre para nuevos clientes."
            marcada={confirmarVacio}
            onCambio={setConfirmarVacio}
            deshabilitada={enviando}
          />

          {errorMsg && (
            <Aviso tono="error" icono={CircleAlert} alerta>
              {errorMsg}
            </Aviso>
          )}
        </div>
      </div>
    </Modal>
  );
};
