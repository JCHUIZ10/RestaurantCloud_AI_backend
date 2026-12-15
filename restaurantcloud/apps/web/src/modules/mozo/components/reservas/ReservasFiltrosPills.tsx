import React from 'react';
import { CheckCircle2, Hourglass, LayoutList, UserX } from 'lucide-react';
import { cn } from '@/shared/utils';

export type FiltroReservaEstado = 'todas' | 'en_espera' | 'atendidas' | 'inasistencias';

interface ReservasFiltrosPillsProps {
  filtroActivo: FiltroReservaEstado;
  onCambiarFiltro: (filtro: FiltroReservaEstado) => void;
  conteos: {
    todas: number;
    enEspera: number;
    atendidas: number;
    inasistencias: number;
  };
}

const OPCIONES = [
  { id: 'todas', conteo: 'todas', corto: 'Todas', largo: 'Todas', icono: LayoutList, color: 'text-cobre-600' },
  { id: 'en_espera', conteo: 'enEspera', corto: 'En espera', largo: 'En espera', icono: Hourglass, color: 'text-cobre-600' },
  { id: 'atendidas', conteo: 'atendidas', corto: 'Atendidas', largo: 'Atendidas', icono: CheckCircle2, color: 'text-estado-ok-600' },
  {
    id: 'inasistencias',
    conteo: 'inasistencias',
    corto: 'No llegó o cancelada',
    largo: 'No llegaron o canceladas',
    icono: UserX,
    color: 'text-tinta-500',
  },
] as const;

/** Barra segmentada: en móvil, conteo sobre el nombre en cuatro columnas; desde tablet, en una línea. */
export const ReservasFiltrosPills: React.FC<ReservasFiltrosPillsProps> = ({
  filtroActivo,
  onCambiarFiltro,
  conteos,
}) => (
  <div
    role="group"
    aria-label="Filtrar reservas"
    className="grid grid-cols-4 md:grid-cols-[1fr_1.2fr_1.2fr_2fr] gap-1 rounded-2xl border border-aurea-champagne bg-white p-1 shadow-sm"
  >
    {OPCIONES.map(({ id, conteo, corto, largo, icono: Icono, color }) => {
      const activo = filtroActivo === id;
      return (
        <button
          key={id}
          type="button"
          aria-pressed={activo}
          onClick={() => onCambiarFiltro(id)}
          className={cn(
            'min-h-14 md:min-h-tactil rounded-xl px-0.5 md:px-2 py-1.5 md:py-0 flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 transition-colors',
            activo ? 'bg-aurea-navy text-aurea-ivory shadow-md' : 'text-aurea-navy hover:bg-champan-100'
          )}
        >
          <Icono
            className={cn('hidden md:block w-4 h-4 shrink-0', activo ? 'text-aurea-champagne' : color)}
            aria-hidden="true"
          />
          <span className="order-2 md:order-none text-xs md:text-sm font-semibold leading-tight text-center md:whitespace-nowrap">
            <span className="md:hidden">{corto}</span>
            <span className="hidden md:inline">{largo}</span>
          </span>
          <span
            className={cn(
              'order-1 md:order-none min-w-7 rounded-full px-2 text-sm font-bold tabular-nums text-aurea-navy',
              activo ? 'bg-aurea-champagne' : 'bg-champan-100'
            )}
          >
            {conteos[conteo]}
          </span>
        </button>
      );
    })}
  </div>
);
