import { BellRing, CircleCheck, LayoutGrid, UtensilsCrossed, type LucideIcon } from 'lucide-react';

export type FiltroMesaCaja = 'todas' | 'cuenta_pedida' | 'ocupada' | 'libre';

/** Minutos esperando la cuenta a partir de los cuales la mesa pasa a nivel crítico. */
export const MINUTOS_ESPERA_CRITICA = 15;

interface EstiloFiltro {
  clave: FiltroMesaCaja;
  rotulo: string;
  icono: LucideIcon;
  /** Chip seleccionado */
  activo: string;
  /** Cápsula del icono en reposo (también en los títulos de grupo) */
  capsula: string;
  capsulaActiva: string;
}

/** Cada estado usa el mismo icono y color en el filtro y en el título de su grupo. */
export const FILTROS_MESA: Record<FiltroMesaCaja, EstiloFiltro> = {
  todas: {
    clave: 'todas',
    rotulo: 'Todas',
    icono: LayoutGrid,
    activo: 'bg-aurea-navy border-aurea-navy text-aurea-ivory',
    capsula: 'bg-cobre-100 text-cobre-700',
    capsulaActiva: 'bg-white/15 text-aurea-champagne',
  },
  cuenta_pedida: {
    clave: 'cuenta_pedida',
    rotulo: 'Cuenta pedida',
    icono: BellRing,
    activo: 'bg-estado-alerta-400 border-estado-alerta-500 text-estado-alerta-900',
    capsula: 'bg-estado-alerta-100 text-estado-alerta-700',
    capsulaActiva: 'bg-white/60 text-estado-alerta-900',
  },
  ocupada: {
    clave: 'ocupada',
    rotulo: 'En consumo',
    icono: UtensilsCrossed,
    activo: 'bg-estado-info-700 border-estado-info-700 text-white',
    capsula: 'bg-estado-info-100 text-estado-info-700',
    capsulaActiva: 'bg-white/15 text-white',
  },
  libre: {
    clave: 'libre',
    rotulo: 'Libres',
    icono: CircleCheck,
    activo: 'bg-estado-ok-700 border-estado-ok-700 text-white',
    capsula: 'bg-estado-ok-100 text-estado-ok-700',
    capsulaActiva: 'bg-white/15 text-white',
  },
};

/** Las mesas unidas llegan como «1;2». */
export const nombreMesa = (numero: string) =>
  numero.includes(';') ? `Mesas ${numero.split(';').join(' + ')}` : `Mesa ${numero}`;
