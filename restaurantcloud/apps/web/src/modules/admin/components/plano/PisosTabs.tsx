import React from 'react';
import { PisoAdminDTO } from '@/types/admin';
import { Plus, Minus, Pencil, Grid3x3 } from 'lucide-react';
import { IconButton } from '@/components/ui';
import { cn } from '@/shared/utils';

interface PisosTabsProps {
  pisos: PisoAdminDTO[];
  pisoActivoId: string;
  onSeleccionarPiso: (pisoId: string) => void;
  onAbrirNuevoPiso: () => void;
  onAbrirEditarPiso?: (piso: PisoAdminDTO) => void;
  onModificarDimensiones: (deltaCol: number, deltaFila: number) => void;
  isUpdatingDimensions?: boolean;
  /** Bloquea crear ambientes cuando el plan llegó a su máximo */
  puedeCrearPiso?: boolean;
}

interface AjusteProps {
  rotulo: string;
  valor: number;
  min: number;
  max: number;
  ocupado: boolean;
  onCambiar: (delta: number) => void;
}

/** Contador segmentado: [ − | 5 columnas | + ] en un solo bloque. */
const Ajuste: React.FC<AjusteProps> = ({ rotulo, valor, min, max, ocupado, onCambiar }) => (
  <div className="flex items-center justify-between rounded-xl border border-aurea-champagne bg-white shadow-sm">
    <IconButton
      size="sm"
      icono={Minus}
      etiqueta={`Quitar ${rotulo.toLowerCase().replace(/s$/, '')}`}
      onClick={() => onCambiar(-1)}
      disabled={ocupado || valor <= min}
      className="rounded-r-none"
    />
    <span className="px-2 min-w-[5.5rem] text-center border-x border-aurea-champagne/70 leading-9">
      <span className="font-serif font-bold text-base text-aurea-navy tabular-nums">{valor}</span>{' '}
      <span className="text-xs text-aurea-navy/60">{rotulo.toLowerCase()}</span>
    </span>
    <IconButton
      size="sm"
      icono={Plus}
      etiqueta={`Añadir ${rotulo.toLowerCase().replace(/s$/, '')}`}
      onClick={() => onCambiar(1)}
      disabled={ocupado || valor >= max}
      className="rounded-l-none"
    />
  </div>
);

/** Cabecera del plano: una tarjeta por ambiente y, debajo, las opciones del ambiente seleccionado. */
export const PisosTabs: React.FC<PisosTabsProps> = ({
  pisos,
  pisoActivoId,
  onSeleccionarPiso,
  onAbrirNuevoPiso,
  onAbrirEditarPiso,
  onModificarDimensiones,
  isUpdatingDimensions = false,
  puedeCrearPiso = true,
}) => {
  const pisoActivo = pisos.find((p) => p.id === pisoActivoId);

  return (
    <div>
      <div
        role="group"
        aria-label="Ambientes del local"
        className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 px-4 sm:px-5 py-4"
      >
        {pisos.map((piso) => {
          const activo = piso.id === pisoActivoId;
          const mesasActivas = piso.mesas.filter((m) => m.estado !== 'inactiva').length;
          return (
            <button
              key={piso.id}
              type="button"
              aria-pressed={activo}
              onClick={() => onSeleccionarPiso(piso.id)}
              className={cn(
                'relative sm:min-w-[13rem] text-left px-4 py-3 rounded-2xl border transition-colors',
                activo
                  ? 'bg-aurea-navy border-aurea-navy text-white shadow-md'
                  : 'bg-white border-aurea-champagne text-aurea-navy hover:border-aurea-copper hover:bg-aurea-champagne/20'
              )}
            >
              {activo && (
                <span aria-hidden="true" className="absolute left-4 right-4 bottom-0 h-1 rounded-t-full bg-aurea-copper" />
              )}
              <span className="block font-serif font-bold text-base leading-snug break-words">{piso.nombre}</span>
              <span className={cn('block text-xs mt-0.5 tabular-nums', activo ? 'text-aurea-champagne' : 'text-aurea-navy/60')}>
                {mesasActivas === 0
                  ? 'Sin mesas'
                  : `${mesasActivas} ${mesasActivas === 1 ? 'mesa' : 'mesas'} · ${piso.capacidad_total_personas} personas`}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={onAbrirNuevoPiso}
          disabled={!puedeCrearPiso}
          className="min-h-tactil sm:min-w-[11rem] flex items-center justify-center sm:justify-start gap-2.5 px-4 py-3 rounded-2xl border-2 border-dashed border-aurea-copper text-aurea-navy hover:bg-aurea-champagne/30 text-sm font-semibold text-left transition-colors disabled:border-aurea-champagne disabled:text-aurea-navy/60 disabled:cursor-not-allowed disabled:hover:bg-transparent"
        >
          <span className="w-7 h-7 shrink-0 rounded-full bg-aurea-champagne/60 flex items-center justify-center">
            <Plus className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>
            Nuevo ambiente
            {!puedeCrearPiso && <span className="block text-xs font-normal">Límite de tu plan</span>}
          </span>
        </button>
      </div>

      {pisoActivo && (
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-aurea-champagne/20 border-y border-aurea-champagne/70">
          {onAbrirEditarPiso && (
            <button
              type="button"
              onClick={() => onAbrirEditarPiso(pisoActivo)}
              className="min-h-tactil flex items-center justify-center gap-2 px-4 rounded-xl border border-aurea-champagne bg-white text-sm font-semibold text-aurea-navy hover:border-aurea-copper transition-colors min-w-0"
            >
              <Pencil className="w-4 h-4 shrink-0 text-aurea-copper" aria-hidden="true" />
              <span className="truncate">Editar {pisoActivo.nombre}</span>
            </button>
          )}
          <div role="group" aria-label="Tamaño de la cuadrícula" className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-aurea-navy/70">
              <Grid3x3 className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
              Tamaño del plano
            </span>
            <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center gap-2">
              <Ajuste rotulo="Columnas" valor={pisoActivo.columnas} min={1} max={12}
                ocupado={isUpdatingDimensions} onCambiar={(d) => onModificarDimensiones(d, 0)} />
              <span aria-hidden="true" className="hidden min-[420px]:block text-aurea-navy/40">×</span>
              <Ajuste rotulo="Filas" valor={pisoActivo.filas} min={1} max={10}
                ocupado={isUpdatingDimensions} onCambiar={(d) => onModificarDimensiones(0, d)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
