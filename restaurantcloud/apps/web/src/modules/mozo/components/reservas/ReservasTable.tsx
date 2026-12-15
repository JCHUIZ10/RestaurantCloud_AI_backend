import React, { useState } from 'react';
import { AlertTriangle, ArrowUpRight, Check, Eye, Info, Lock, NotebookPen, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ReservaCardDTO } from '@/types/mozo';
import { ROUTES } from '@/router/routes.constants';
import { Button, EstadoBadge } from '@/components/ui';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';
import { cn } from '@/shared/utils';
import { ESTILOS_ESTADO, estaPorRecibir, fichaDeMesa, situacionReserva, SituacionReserva } from './estadosReserva';

interface ReservasTableProps {
  reservas: ReservaCardDTO[];
  /** Solo se recibe a comensales de la jornada en curso. */
  permiteSentar: boolean;
  onSentarReserva: (reserva: ReservaCardDTO) => Promise<boolean>;
  onAbrirFicha: (reserva: ReservaCardDTO) => void;
  onAbrirWhatsApp: (reserva: ReservaCardDTO) => void;
  /** Turno y día que se están viendo (ej. «almuerzo de hoy»), para rotular «Por recibir». */
  periodo?: string;
}

const Rotulo: React.FC<{ texto: string; total: number }> = ({ texto, total }) => (
  <div className="flex items-center gap-3">
    <h2 className="text-xs font-bold uppercase tracking-wide text-cobre-700">{texto}</h2>
    <span className="rounded-full bg-champan-100 px-2 text-xs font-bold tabular-nums text-aurea-navy">{total}</span>
    <span className="flex-1 h-px bg-cobre-200" aria-hidden="true" />
  </div>
);

const Etiqueta: React.FC<{ situacion: SituacionReserva }> = ({ situacion }) => (
  <EstadoBadge tono="neutro" icono={situacion.icono} className={ESTILOS_ESTADO[situacion.clave].etiqueta}>
    {situacion.texto}
  </EstadoBadge>
);

/** Avisos sobre la mesa: sin color de estado, para no confundirlos con la urgencia. */
const AvisosMesa: React.FC<{ reserva: ReservaCardDTO }> = ({ reserva }) => {
  const clases =
    'inline-flex items-center gap-1 rounded-md border border-tinta-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-aurea-navy whitespace-nowrap';
  return (
    <>
      {reserva.estado === 'bloqueada' && (
        <span className={clases}>
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          Mesa apartada
        </span>
      )}
      {reserva.conflicto_mesa && (
        <span className={clases} title={reserva.conflicto_mesa}>
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          Choca con otra reserva
        </span>
      )}
    </>
  );
};

const FichaMesa: React.FC<{ etiqueta: string }> = ({ etiqueta }) => {
  const mesa = fichaDeMesa(etiqueta);
  return (
    <div className="shrink-0 w-[4.5rem] self-stretch rounded-xl bg-champan-100 border border-champan-300 flex flex-col items-center justify-center py-1.5 text-center">
      {mesa ? (
        <>
          <span className="text-xs font-semibold uppercase tracking-wide text-cobre-700">{mesa.rotulo}</span>
          <span
            className={cn(
              'font-serif font-bold leading-none tabular-nums text-aurea-navy',
              mesa.numero.length > 3 ? 'text-xl' : 'text-3xl'
            )}
          >
            {mesa.numero}
          </span>
        </>
      ) : (
        <span className="text-xs font-semibold text-cobre-700">{etiqueta}</span>
      )}
    </div>
  );
};

export const ReservasTable: React.FC<ReservasTableProps> = ({
  reservas,
  permiteSentar,
  onSentarReserva,
  onAbrirFicha,
  onAbrirWhatsApp,
  periodo,
}) => {
  const navigate = useNavigate();
  const [sentandoId, setSentandoId] = useState<string | null>(null);

  const handleSentar = async (reserva: ReservaCardDTO) => {
    if (sentandoId) return;
    setSentandoId(reserva.id);
    try {
      await onSentarReserva(reserva);
    } finally {
      setSentandoId(null);
    }
  };

  const porRecibir = reservas.filter(estaPorRecibir);
  const cerradas = reservas.filter((r) => !estaPorRecibir(r));

  const botonVer = (reserva: ReservaCardDTO) => (
    <Button
      variant="outline"
      onClick={() => onAbrirFicha(reserva)}
      aria-label={`Ver reserva de ${reserva.cliente_nombre}`}
      title="Ver reserva"
      className="min-w-tactil px-3"
      leftIcon={<Eye className="w-4 h-4 shrink-0" aria-hidden="true" />}
    >
      <span className="hidden lg:inline whitespace-nowrap">Ver reserva</span>
    </Button>
  );

  const botonWhatsApp = (reserva: ReservaCardDTO) => (
    <button
      type="button"
      onClick={() => onAbrirWhatsApp(reserva)}
      aria-label={`Escribir por WhatsApp a ${reserva.cliente_nombre}`}
      title="Escribir por WhatsApp"
      className="min-h-tactil min-w-tactil shrink-0 grid place-items-center rounded-xl border border-estado-ok-300 bg-estado-ok-50 text-estado-ok-600 hover:bg-estado-ok-100 transition-colors"
    >
      <WhatsAppIcon className="w-5 h-5" />
    </button>
  );

  const renderPorRecibir = (reserva: ReservaCardDTO, ultima: boolean) => {
    const situacion = situacionReserva(reserva);
    const estilo = ESTILOS_ESTADO[situacion.clave];

    return (
      <li key={reserva.id} className="flex gap-3">
        {/* Desde tablet: hora y línea de tiempo a la izquierda */}
        <div className="hidden md:block w-[6.75rem] shrink-0 pt-3 text-right">
          <p className="font-serif font-bold text-2xl leading-none tabular-nums text-aurea-navy mb-1.5">
            {reserva.hora_texto}
          </p>
          <Etiqueta situacion={situacion} />
        </div>
        <div className="hidden md:flex relative w-3 shrink-0 justify-center" aria-hidden="true">
          <span className={cn('absolute top-0 w-px bg-cobre-300', ultima ? 'h-6' : '-bottom-3')} />
          <span className={cn('relative mt-4 w-3 h-3 rounded-full ring-4 ring-aurea-ivory', estilo.punto)} />
        </div>

        <article
          className={cn(
            'flex-1 min-w-0 rounded-2xl border border-l-[6px] bg-white shadow-sm p-3 md:p-2.5 flex flex-col md:flex-row md:items-center gap-2.5 md:gap-3',
            estilo.tarjeta
          )}
        >
          <div className="md:hidden flex flex-wrap items-center gap-2">
            <p className="font-serif font-bold text-2xl leading-none tabular-nums text-aurea-navy">
              {reserva.hora_texto}
            </p>
            <span className="mr-auto">
              <Etiqueta situacion={situacion} />
            </span>
            <AvisosMesa reserva={reserva} />
          </div>

          <div className="flex gap-3 min-w-0 md:flex-1">
            <FichaMesa etiqueta={reserva.mesas_etiqueta} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p className="text-base font-bold text-aurea-navy break-words">{reserva.cliente_nombre}</p>
                <span className="hidden md:contents">
                  <AvisosMesa reserva={reserva} />
                </span>
              </div>
              <p className="text-sm text-aurea-navy/70 tabular-nums flex flex-wrap items-center gap-x-3">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-cobre-600" aria-hidden="true" />
                  {reserva.num_personas} {reserva.num_personas === 1 ? 'persona' : 'personas'}
                </span>
                <span>{reserva.cliente_telefono}</span>
              </p>
              {reserva.notas && (
                <p
                  className="mt-1 inline-flex max-w-full items-start gap-1.5 rounded-lg bg-cobre-50 border border-cobre-200 px-2 py-0.5 text-xs text-cobre-800"
                  title={reserva.notas}
                >
                  <NotebookPen className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
                  <span className="line-clamp-2">{reserva.notas}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 shrink-0">
            {permiteSentar && (
              <Button
                onClick={() => handleSentar(reserva)}
                disabled={sentandoId !== null}
                loading={sentandoId === reserva.id}
                className="flex-1 md:flex-none px-5"
                leftIcon={<Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
              >
                Sentar
              </Button>
            )}
            {botonVer(reserva)}
            {botonWhatsApp(reserva)}
          </div>
        </article>
      </li>
    );
  };

  const renderCerrada = (reserva: ReservaCardDTO) => {
    const situacion = situacionReserva(reserva);
    return (
      <li
        key={reserva.id}
        className={cn(
          'flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-l-[6px] bg-white pl-3 pr-2.5 py-1.5',
          ESTILOS_ESTADO[situacion.clave].tarjeta
        )}
      >
        <p className="w-12 font-serif font-bold text-lg tabular-nums text-aurea-navy/60">{reserva.hora_texto}</p>
        <p className="min-w-0 flex-1 md:flex-none md:w-28 lg:w-40 truncate text-sm font-bold text-aurea-navy">
          {reserva.cliente_nombre}
        </p>
        <p className="text-xs text-aurea-navy/60 tabular-nums lg:w-32">
          {reserva.mesas_etiqueta} · {reserva.num_personas} pers.
        </p>
        <Etiqueta situacion={situacion} />
        <div className="flex gap-2 ml-auto">
          {reserva.estado === 'atendida' && (
            <Button
              variant="outline"
              title="Ver comanda en curso"
              onClick={() => {
                if (reserva.mesa_ids.length > 0) {
                  navigate(ROUTES.MOZO_COMANDA(reserva.mesa_ids[0]));
                } else {
                  onAbrirFicha(reserva);
                }
              }}
              className="px-3"
              leftIcon={<ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
            >
              Comanda
            </Button>
          )}
          {botonVer(reserva)}
          {botonWhatsApp(reserva)}
        </div>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {porRecibir.length > 0 && (
        <>
          <Rotulo texto={periodo ? `Por recibir · ${periodo}` : 'Por recibir'} total={porRecibir.length} />
          <ul className="flex flex-col gap-3">
            {porRecibir.map((reserva, i) => renderPorRecibir(reserva, i === porRecibir.length - 1))}
          </ul>
        </>
      )}

      {cerradas.length > 0 && (
        <>
          <Rotulo texto="Atendidas y cerradas" total={cerradas.length} />
          <ul className="flex flex-col gap-2">{cerradas.map(renderCerrada)}</ul>
        </>
      )}

      {!permiteSentar && porRecibir.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-aurea-navy/70">
          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Solo se puede sentar a los clientes de la jornada en curso.
        </p>
      )}
    </div>
  );
};
