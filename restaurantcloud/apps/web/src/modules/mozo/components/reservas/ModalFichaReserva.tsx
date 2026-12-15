import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  NotebookPen,
  Phone,
  Repeat,
  UserRound,
  UserX,
  Users,
} from 'lucide-react';
import { ReservaCardDTO } from '@/types/mozo';
import { Button, Modal } from '@/components/ui';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';
import { cn } from '@/shared/utils';
import { ESTILOS_ESTADO, fichaDeMesa, nombreDeMesas, situacionReserva } from './estadosReserva';
import { Aviso, EmblemaModal, Seccion } from './piezasModalReserva';

interface ModalFichaReservaProps {
  abierto: boolean;
  reserva: ReservaCardDTO | null;
  /** Minutos de cortesía antes de considerar inasistencia (politicas_reserva.tolerancia_no_show_min). */
  toleranciaMin: number;
  /** Nombre del turno de la reserva (ej. "Almuerzo"), si se conoce. */
  nombreTurno?: string | null;
  /** Solo se sienta a comensales de la jornada en curso. */
  permiteSentar?: boolean;
  onCerrar: () => void;
  onSentarComensales: (reserva: ReservaCardDTO) => Promise<boolean>;
  onRegistrarNoShow: (reservaId: string, motivo: string) => Promise<boolean>;
  onCancelarReserva: (reservaId: string, motivo: string) => Promise<boolean>;
  onEnviarWhatsApp: (reserva: ReservaCardDTO) => void;
  /** Abre el cambio de mesa de una reserva activa. Sin esta función el botón no se muestra. */
  onCambiarMesa?: (reserva: ReservaCardDTO) => void;
}

type Vista = 'ficha' | 'noShow' | 'cancelar';

const MENSAJE_CERRADA: Partial<Record<ReservaCardDTO['estado'], string>> = {
  atendida: 'Los comensales ya están sentados.',
  no_show: 'Se registró que el cliente no llegó.',
  cancelada: 'La reserva fue cancelada.',
};

const horaMasMinutos = (fechaHoraIso: string, minutos: number): string => {
  const fecha = new Date(fechaHoraIso);
  if (Number.isNaN(fecha.getTime())) return '';
  fecha.setMinutes(fecha.getMinutes() + minutos);
  return fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
};

/** «sábado 19 de diciembre» si la reserva no es de hoy; null si lo es. */
const otroDia = (fechaHoraIso: string): string | null => {
  const fecha = new Date(fechaHoraIso);
  if (Number.isNaN(fecha.getTime()) || fecha.toDateString() === new Date().toDateString()) return null;
  return fecha.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
};

const CAMPO =
  'w-full rounded-xl border border-cobre-300 bg-white px-3 text-base sm:text-sm font-normal text-aurea-navy placeholder:text-aurea-navy/45 focus:outline-none focus:ring-2 focus:ring-aurea-copper';

export const ModalFichaReserva: React.FC<ModalFichaReservaProps> = ({
  abierto,
  reserva,
  toleranciaMin,
  nombreTurno,
  permiteSentar = true,
  onCerrar,
  onSentarComensales,
  onRegistrarNoShow,
  onCancelarReserva,
  onEnviarWhatsApp,
  onCambiarMesa,
}) => {
  const [vista, setVista] = useState<Vista>('ficha');
  // Confirmación de la que se vuelve, para devolver el foco a su botón
  const [vistaPrevia, setVistaPrevia] = useState<Vista | null>(null);
  const [motivoCancelacion, setMotivoCancelacion] = useState('');
  const [motivoNoShow, setMotivoNoShow] = useState('');
  const [procesando, setProcesando] = useState(false);

  // Cada ficha empieza limpia: sin confirmaciones abiertas ni motivos de otra reserva
  useEffect(() => {
    setVista('ficha');
    setVistaPrevia(null);
    setMotivoCancelacion('');
    setMotivoNoShow('');
    setProcesando(false);
  }, [reserva?.id, abierto]);

  if (!abierto || !reserva) return null;

  const esActiva = reserva.estado === 'confirmada' || reserva.estado === 'bloqueada';
  const minutosRetraso = Math.max(0, -reserva.minutos_restantes);
  const esExpirado = esActiva && (reserva.tolerancia_expiro || minutosRetraso > toleranciaMin);
  const finCortesia = horaMasMinutos(reserva.fecha_hora, toleranciaMin);
  const motivoCancelacionValido = motivoCancelacion.trim().length >= 3;

  const situacion = situacionReserva(reserva);
  const estilo = ESTILOS_ESTADO[situacion.clave];
  const IconoEstado = situacion.icono;
  const mesa = fichaDeMesa(reserva.mesas_etiqueta);
  const variasMesas = mesa?.rotulo === 'Mesas';
  const enCortesia = esActiva && !esExpirado && reserva.minutos_restantes <= 0;
  const consumido = esExpirado ? 100 : toleranciaMin > 0 ? (minutosRetraso / toleranciaMin) * 100 : 100;
  const fechaDistinta = otroDia(reserva.fecha_hora);

  const ejecutar = async (accion: () => Promise<boolean>) => {
    setProcesando(true);
    try {
      const ok = await accion();
      if (ok) onCerrar();
    } finally {
      setProcesando(false);
    }
  };

  const handleSentar = () => ejecutar(() => onSentarComensales(reserva));
  const handleConfirmarNoShow = () => ejecutar(() => onRegistrarNoShow(reserva.id, motivoNoShow.trim()));
  const handleConfirmarCancelacion = () => {
    if (!motivoCancelacionValido) return;
    return ejecutar(() => onCancelarReserva(reserva.id, motivoCancelacion.trim()));
  };

  const volver = () => {
    setVistaPrevia(vista);
    setVista('ficha');
  };

  const botonVolver = (
    <Button
      variant="outline"
      autoFocus
      onClick={volver}
      disabled={procesando}
      className="sm:mr-auto"
      leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
    >
      Volver
    </Button>
  );

  const mensajeReloj = () => {
    if (!esActiva) return MENSAJE_CERRADA[reserva.estado] ?? reserva.estado;
    if (esExpirado) {
      return (
        <>
          <strong>Se venció la cortesía</strong> (era hasta las {finCortesia}).{' '}
          {permiteSentar ? 'Puedes sentarlos o marcar «No llegó».' : 'Puedes marcar «No llegó».'}
        </>
      );
    }
    if (enCortesia) {
      return (
        <>
          Tiempo de cortesía: hasta las <strong>{finCortesia}</strong>. Quedan {toleranciaMin - minutosRetraso} min.
        </>
      );
    }
    if (fechaDistinta) {
      return (
        <>
          Reserva del <strong>{fechaDistinta}</strong>.
        </>
      );
    }
    return (
      <>
        Tiempo de cortesía: hasta las <strong>{finCortesia}</strong>.
      </>
    );
  };

  const vistaFicha = (
    <>
      <div
        className={cn(
          'rounded-2xl border border-l-[6px] p-3',
          estilo.tarjeta,
          situacion.clave === 'tarde' ? 'bg-estado-error-50' : 'bg-white'
        )}
      >
        <div className="flex items-center gap-3">
          <p className="font-serif font-bold text-4xl leading-none tabular-nums">{reserva.hora_texto}</p>
          <div className="min-w-0">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                estilo.etiqueta
              )}
            >
              <IconoEstado className="w-3.5 h-3.5" aria-hidden="true" />
              {situacion.texto}
            </span>
            <p className="mt-1 text-sm">{mensajeReloj()}</p>
          </div>
        </div>
        {esActiva && (esExpirado || enCortesia) && (
          <div
            className="mt-2.5 h-2 rounded-full border border-estado-error-200 bg-white overflow-hidden"
            aria-hidden="true"
          >
            <div className={cn('h-full', estilo.punto)} style={{ width: `${Math.min(100, consumido)}%` }} />
          </div>
        )}
      </div>

      {esActiva && reserva.conflicto_mesa && (
        <Aviso tono="alerta" alerta>
          <p className="font-bold">Choque de mesa</p>
          <p>{reserva.conflicto_mesa}</p>
          {onCambiarMesa && <p>Usa «Cambiar mesa» para asignar esta reserva a una mesa libre.</p>}
        </Aviso>
      )}

      <Seccion>
        <div className="flex items-center gap-2">
          <div className="w-16 sm:w-20 shrink-0 rounded-xl border border-champan-300 bg-champan-100 flex flex-col items-center justify-center py-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-cobre-700">{mesa?.rotulo ?? 'Mesa'}</span>
            <span className={cn('font-serif font-bold leading-none tabular-nums', variasMesas ? 'text-2xl' : 'text-3xl')}>
              {mesa?.numero ?? '—'}
            </span>
          </div>
          <div className="mr-auto min-w-0">
            <p className="flex items-center gap-1.5 text-base font-bold whitespace-nowrap">
              <Users className="w-4 h-4 text-cobre-600" aria-hidden="true" />
              {reserva.num_personas} {reserva.num_personas === 1 ? 'persona' : 'personas'}
            </p>
            <p className="hidden sm:block text-sm text-aurea-navy/70">{mesa ? 'Mesa asignada' : 'Sin mesa asignada'}</p>
          </div>
          {onCambiarMesa && esActiva && (
            <Button
              variant={reserva.conflicto_mesa ? 'primary' : 'outline'}
              onClick={() => onCambiarMesa(reserva)}
              disabled={procesando}
              className="shrink-0 px-2.5 sm:px-4"
              leftIcon={<Repeat className="w-4 h-4" aria-hidden="true" />}
            >
              <span>
                Cambiar<span className="hidden sm:inline"> mesa</span>
              </span>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-champan-200 pt-2.5">
          <Phone className="w-4 h-4 shrink-0 text-cobre-600" aria-hidden="true" />
          <p className="mr-auto min-w-0 text-base font-semibold tabular-nums">{reserva.cliente_telefono}</p>
          <a
            href={`tel:${reserva.cliente_telefono.replace(/\s/g, '')}`}
            aria-label={`Llamar a ${reserva.cliente_nombre}`}
            className="min-h-tactil min-w-tactil shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-aurea-copper/50 bg-white px-3 sm:px-4 text-sm font-semibold hover:bg-aurea-champagne/25"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Llamar</span>
          </a>
          <button
            type="button"
            onClick={() => onEnviarWhatsApp(reserva)}
            aria-label={`Enviar WhatsApp a ${reserva.cliente_nombre}`}
            className="min-h-tactil min-w-tactil shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-estado-ok-300 bg-estado-ok-50 px-3 sm:px-4 text-sm font-semibold text-estado-ok-800 hover:bg-estado-ok-100"
          >
            <WhatsAppIcon className="w-5 h-5 text-estado-ok-600" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>
        </div>

        {reserva.notas && (
          <div className="flex items-start gap-2 rounded-xl border border-cobre-200 bg-cobre-50 px-3 py-2 text-sm text-cobre-800">
            <NotebookPen className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="min-w-0 break-words">
              <span className="sr-only">Nota: </span>
              {reserva.notas}
            </p>
          </div>
        )}
      </Seccion>

      {esActiva && !permiteSentar && <Aviso>Los clientes se sientan el día de la cita.</Aviso>}
    </>
  );

  const vistaNoShow = (
    <>
      <Aviso tono="error" icono={UserX}>
        <p>
          {variasMesas ? 'Las ' : 'La '}
          <strong>{nombreDeMesas(reserva.mesas_etiqueta)}</strong>
          {variasMesas ? ' quedarán libres' : ' quedará libre'} en el salón y la inasistencia quedará registrada.
        </p>
      </Aviso>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Motivo (opcional)
        <input
          type="text"
          value={motivoNoShow}
          onChange={(e) => setMotivoNoShow(e.target.value)}
          placeholder="Ej. No se presentó ni contestó las llamadas"
          maxLength={500}
          className={cn(CAMPO, 'min-h-12')}
        />
      </label>
    </>
  );

  const vistaCancelar = (
    <>
      <Aviso icono={Ban}>
        <p>
          <strong>{reserva.cliente_nombre}</strong> · {reserva.hora_texto} · {nombreDeMesas(reserva.mesas_etiqueta)}. La
          mesa quedará disponible.
        </p>
      </Aviso>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Motivo de la cancelación
        <textarea
          rows={3}
          value={motivoCancelacion}
          onChange={(e) => setMotivoCancelacion(e.target.value)}
          placeholder="Ej. El cliente llamó para reprogramar"
          maxLength={500}
          required
          className={cn(CAMPO, 'py-3')}
        />
      </label>
      <p className="text-xs text-aurea-navy/70">Escribe al menos 3 caracteres.</p>
    </>
  );

  const pie = () => {
    if (vista === 'noShow') {
      return (
        <>
          {botonVolver}
          <Button
            variant="danger"
            size="lg"
            onClick={handleConfirmarNoShow}
            loading={procesando}
            leftIcon={<UserX className="w-4 h-4" aria-hidden="true" />}
          >
            Marcar «No llegó» y liberar mesa
          </Button>
        </>
      );
    }
    if (vista === 'cancelar') {
      return (
        <>
          {botonVolver}
          <Button
            size="lg"
            onClick={handleConfirmarCancelacion}
            loading={procesando}
            disabled={!motivoCancelacionValido}
            leftIcon={<Ban className="w-4 h-4" aria-hidden="true" />}
          >
            Confirmar cancelación
          </Button>
        </>
      );
    }
    if (!esActiva) return undefined;
    return (
      <>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:mr-auto">
          <Button
            variant="outline"
            autoFocus={vistaPrevia === 'cancelar'}
            onClick={() => setVista('cancelar')}
            disabled={procesando}
            leftIcon={<Ban className="w-4 h-4" aria-hidden="true" />}
          >
            <span>
              Cancelar<span className="hidden sm:inline"> reserva</span>
            </span>
          </Button>
          <Button
            variant={esExpirado ? 'danger' : 'outline'}
            autoFocus={vistaPrevia === 'noShow'}
            onClick={() => setVista('noShow')}
            disabled={procesando}
            className={cn(
              !esExpirado &&
                'border-estado-error-300 text-estado-error-700 hover:bg-estado-error-50 hover:border-estado-error-400'
            )}
            leftIcon={<UserX className="w-4 h-4" aria-hidden="true" />}
          >
            No llegó
          </Button>
        </div>
        <Button
          size="lg"
          onClick={handleSentar}
          loading={procesando}
          disabled={!permiteSentar}
          leftIcon={<Check className="w-4 h-4" aria-hidden="true" />}
        >
          Sentar y abrir comanda
        </Button>
      </>
    );
  };

  const titulo =
    vista === 'noShow'
      ? `¿No llegó ${reserva.cliente_nombre}?`
      : vista === 'cancelar'
        ? '¿Cancelar la reserva?'
        : reserva.cliente_nombre;

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      cerrable={!procesando}
      etiqueta={nombreTurno ? `Reserva · ${nombreTurno}` : 'Reserva'}
      titulo={titulo}
      emblema={<EmblemaModal icono={UserRound} />}
      cabeceraMarina
      contraste
      tamano="lg"
      claseCuerpo="bg-aurea-ivory space-y-3 p-4 sm:px-4 sm:py-4"
      pie={pie()}
    >
      {vista === 'noShow' ? vistaNoShow : vista === 'cancelar' ? vistaCancelar : vistaFicha}
    </Modal>
  );
};
