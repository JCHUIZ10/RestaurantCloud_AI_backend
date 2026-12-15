import { Ban, CalendarClock, CheckCircle2, Clock, Timer, UserX, type LucideIcon } from 'lucide-react';
import type { ReservaCardDTO } from '@/types/mozo';

// Presentación de cada reserva: un color significa una sola cosa y las acciones no usan estos colores

export type ClaveEstado = 'tarde' | 'pronto' | 'programada' | 'en_mesa' | 'cerrada';

interface EstiloEstado {
  nombre: string;
  /** Clases de la etiqueta de estado */
  etiqueta: string;
  /** Borde de la tarjeta y franja izquierda */
  tarjeta: string;
  /** Punto de la línea de tiempo y de la leyenda */
  punto: string;
}

export const ESTILOS_ESTADO: Record<ClaveEstado, EstiloEstado> = {
  tarde: {
    nombre: 'Atrasada',
    etiqueta: 'bg-estado-error-700 text-white',
    tarjeta: 'border-estado-error-300 border-l-estado-error-600',
    punto: 'bg-estado-error-600',
  },
  pronto: {
    nombre: 'Llega en 30 min o menos',
    etiqueta: 'bg-estado-alerta-300 text-estado-alerta-900',
    tarjeta: 'border-estado-alerta-300 border-l-estado-alerta-500',
    punto: 'bg-estado-alerta-500',
  },
  programada: {
    nombre: 'Programada',
    etiqueta: 'bg-aurea-navy/10 text-aurea-navy',
    tarjeta: 'border-aurea-champagne/70 border-l-aurea-navy',
    punto: 'bg-aurea-navy',
  },
  en_mesa: {
    nombre: 'En mesa',
    etiqueta: 'bg-estado-ok-100 text-estado-ok-800',
    tarjeta: 'border-aurea-champagne/70 border-l-estado-ok-600',
    punto: 'bg-estado-ok-600',
  },
  cerrada: {
    nombre: 'No llegó o cancelada',
    etiqueta: 'bg-tinta-100 text-tinta-600',
    tarjeta: 'border-aurea-champagne/70 border-l-tinta-300',
    punto: 'bg-tinta-400',
  },
};

export const MINUTOS_LLEGA_PRONTO = 30;
const MINUTOS_DIA = 24 * 60;

export interface SituacionReserva {
  clave: ClaveEstado;
  texto: string;
  icono: LucideIcon;
}

/** Sigue en «Por recibir»: aún no se sentó ni se cerró. */
export const estaPorRecibir = (reserva: ReservaCardDTO) =>
  reserva.estado === 'confirmada' || reserva.estado === 'bloqueada';

const duracion = (minutos: number) => {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
};

/** Días de calendario entre hoy y la fecha de la reserva (negativo si ya pasó). */
const diasHasta = (fechaHora: string, ahora: Date) => {
  const dia = (f: Date) => Date.UTC(f.getFullYear(), f.getMonth(), f.getDate());
  return Math.round((dia(new Date(fechaHora)) - dia(ahora)) / (MINUTOS_DIA * 60_000));
};

const dias = (n: number) => (n === 1 ? '1 día' : `${n} días`);

export function situacionReserva(reserva: ReservaCardDTO, ahora: Date = new Date()): SituacionReserva {
  if (reserva.estado === 'atendida') return { clave: 'en_mesa', texto: 'En mesa', icono: CheckCircle2 };
  if (reserva.estado === 'no_show') return { clave: 'cerrada', texto: 'No llegó', icono: UserX };
  if (reserva.estado === 'cancelada') return { clave: 'cerrada', texto: 'Cancelada', icono: Ban };

  const minutos = reserva.minutos_restantes;
  if (minutos < 0) {
    const retraso =
      -minutos < MINUTOS_DIA ? duracion(-minutos) : dias(Math.abs(diasHasta(reserva.fecha_hora, ahora)));
    return { clave: 'tarde', texto: `${retraso} tarde`, icono: Timer };
  }
  if (minutos === 0) return { clave: 'pronto', texto: 'A la hora', icono: Clock };
  if (minutos <= MINUTOS_LLEGA_PRONTO) return { clave: 'pronto', texto: `En ${minutos} min`, icono: Clock };

  const falta = minutos < MINUTOS_DIA ? duracion(minutos) : dias(diasHasta(reserva.fecha_hora, ahora));
  return { clave: 'programada', texto: `En ${falta}`, icono: CalendarClock };
}

/** Separa «Mesa 08» o «Mesa [ 02 ; 03 ]» en rótulo y número para la ficha; null si no hay mesa. */
export function fichaDeMesa(etiqueta: string): { rotulo: string; numero: string } | null {
  const numeros = etiqueta.match(/\d+/g);
  if (!numeros) return null;
  return { rotulo: numeros.length > 1 ? 'Mesas' : 'Mesa', numero: numeros.map(Number).join('+') };
}

/** «Mesa 5» o «Mesas 7+8» a partir de la etiqueta del servidor; sin números se muestra tal cual. */
export function nombreDeMesas(etiqueta: string): string {
  const ficha = fichaDeMesa(etiqueta);
  return ficha ? `${ficha.rotulo} ${ficha.numero}` : etiqueta;
}
