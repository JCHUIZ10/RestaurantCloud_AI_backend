import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeftRight,
  Clock,
  Droplets,
  Ellipsis,
  FileWarning,
  Flame,
  Info,
  ShieldAlert,
  Snowflake,
  ThumbsDown,
  Trash2,
  TriangleAlert,
  CircleAlert,
} from 'lucide-react';
import { Button, EstadoBadge, Modal } from '@/components/ui';
import { codigoDeErrorApi, mensajeDeErrorApi } from '@/shared/utils/errorApi';
import { ItemDetalleComandaDTO, AnularItemRequestDTO, MotivoCategoriaItem } from '@/types/mozo';
import { Aviso } from '../reservas/piezasModalReserva';
import {
  CampoDetalleAnulacion,
  CasillaConfirmacion,
  MINIMO_DETALLE,
  PendienteConfirmar,
  SelectorMotivo,
  type OpcionMotivo,
} from './piezasAnulacion';

interface ModalAnularItemProps {
  isOpen: boolean;
  onClose: () => void;
  item: ItemDetalleComandaDTO | null;
  mesaNumero: string;
  onConfirmarAnulacion: (request: AnularItemRequestDTO) => Promise<void>;
}

// Motivos con plato en cocina (Vista 2)
const OPCIONES_COCINA: OpcionMotivo<MotivoCategoriaItem>[] = [
  { id: 'demora_cliente', label: 'Cliente desistió por la demora', icono: Clock },
  { id: 'error_toma', label: 'Error al registrar la comanda', icono: FileWarning },
  { id: 'queja_calidad', label: 'Queja de preparación o calidad', icono: ThumbsDown },
  { id: 'cambio_plato', label: 'Cambio de plato por el cliente', icono: ArrowLeftRight },
  { id: 'otro', label: 'Otro motivo de salón', icono: Ellipsis },
];

// Motivos de merma de un plato ya entregado (Vista 4)
const OPCIONES_MERMA: OpcionMotivo<MotivoCategoriaItem>[] = [
  { id: 'queja_calidad', label: 'Queja del cliente o devolución', icono: ThumbsDown },
  { id: 'plato_caido', label: 'Plato caído en sala o derrame', icono: Droplets },
  { id: 'contaminacion', label: 'Error de pase o contaminación', icono: ShieldAlert },
  { id: 'otro', label: 'Plato frío o defecto de cocción', icono: Snowflake },
];

const CABECERA_MERMA = 'bg-gradient-to-r from-estado-alerta-950 via-estado-alerta-900 to-estado-alerta-800';

const ESTADO_COCINA: Record<string, string> = {
  en_preparacion: 'En preparación',
  listo: 'Listo para servir',
};

export const ModalAnularItem: React.FC<ModalAnularItemProps> = ({
  isOpen,
  onClose,
  item,
  mesaNumero,
  onConfirmarAnulacion,
}) => {
  const [motivoCategoria, setMotivoCategoria] = useState<MotivoCategoriaItem>('demora_cliente');
  const [motivoDetalle, setMotivoDetalle] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Aviso del backend: la mesa quedaría solo con productos sin cobro; requiere confirmación
  const [avisoSaldo, setAvisoSaldo] = useState<string | null>(null);
  const [saldoConfirmado, setSaldoConfirmado] = useState(false);

  // Cada apertura del modal parte sin avisos de intentos anteriores
  useEffect(() => {
    setAvisoSaldo(null);
    setSaldoConfirmado(false);
  }, [isOpen, item?.id]);

  if (!item) return null;

  // Detección de merma contable según el wireframe oficial (Vista 4)
  const esMerma = item.estado === 'entregado';
  const opciones = esMerma ? OPCIONES_MERMA : OPCIONES_COCINA;
  const detalleListo = motivoDetalle.trim().length >= MINIMO_DETALLE;
  const saldoPendiente = avisoSaldo !== null && !saldoConfirmado;
  const puedeConfirmar = detalleListo && !saldoPendiente && !enviando;
  const falta = !detalleListo
    ? 'Falta: escribir qué pasó (mínimo 10 letras).'
    : saldoPendiente
      ? 'Marca la casilla para continuar.'
      : '';
  const etiquetaAccion = esMerma ? 'Registrar merma y retirar' : 'Anular plato';

  const handleSubmit = async () => {
    if (motivoDetalle.trim().length < MINIMO_DETALLE) {
      setErrorMsg('La justificación debe contener al menos 10 caracteres para la auditoría.');
      return;
    }

    setEnviando(true);
    setErrorMsg(null);
    try {
      await onConfirmarAnulacion({
        motivo_categoria: motivoCategoria,
        motivo_detalle: motivoDetalle.trim(),
        ...(saldoConfirmado ? { confirmar_saldo_minimo: true } : {}),
      });
      setAvisoSaldo(null);
      setSaldoConfirmado(false);
      onClose();
    } catch (err: unknown) {
      if (codigoDeErrorApi(err) === 'SALDO_BAJO_MINIMO') {
        setAvisoSaldo(mensajeDeErrorApi(err, 'La mesa quedaría solo con productos sin cobro.'));
        return;
      }
      setErrorMsg(mensajeDeErrorApi(err, 'Error al registrar la anulación del plato'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal
      abierto={isOpen}
      onCerrar={onClose}
      cerrable={!enviando}
      soloCierreExplicito
      cabeceraMarina
      contraste
      claseCabecera={esMerma ? CABECERA_MERMA : undefined}
      claseEtiqueta={esMerma ? 'text-estado-alerta-200' : undefined}
      etiqueta={`Mesa ${mesaNumero} · ${esMerma ? 'Plato ya servido' : 'Plato en cocina'}`}
      titulo={esMerma ? 'Retirar plato servido' : 'Anular este plato'}
      icono={esMerma ? Archive : Trash2}
      tono={esMerma ? 'alerta' : 'error'}
      tamano="lg"
      clasePanel="md:max-w-3xl"
      pie={
        <>
          <Button variant="outline" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            leftIcon={esMerma ? <Archive className="w-4 h-4" aria-hidden="true" /> : <Trash2 className="w-4 h-4" aria-hidden="true" />}
            loading={enviando}
            disabled={!puedeConfirmar}
            onClick={handleSubmit}
            className="disabled:border disabled:border-tinta-200 disabled:bg-tinta-100 disabled:text-tinta-500 disabled:opacity-100"
          >
            {enviando ? 'Anulando…' : etiquetaAccion}
          </Button>
          {falta && <PendienteConfirmar texto={falta} className="sm:order-first sm:mr-auto" />}
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] md:items-start">
        {/* Contexto: qué plato se anula y qué provoca */}
        <div className="flex flex-col gap-3">
          <section className="flex flex-col gap-2 rounded-2xl border border-aurea-champagne/80 bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-cobre-700">Plato a anular</h3>
              {esMerma ? (
                <EstadoBadge tono="ok">Servido</EstadoBadge>
              ) : (
                <EstadoBadge tono="alerta">{ESTADO_COCINA[item.estado] ?? 'En cola de cocina'}</EstadoBadge>
              )}
            </div>
            <p className="font-serif text-lg font-bold leading-tight text-aurea-navy">
              {item.cantidad}× {item.producto_nombre}
            </p>
            <div className="flex items-center justify-between border-t border-aurea-champagne/60 pt-2 text-sm">
              <span className="text-tinta-600">Mesa {mesaNumero}</span>
              <span className="font-bold tabular-nums">S/ {item.subtotal.toFixed(2)}</span>
            </div>
          </section>

          {esMerma ? (
            <Aviso tono="alerta" icono={Archive}>
              <strong className="font-semibold">El plato ya salió de cocina.</strong> No se devuelve al inventario: queda
              registrado como merma para que el costo de las recetas sea exacto.
            </Aviso>
          ) : (
            <Aviso tono="error" icono={Flame}>
              <strong className="font-semibold">Cocina se enterará al instante</strong> y detendrá la preparación para no
              desperdiciar insumos.
            </Aviso>
          )}

          <p className="flex items-start gap-2 text-sm text-tinta-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-aurea-navy" aria-hidden="true" />
            <span>Se anula al instante, sin clave del gerente. El administrador del local recibe un aviso automático.</span>
          </p>
        </div>

        {/* Lo que completa el mozo */}
        <div className="flex flex-col gap-3">
          <SelectorMotivo
            nombre="motivo-anulacion-item"
            opciones={opciones}
            valor={motivoCategoria}
            onCambio={setMotivoCategoria}
            tono={esMerma ? 'alerta' : 'error'}
            deshabilitado={enviando}
          />

          <CampoDetalleAnulacion
            id="motivoDetalle"
            valor={motivoDetalle}
            deshabilitado={enviando}
            onCambio={(v) => {
              setMotivoDetalle(v);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          {avisoSaldo && (
            <Aviso tono="alerta" icono={TriangleAlert}>
              <p className="mb-2">{avisoSaldo}</p>
              <CasillaConfirmacion
                titulo="Entiendo, anular de todos modos"
                marcada={saldoConfirmado}
                onCambio={setSaldoConfirmado}
                deshabilitada={enviando}
              />
            </Aviso>
          )}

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
