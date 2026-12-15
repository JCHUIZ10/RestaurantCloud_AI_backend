import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronUp, Layers, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';
import { PisoAmbienteDTO } from '@/types/mozo';
import { BotonSalir } from '@/components/ui/BotonSalir';
import { cn } from '@/shared/utils';
import { AyudaEstadosMesa } from './AyudaEstadosMesa';

export type FiltroMesaTipo = 'todas' | 'mis_mesas' | 'libres' | 'ocupadas';

interface SalonHeaderMozoProps {
  pisos: PisoAmbienteDTO[];
  pisoActivoId: string;
  onSeleccionarPiso: (pisoId: string) => void;
  filtroActivo: FiltroMesaTipo;
  onCambiarFiltro: (filtro: FiltroMesaTipo) => void;
  misMesasCount: number;
  totalMesasCount: number;
  libresCount: number;
  ocupadasCount: number;
  reservasCount?: number;
  /** El plan incluye reservas; sin él no se muestra el acceso a la bandeja. */
  moduloReservas: boolean;
  /** Se conserva por compatibilidad: el nombre del mozo ya no se repite en la cabecera (regla L1). */
  mozoNombre?: string;
}

const FILTROS: { id: FiltroMesaTipo; etiqueta: string; punto?: string; ayuda: string }[] = [
  { id: 'mis_mesas', etiqueta: 'Mis mesas', punto: 'bg-aurea-copper', ayuda: 'Mis mesas: las que atiendes tú.' },
  { id: 'todas', etiqueta: 'Todo el salón', ayuda: 'Todo el salón: todas las mesas del ambiente.' },
  { id: 'libres', etiqueta: 'Libres', punto: 'bg-estado-ok-500', ayuda: 'Libres: mesas disponibles para sentar comensales.' },
  { id: 'ocupadas', etiqueta: 'Ocupadas', punto: 'bg-aurea-navy', ayuda: 'Ocupadas: mesas con comensales.' },
];

const Rotulo: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-xs font-semibold uppercase tracking-wide text-aurea-navy/60">{children}</span>
);

/** Selector de ambiente para pantallas angostas (lista desplegable). */
const SelectorAmbiente: React.FC<{
  pisos: PisoAmbienteDTO[];
  pisoActivoId: string;
  onSeleccionarPiso: (pisoId: string) => void;
}> = ({ pisos, pisoActivoId, onSeleccionarPiso }) => {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const idLista = useId();
  const activo = pisos.find((p) => p.id === pisoActivoId) ?? pisos[0];

  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (ev: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(ev.target as Node)) setAbierto(false);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        onClick={() => setAbierto((v) => !v)}
        className={cn(
          'w-full min-h-tactil px-4 rounded-xl border bg-white text-sm font-semibold text-aurea-navy flex items-center gap-2',
          abierto ? 'border-aurea-navy' : 'border-aurea-champagne'
        )}
      >
        <Layers className="w-4 h-4 text-aurea-copper shrink-0" aria-hidden="true" />
        <span className="mr-auto text-left truncate">{activo?.nombre}</span>
        <span className="text-aurea-navy/60 tabular-nums font-medium">{activo?.total_mesas} mesas</span>
        {abierto ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
      </button>
      {abierto && (
        <ul
          id={idLista}
          role="listbox"
          aria-label="Ambientes"
          className="absolute z-30 left-0 right-0 top-full mt-1 rounded-xl border border-aurea-champagne bg-white shadow-lg p-1"
        >
          {pisos.map((piso) => {
            const sel = piso.id === pisoActivoId;
            return (
              <li key={piso.id} role="option" aria-selected={sel}>
                <button
                  type="button"
                  onClick={() => {
                    onSeleccionarPiso(piso.id);
                    setAbierto(false);
                  }}
                  className={cn(
                    'w-full min-h-tactil px-3 rounded-lg flex items-center gap-2 text-sm font-semibold text-aurea-navy text-left',
                    sel ? 'bg-aurea-champagne/30' : 'hover:bg-aurea-champagne/20'
                  )}
                >
                  <span className="w-4 shrink-0">{sel && <Check className="w-4 h-4 text-cobre-700" aria-hidden="true" />}</span>
                  <span className="mr-auto truncate">{piso.nombre}</span>
                  <span className="text-aurea-navy/60 tabular-nums font-medium">{piso.total_mesas} mesas</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const SalonHeaderMozo: React.FC<SalonHeaderMozoProps> = ({
  pisos,
  pisoActivoId,
  onSeleccionarPiso,
  filtroActivo,
  onCambiarFiltro,
  misMesasCount,
  totalMesasCount,
  libresCount,
  ocupadasCount,
  reservasCount,
  moduloReservas,
}) => {
  const conteos: Record<FiltroMesaTipo, number> = {
    mis_mesas: misMesasCount,
    todas: totalMesasCount,
    libres: libresCount,
    ocupadas: ocupadasCount,
  };
  const idsAyuda = useId();
  const hayDatos = pisos.length > 0;

  return (
    <header className="relative z-20 bg-white border-b border-aurea-champagne/70 px-4 md:px-6 py-3 shrink-0 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-xl bg-cobre-100 text-cobre-700 grid place-items-center shrink-0" aria-hidden="true">
          <UtensilsCrossed className="w-6 h-6" />
        </span>
        <h1 className="mr-auto font-serif font-bold text-2xl leading-none text-aurea-navy">Salón</h1>

        {moduloReservas && (
          <Link
            to={ROUTES.MOZO_RESERVAS}
            aria-label="Reservas del turno"
            className="relative min-h-tactil min-w-tactil px-3 md:px-4 rounded-xl border border-aurea-copper/50 bg-white text-aurea-navy text-sm font-semibold shadow-sm hover:bg-aurea-champagne/25 flex items-center justify-center gap-2 shrink-0"
          >
            <CalendarDays className="w-5 h-5 md:w-4 md:h-4" aria-hidden="true" />
            <span className="hidden md:inline">Reservas</span>
            {typeof reservasCount === 'number' && (
              <span className="hidden md:inline rounded-full bg-aurea-champagne/50 px-2 text-xs tabular-nums">
                {reservasCount}
              </span>
            )}
            {typeof reservasCount === 'number' && (
              <span className="md:hidden absolute -top-1 -right-1 rounded-full bg-aurea-navy text-aurea-ivory text-xs px-1.5 tabular-nums">
                {reservasCount}
              </span>
            )}
          </Link>
        )}

        <BotonSalir />
      </div>

      {hayDatos && (
        <>
          {/* Ambiente: control segmentado desde tablet, lista desplegable en móvil */}
          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
            <span className="md:w-20 md:shrink-0"><Rotulo>Ambiente</Rotulo></span>
            <div role="group" aria-label="Ambientes" className="hidden md:inline-flex max-w-full overflow-x-auto scroll-fino p-1 rounded-xl bg-aurea-champagne/25 border border-aurea-champagne/70">
              {pisos.map((piso) => {
                const activo = piso.id === pisoActivoId;
                return (
                  <button
                    key={piso.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => onSeleccionarPiso(piso.id)}
                    className={cn(
                      'min-h-tactil px-3 rounded-lg text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-colors active:scale-[0.98]',
                      activo ? 'bg-aurea-navy text-aurea-ivory shadow-sm' : 'text-aurea-navy hover:bg-aurea-champagne/40'
                    )}
                  >
                    {piso.nombre}
                    <span className={cn('rounded-full px-2 text-xs tabular-nums', activo ? 'bg-aurea-copper text-aurea-navy' : 'bg-aurea-champagne/50 text-aurea-navy')}>
                      {piso.total_mesas}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="md:hidden">
              <SelectorAmbiente pisos={pisos} pisoActivoId={pisoActivoId} onSeleccionarPiso={onSeleccionarPiso} />
            </div>
          </div>

          {/* Mostrar: filtros por estado, con ayuda sobre qué significa cada uno */}
          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
            <div className="flex items-center justify-between md:contents">
              <span className="md:w-20 md:shrink-0"><Rotulo>Mostrar</Rotulo></span>
              <span className="md:order-last md:ml-auto"><AyudaEstadosMesa /></span>
            </div>
            <div role="group" aria-label="Filtrar mesas" className="flex gap-2 overflow-x-auto md:overflow-visible scroll-fino pb-0.5 md:pb-0">
              {FILTROS.map(({ id, etiqueta, punto, ayuda }) => {
                const activo = filtroActivo === id;
                return (
                  <div key={id} className="relative shrink-0 group">
                    <button
                      type="button"
                      aria-pressed={activo}
                      aria-describedby={`${idsAyuda}-${id}`}
                      onClick={() => onCambiarFiltro(id)}
                      className={cn(
                        'min-h-tactil px-4 rounded-full border text-sm font-semibold whitespace-nowrap flex items-center gap-2 transition-colors active:scale-[0.98]',
                        activo
                          ? 'bg-aurea-navy text-aurea-ivory border-aurea-navy'
                          : 'bg-white text-aurea-navy border-aurea-champagne hover:bg-aurea-champagne/25'
                      )}
                    >
                      {punto && <span className={cn('w-2 h-2 rounded-full', punto)} aria-hidden="true" />}
                      {etiqueta}
                      <span className={cn('tabular-nums', activo ? 'text-aurea-champagne' : 'text-aurea-navy/60')}>{conteos[id]}</span>
                    </button>
                    <span
                      id={`${idsAyuda}-${id}`}
                      role="tooltip"
                      className="pointer-events-none hidden md:block absolute z-30 left-0 top-full mt-2 w-60 rounded-xl bg-tinta-900 text-tinta-50 text-xs px-3 py-2 shadow-lg opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                      {ayuda}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </header>
  );
};
