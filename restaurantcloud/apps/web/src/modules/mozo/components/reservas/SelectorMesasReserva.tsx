import React from 'react';
import { Armchair, Check, Clock, Users } from 'lucide-react';
import { EstadoVacio, Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import { nombreDeMesas } from './estadosReserva';
import { Aviso } from './piezasModalReserva';
import type { SeleccionMesasReserva } from './useSeleccionMesasReserva';

interface SelectorMesasReservaProps {
  seleccion: SeleccionMesasReserva;
  numPersonas: number;
  /** Hay hora elegida; sin ella solo se muestra una invitación a elegirla. */
  hayHora: boolean;
  /** Invitación mientras no hay hora */
  textoSinHora?: string;
  /** El horario aún se está consultando: se muestra la carga en lugar de la invitación */
  cargandoHorario?: boolean;
  /** Columnas desde sm; en móvil siempre son cuatro */
  columnas?: 4 | 5;
}

/** Mapa de mesas con el resumen de capacidad. Compartido por "Nueva reserva" y "Cambiar mesa". */
export const SelectorMesasReserva: React.FC<SelectorMesasReservaProps> = ({
  seleccion,
  numPersonas,
  hayHora,
  textoSinHora = 'Elige una hora de llegada para ver las mesas.',
  cargandoHorario = false,
  columnas = 4,
}) => {
  const {
    mesasMapa,
    bloqueoHorario,
    cargando,
    seleccionIds,
    avisoMesas,
    alternarMesa,
    mesasElegidas,
    capacidadTotal,
    etiquetaMesas,
    capacidadSuficiente,
    unionValida,
  } = seleccion;

  const lugaresFaltantes = Math.max(0, numPersonas - capacidadTotal);
  const hayMesaIndividual = mesasMapa.some((m) => m.disponible && m.capacidad >= numPersonas);
  const rejilla = cn('grid grid-cols-4 gap-2', columnas === 5 && 'sm:grid-cols-5');
  const mapaVisible = !bloqueoHorario && hayHora && !cargando && mesasMapa.length > 0;
  const completa = mesasElegidas.length > 0 && capacidadSuficiente && unionValida;

  if (bloqueoHorario) {
    return (
      <Aviso tono="alerta" alerta>
        {bloqueoHorario}
      </Aviso>
    );
  }
  if (cargando || (!hayHora && cargandoHorario)) {
    return (
      <div className={rejilla} role="status" aria-label="Consultando disponibilidad del salón">
        {Array.from({ length: columnas * 2 }, (_, i) => (
          <Skeleton key={i} className="h-[4.75rem]" />
        ))}
      </div>
    );
  }
  if (!hayHora) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <span className="w-14 h-14 rounded-full bg-champan-100 text-cobre-600 grid place-items-center" aria-hidden="true">
          <Clock className="w-7 h-7" />
        </span>
        <p className="text-sm max-w-[15rem]">{textoSinHora}</p>
      </div>
    );
  }
  if (!mapaVisible) {
    return (
      <EstadoVacio icono={Armchair} titulo="No hay mesas activas" descripcion="No hay mesas registradas en el salón." />
    );
  }

  return (
    <>
      <div className={rejilla}>
        {mesasMapa.map((mesa) => {
          const elegida = seleccionIds.includes(mesa.mesa_id);
          return (
            <button
              key={mesa.mesa_id}
              type="button"
              onClick={() => alternarMesa(mesa)}
              disabled={!mesa.disponible}
              aria-pressed={elegida}
              title={mesa.motivo_bloqueo ?? undefined}
              className={cn(
                'min-h-[4.75rem] min-w-0 rounded-xl border-2 p-1.5 flex flex-col items-center justify-center text-center transition-colors touch-manipulation',
                elegida
                  ? 'bg-aurea-navy border-aurea-navy text-aurea-ivory shadow-md'
                  : mesa.disponible
                    ? 'bg-white border-estado-ok-300 text-aurea-navy hover:bg-estado-ok-50'
                    : 'bg-tinta-50 border-dashed border-tinta-200 text-tinta-500 cursor-not-allowed'
              )}
            >
              <span className="font-serif font-bold text-2xl leading-none tabular-nums">
                <span className="sr-only">Mesa </span>
                {mesa.numero}
              </span>
              <span className={cn('mt-1 flex items-center gap-1 text-xs', elegida && 'text-aurea-champagne')}>
                <Users className="w-3 h-3" aria-hidden="true" />
                {mesa.capacidad}
                <span className="sr-only"> lugares</span>
              </span>
              <span
                className={cn(
                  'text-xs font-semibold leading-tight break-words',
                  elegida ? 'flex items-center gap-1' : 'line-clamp-3',
                  !elegida && mesa.disponible && 'text-estado-ok-700'
                )}
              >
                {elegida ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    Elegida
                  </>
                ) : mesa.disponible ? (
                  'Libre'
                ) : (
                  (mesa.motivo_bloqueo ?? 'No disponible')
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Resumen de capacidad */}
      <div className="rounded-xl border border-champan-200 bg-aurea-ivory px-3 py-2">
        <div className="flex flex-wrap justify-between gap-x-2 text-sm">
          <span className="font-bold">
            {mesasElegidas.length > 0 ? nombreDeMesas(etiquetaMesas) : 'Ninguna mesa elegida'}
          </span>
          <span className={cn('font-semibold tabular-nums', completa ? 'text-estado-ok-700' : 'text-estado-error-700')}>
            {capacidadTotal} de {numPersonas} lugares
          </span>
        </div>
        <div className="mt-1.5 h-2 rounded-full bg-champan-200 overflow-hidden" aria-hidden="true">
          <div
            className={cn('h-full', completa ? 'bg-estado-ok-600' : 'bg-estado-error-600')}
            style={{ width: `${Math.min(100, (capacidadTotal / numPersonas) * 100)}%` }}
          />
        </div>
        {mesasElegidas.length > 0 && !capacidadSuficiente && (
          <p className="mt-1 text-xs font-semibold text-estado-error-700">
            Faltan {lugaresFaltantes} {lugaresFaltantes === 1 ? 'lugar' : 'lugares'}: agrega otra mesa para agrupar.
          </p>
        )}
        {mesasElegidas.length > 0 && !unionValida && (
          <p className="mt-1 text-xs font-semibold text-estado-error-700">Una de las mesas no permite unión.</p>
        )}
      </div>

      {/* Ninguna mesa alcanza sola: hay que agrupar */}
      {!hayMesaIndividual && (
        <Aviso>
          Ninguna mesa libre cubre a {numPersonas} personas. Elige varias mesas para agruparlas hasta alcanzar los lugares
          necesarios.
        </Aviso>
      )}

      {avisoMesas && (
        <Aviso tono="error" alerta>
          {avisoMesas}
        </Aviso>
      )}
    </>
  );
};
