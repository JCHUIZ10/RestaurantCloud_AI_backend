import React, { useRef } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Plus, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';
import { TurnoOperativoDTO, TurnoReserva } from '@/types/mozo';
import { cn } from '@/shared/utils';

interface ReservasHeaderProps {
  fechaStr: string;
  fechaTexto: string;
  esFechaOperativa: boolean;
  turnoActivo: TurnoReserva;
  /** Turnos de la jornada visible; null mientras se consulta el horario. */
  turnos: Record<TurnoReserva, TurnoOperativoDTO | null> | null;
  onCambiarTurno: (turno: TurnoReserva) => void;
  onFechaAnterior: () => void;
  onFechaSiguiente: () => void;
  onFechaHoy: () => void;
  onSeleccionarFecha: (fecha: string) => void;
  onNuevaReserva: () => void;
  /** El administrador suspendió la recepción de reservas nuevas. */
  nuevaReservaDeshabilitada?: boolean;
  /** Cifras del turno, al final de la cabecera. */
  resumen?: React.ReactNode;
}

const ETIQUETA_TURNO: Record<TurnoReserva, string> = { almuerzo: 'Almuerzo', cena: 'Cena' };

// Controles translúcidos sobre la cabecera marina
const VIDRIO = 'border border-white/15 bg-white/5';
const BOTON_VIDRIO = cn(
  VIDRIO,
  'min-h-tactil min-w-tactil items-center justify-center gap-2 rounded-xl px-3 md:px-4 text-sm font-semibold text-aurea-ivory hover:bg-white/10 transition-colors'
);
const FLECHA = 'min-h-tactil min-w-tactil grid place-items-center rounded-lg hover:bg-white/10';

export const ReservasHeader: React.FC<ReservasHeaderProps> = ({
  fechaStr,
  fechaTexto,
  esFechaOperativa,
  turnoActivo,
  turnos,
  onCambiarTurno,
  onFechaAnterior,
  onFechaSiguiente,
  onFechaHoy,
  onSeleccionarFecha,
  onNuevaReserva,
  nuevaReservaDeshabilitada = false,
  resumen,
}) => {
  const inputFechaRef = useRef<HTMLInputElement>(null);

  const abrirCalendario = () => {
    const input = inputFechaRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  };

  return (
    <header className="shrink-0 bg-marino border-b-2 border-aurea-copper/50 px-3 py-3 md:px-6 md:pb-4 flex flex-col gap-2 md:gap-3">
      <div className="flex items-center gap-2 md:gap-3">
        <Link to={ROUTES.MOZO_MESAS} aria-label="Volver al salón" className={cn(BOTON_VIDRIO, 'inline-flex md:hidden')}>
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </Link>
        <span
          className="w-11 h-11 shrink-0 grid place-items-center rounded-xl bg-aurea-champagne/20 border border-aurea-copper/30 text-aurea-champagne"
          aria-hidden="true"
        >
          <CalendarDays className="w-6 h-6" />
        </span>
        <div className="mr-auto">
          <p className="text-xs font-semibold uppercase tracking-wide text-aurea-copper">Salón</p>
          <h1 className="font-serif font-bold text-2xl leading-none text-aurea-ivory">Reservas</h1>
        </div>
        <Link to={ROUTES.MOZO_MESAS} className={cn(BOTON_VIDRIO, 'hidden md:inline-flex')}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al salón
        </Link>
        {/* En móvil, «Nueva reserva» va en la barra inferior de la página */}
        <button
          type="button"
          onClick={onNuevaReserva}
          disabled={nuevaReservaDeshabilitada}
          title={nuevaReservaDeshabilitada ? 'El administrador suspendió la recepción de nuevas reservas' : undefined}
          className="hidden md:inline-flex min-h-tactil items-center gap-2 rounded-xl bg-aurea-champagne px-5 text-sm font-semibold text-aurea-navy shadow-md hover:bg-champan-100 transition-colors disabled:bg-white/10 disabled:text-aurea-ivory/40 disabled:shadow-none disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Nueva reserva
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 md:gap-3">
        <div className={cn(VIDRIO, 'w-full md:w-auto md:min-w-64 flex items-center rounded-xl text-aurea-ivory')}>
          <button type="button" onClick={onFechaAnterior} aria-label="Día anterior" className={FLECHA}>
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="relative flex-1">
            <button
              type="button"
              onClick={abrirCalendario}
              title="Elegir fecha"
              className="w-full min-h-tactil inline-flex items-center justify-center gap-2 rounded-lg px-1 md:px-2 text-sm font-semibold whitespace-nowrap hover:bg-white/10"
            >
              <CalendarDays className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
              {fechaTexto}
            </button>
            <input
              ref={inputFechaRef}
              type="date"
              value={fechaStr}
              onChange={(e) => e.target.value && onSeleccionarFecha(e.target.value)}
              className="absolute inset-0 opacity-0 pointer-events-none"
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>
          <button type="button" onClick={onFechaSiguiente} aria-label="Día siguiente" className={FLECHA}>
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {!esFechaOperativa && (
          <button type="button" onClick={onFechaHoy} className={cn(BOTON_VIDRIO, 'inline-flex w-full md:w-auto')}>
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Hoy
          </button>
        )}

        {/* Turnos según el horario real de la fecha */}
        <div className={cn(VIDRIO, 'w-full md:w-56 flex gap-1 rounded-xl p-1')}>
          {(Object.keys(ETIQUETA_TURNO) as TurnoReserva[]).map((turno) => {
            const datosTurno = turnos?.[turno] ?? null;
            const sinAtencion = turnos !== null && datosTurno === null;
            const activo = turnoActivo === turno && !sinAtencion;
            return (
              <button
                key={turno}
                type="button"
                aria-pressed={activo}
                onClick={() => onCambiarTurno(turno)}
                disabled={sinAtencion}
                title={datosTurno?.nombre}
                className={cn(
                  'flex-1 min-h-tactil rounded-lg px-2 text-sm font-semibold leading-tight transition-colors disabled:cursor-not-allowed',
                  activo
                    ? 'bg-aurea-champagne text-aurea-navy'
                    : sinAtencion
                    ? 'text-aurea-ivory/40'
                    : 'text-aurea-ivory hover:bg-white/10'
                )}
              >
                {ETIQUETA_TURNO[turno]}
                <span className="block text-xs font-normal tabular-nums">
                  {sinAtencion ? 'Sin atención' : datosTurno ? `${datosTurno.inicio}–${datosTurno.fin}` : '…'}
                </span>
              </button>
            );
          })}
        </div>

        {resumen}
      </div>
    </header>
  );
};
