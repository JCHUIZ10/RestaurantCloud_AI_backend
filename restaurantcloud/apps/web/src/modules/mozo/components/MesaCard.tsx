import React from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Link2,
  OctagonAlert,
  Plus,
  Receipt,
  Timer,
  User,
  Users,
} from 'lucide-react';
import { MesaCardDTO } from '@/types/mozo';
import { Button, EstadoBadge } from '@/components/ui';
import { cn } from '@/shared/utils';

interface MesaCardProps {
  mesa: MesaCardDTO;
  onSeleccionar: (mesa: MesaCardDTO) => void;
  onAbrirMesaRapido?: (mesa: MesaCardDTO) => void;
  onAtenderQuiebre?: (mesa: MesaCardDTO) => void;
  esSeleccionada?: boolean;
}

const importe = (valor?: number | null) => `S/ ${(valor ?? 0).toFixed(2)}`;

/** Marco común: franja lateral del color de estado, elevación 1 y un botón invisible que cubre la tarjeta. */
const Marco: React.FC<{
  mesa: MesaCardDTO;
  franja: string;
  className?: string;
  seleccionada: boolean;
  etiqueta: string;
  onSeleccionar: (mesa: MesaCardDTO) => void;
  children: React.ReactNode;
}> = ({ mesa, franja, className, seleccionada, etiqueta, onSeleccionar, children }) => (
  <div
    className={cn(
      'group relative overflow-hidden flex flex-col gap-2 rounded-xl border bg-white p-4 pl-5 min-h-36 text-left transition-all duration-200',
      'shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)] hover:shadow-[0_12px_28px_-10px_rgba(11,35,64,0.28)] active:scale-[0.98] motion-reduce:transition-none',
      'border-aurea-champagne/70',
      seleccionada && 'ring-2 ring-aurea-copper ring-offset-2',
      className
    )}
  >
    <span className={cn('absolute inset-y-0 left-0 w-1', franja)} aria-hidden="true" />
    <button
      type="button"
      aria-label={etiqueta}
      aria-pressed={seleccionada}
      onClick={() => onSeleccionar(mesa)}
      className="absolute inset-0 w-full h-full rounded-xl"
    />
    {/* El contenido deja pasar el toque al botón de fondo; solo las acciones propias lo capturan */}
    <div className="relative flex flex-col gap-2 flex-1 pointer-events-none [&_button]:pointer-events-auto">{children}</div>
  </div>
);

const Numero: React.FC<{ valor: string; largo?: boolean }> = ({ valor, largo }) => (
  <div className="min-w-0">
    <span className="text-xs font-semibold uppercase tracking-wide text-aurea-navy/60">Mesa</span>
    <div
      className={cn(
        'font-serif font-bold leading-none text-aurea-navy break-words',
        largo ? 'text-2xl' : 'text-3xl'
      )}
    >
      {valor}
    </div>
  </div>
);

const MiMesa: React.FC = () => (
  <span className="inline-flex items-center gap-1 text-xs font-semibold text-cobre-700">
    <User className="w-3.5 h-3.5 text-aurea-copper" aria-hidden="true" />
    Mi mesa
  </span>
);

export const MesaCard: React.FC<MesaCardProps> = ({
  mesa,
  onSeleccionar,
  onAbrirMesaRapido,
  onAtenderQuiebre,
  esSeleccionada = false,
}) => {
  const {
    numero,
    capacidad,
    estado,
    etiqueta_union,
    minutos_ocupada,
    total_consumo,
    comensales_sentados,
    mozo_nombre,
    es_mi_mesa,
    platos_listos,
    platos_en_cocina,
    reserva_cliente,
    reserva_hora,
  } = mesa;

  if (estado === 'libre') {
    return (
      <Marco
        mesa={mesa}
        franja="bg-estado-ok-500"
        seleccionada={esSeleccionada}
        etiqueta={`Mesa ${numero}, libre. Sentar comensales`}
        onSeleccionar={onSeleccionar}
      >
        <div className="flex items-start justify-between gap-2">
          <Numero valor={numero} />
          <EstadoBadge tono="ok" icono={CheckCircle2}>Libre</EstadoBadge>
        </div>
        <p className="text-sm text-aurea-navy/70 flex items-center gap-1.5">
          <Users className="w-4 h-4" aria-hidden="true" />
          Capacidad {capacidad}
        </p>
        <Button
          variant="outline"
          leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          className="mt-auto w-full px-2 whitespace-nowrap"
          onClick={(e) => {
            e.stopPropagation();
            (onAbrirMesaRapido ?? onSeleccionar)(mesa);
          }}
        >
          Sentar comensales
        </Button>
      </Marco>
    );
  }

  if (estado === 'bloqueada') {
    return (
      <Marco
        mesa={mesa}
        franja="bg-aurea-copper"
        className="border-dashed border-aurea-copper bg-aurea-ivory"
        seleccionada={esSeleccionada}
        etiqueta={`Mesa ${numero}, reservada. Ver reserva`}
        onSeleccionar={onSeleccionar}
      >
        <div className="flex items-start justify-between gap-2">
          <Numero valor={numero} />
          <EstadoBadge tono="info" icono={CalendarDays}>Reservada</EstadoBadge>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-aurea-navy truncate">{reserva_cliente || 'Reserva confirmada'}</p>
          <p className="text-sm text-aurea-navy/70 flex items-center gap-1.5 tabular-nums">
            <Clock className="w-4 h-4" aria-hidden="true" />
            {reserva_hora ? `${reserva_hora} · ` : ''}
            {capacidad} personas
          </p>
        </div>
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-cobre-700">
          Ver reserva
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </span>
      </Marco>
    );
  }

  if (estado === 'cuenta_pedida') {
    return (
      <Marco
        mesa={mesa}
        franja="bg-estado-alerta-500"
        className="border-estado-alerta-300 bg-estado-alerta-50/40"
        seleccionada={esSeleccionada}
        etiqueta={`Mesa ${numero}, cuenta pedida`}
        onSeleccionar={onSeleccionar}
      >
        <div className="flex items-start justify-between gap-2">
          <Numero valor={numero} />
          <EstadoBadge tono="alerta" icono={Receipt}>
            {mesa.es_cuenta_dividida ? `Dividida en ${mesa.partes_subcuentas || 2}` : 'Cuenta pedida'}
          </EstadoBadge>
        </div>
        <div>
          <div className="font-serif font-bold text-2xl text-aurea-navy tabular-nums">{importe(total_consumo)}</div>
          <p className="text-sm text-aurea-navy/70">
            Esperando en caja
            {mesa.es_cuenta_dividida ? ` · ${mesa.partes_subcuentas || 2} comprobantes` : ''}
          </p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 text-xs text-aurea-navy/70">
          <span className="flex items-center gap-1 tabular-nums">
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            {minutos_ocupada || 0} min
          </span>
          {es_mi_mesa ? <MiMesa /> : mozo_nombre && <span className="truncate">{mozo_nombre}</span>}
        </div>
      </Marco>
    );
  }

  // Mesa anexa a un grupo: no tiene consumo propio
  if (mesa.mesa_principal_id) {
    return (
      <Marco
        mesa={mesa}
        franja="bg-aurea-navy"
        seleccionada={esSeleccionada}
        etiqueta={`Mesa ${numero}, unida a ${etiqueta_union || 'un grupo'}`}
        onSeleccionar={onSeleccionar}
      >
        <div className="flex items-start justify-between gap-2">
          <Numero valor={numero} />
          <EstadoBadge tono="info" icono={Link2}>Unida</EstadoBadge>
        </div>
        <p className="text-sm text-aurea-navy/70">
          Forma parte de
          <br />
          <strong className="text-aurea-navy">{etiqueta_union || 'un grupo de mesas'}</strong>
        </p>
        {es_mi_mesa && (
          <div className="mt-auto">
            <MiMesa />
          </div>
        )}
      </Marco>
    );
  }

  // Ocupada (con o sin quiebre de cocina)
  const quiebre = Boolean(mesa.tiene_quiebre_cocina);
  const mozoCorto = mozo_nombre?.split(' ')[0];
  const personas = comensales_sentados ? ` · ${comensales_sentados} pers.` : '';

  return (
    <Marco
      mesa={mesa}
      franja={quiebre ? 'bg-estado-error-600' : 'bg-aurea-navy'}
      className={quiebre ? 'border-estado-error-300 ring-2 ring-estado-error-200' : undefined}
      seleccionada={esSeleccionada}
      etiqueta={`Mesa ${etiqueta_union || numero}, ocupada`}
      onSeleccionar={onSeleccionar}
    >
      <div className="flex items-start justify-between gap-2">
        <Numero valor={etiqueta_union || numero} largo={Boolean(etiqueta_union)} />
        <div className="flex flex-col items-end gap-1">
          {quiebre ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-estado-error-700 text-white motion-safe:animate-pulse whitespace-nowrap">
              <OctagonAlert className="w-3.5 h-3.5" aria-hidden="true" />
              Plato agotado
            </span>
          ) : etiqueta_union ? (
            <EstadoBadge tono="info" icono={Link2}>Unificada</EstadoBadge>
          ) : (
            <EstadoBadge tono="info">Ocupada</EstadoBadge>
          )}
          {es_mi_mesa && !quiebre && <MiMesa />}
        </div>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="font-serif font-bold text-2xl text-aurea-navy tabular-nums">{importe(total_consumo)}</div>
        <span className="text-xs text-aurea-navy/70 flex items-center gap-1 tabular-nums">
          <Timer className="w-3.5 h-3.5" aria-hidden="true" />
          {minutos_ocupada || 0} min
        </span>
      </div>

      <div className="mt-auto">
        {quiebre ? (
          <Button
            variant="danger"
            leftIcon={<OctagonAlert className="w-4 h-4" aria-hidden="true" />}
            className="w-full bg-estado-error-700 hover:bg-estado-error-800"
            onClick={(e) => {
              e.stopPropagation();
              (onAtenderQuiebre ?? onSeleccionar)(mesa);
            }}
          >
            Resolver ahora
          </Button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-aurea-navy/70 truncate">
              {mozoCorto}
              {personas}
            </span>
            {platos_listos > 0 ? (
              <EstadoBadge tono="alerta" icono={Bell}>
                {platos_listos} {platos_listos === 1 ? 'listo' : 'listos'}
              </EstadoBadge>
            ) : platos_en_cocina > 0 ? (
              <span className="text-xs text-aurea-navy/70 flex items-center gap-1 whitespace-nowrap">
                <Flame className="w-3.5 h-3.5 text-aurea-copper" aria-hidden="true" />
                {platos_en_cocina} en cocina
              </span>
            ) : (
              <EstadoBadge tono="ok" icono={CheckCircle2}>Servido</EstadoBadge>
            )}
          </div>
        )}
      </div>
    </Marco>
  );
};
