import { describe, expect, it } from 'vitest';
import type { ReservaCardDTO } from '@/types/mozo';
import { fichaDeMesa, nombreDeMesas, situacionReserva } from './estadosReserva';

const reserva = (cambios: Partial<ReservaCardDTO>) =>
  ({ estado: 'confirmada', minutos_restantes: 90, fecha_hora: '2026-12-15T14:15:00', ...cambios }) as ReservaCardDTO;

const ahora = new Date('2026-12-15T13:12:00');
const ver = (cambios: Partial<ReservaCardDTO>) => {
  const { clave, texto } = situacionReserva(reserva(cambios), ahora);
  return [clave, texto];
};

describe('situacionReserva', () => {
  it('distingue atrasada, a la hora, pronta y programada', () => {
    expect(ver({ minutos_restantes: -12 })).toEqual(['tarde', '12 min tarde']);
    expect(ver({ minutos_restantes: 0 })).toEqual(['pronto', 'A la hora']);
    expect(ver({ minutos_restantes: 30, estado: 'bloqueada' })).toEqual(['pronto', 'En 30 min']);
    expect(ver({ minutos_restantes: 31 })).toEqual(['programada', 'En 31 min']);
    expect(ver({ minutos_restantes: 63 })).toEqual(['programada', 'En 1 h 3 min']);
  });

  it('cuenta en días de calendario las reservas de otra fecha', () => {
    expect(ver({ minutos_restantes: 5_600, fecha_hora: '2026-12-19T11:00:00' })).toEqual(['programada', 'En 4 días']);
    expect(ver({ minutos_restantes: -1_500, fecha_hora: '2026-12-14T12:00:00' })).toEqual(['tarde', '1 día tarde']);
  });

  it('las ya atendidas o cerradas no dependen de la hora', () => {
    expect(ver({ estado: 'atendida', minutos_restantes: -40 })).toEqual(['en_mesa', 'En mesa']);
    expect(ver({ estado: 'no_show', minutos_restantes: -40 })).toEqual(['cerrada', 'No llegó']);
    expect(ver({ estado: 'cancelada' })).toEqual(['cerrada', 'Cancelada']);
  });
});

describe('fichaDeMesa', () => {
  it('toma los números de la etiqueta del servidor', () => {
    expect(fichaDeMesa('Mesa 08')).toEqual({ rotulo: 'Mesa', numero: '8' });
    expect(fichaDeMesa('Mesa [ 07 ; 08 ]')).toEqual({ rotulo: 'Mesas', numero: '7+8' });
    expect(fichaDeMesa('Sin mesa')).toBeNull();
    expect(nombreDeMesas('Mesa [ 07 ; 08 ]')).toBe('Mesas 7+8');
    expect(nombreDeMesas('Sin mesa')).toBe('Sin mesa');
  });
});
