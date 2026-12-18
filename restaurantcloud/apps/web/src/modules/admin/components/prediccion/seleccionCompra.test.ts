import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaReposicionDTO } from '@/types/prediccion';
import { cantidadElegida, esElegible, fueCambiada, guardarSeleccion, haTrabajado, leerSeleccionGuardada, lineasEnCompra, resumirCompra, seleccionInicial } from './seleccionCompra';
import { leerCantidad } from './utilidades';

function linea(c: Partial<LineaReposicionDTO>): LineaReposicionDTO {
  return {
    id: 'x', insumo_id: 'ix', insumo: 'Insumo', unidad_medida: 'kg', prioridad: 'urgente', motivo: 'consumo', alcanza_dias: 0,
    consumo_previsto: 40, margen_seguridad: 10, stock_al_calcular: 10, stock_minimo: 5, cantidad_sugerida: 40, cantidad_sin_reserva: 30, estado: 'pendiente',
    cantidad_final: null, decidido_en: null, costo_estimado: 0,
    proveedor: { id: 'p1', nombre: 'Mercado', precio: 10, ultima_compra: null },
    ...c,
  };
}

const LINEAS = [
  linea({ id: 'a', prioridad: 'urgente' }),
  linea({ id: 'b', prioridad: 'pronto', alcanza_dias: 1, cantidad_sugerida: 20, cantidad_sin_reserva: 12, proveedor: { id: 'p2', nombre: 'Bebidas', precio: 2, ultima_compra: null } }),
  linea({ id: 'c', prioridad: 'cubierto', alcanza_dias: 7, cantidad_sugerida: 0, cantidad_sin_reserva: 0 }),
  linea({ id: 'd', prioridad: 'pronto', estado: 'aceptada', cantidad_final: 5 }),
  linea({ id: 'e', prioridad: 'pronto', estado: 'descartada' }),
];

describe('leerCantidad', () => {
  it('acepta coma o punto y rechaza lo que no es un número', () => {
    expect(leerCantidad('12,5')).toBe(12.5);
    expect(leerCantidad('0')).toBe(0);
    for (const malo of ['', ' ', '-1', 'abc', '1e999']) expect(leerCantidad(malo)).toBeNull();
  });
});

describe('selección de la compra', () => {
  beforeEach(() => window.sessionStorage.clear());

  it('de partida elige los urgentes que tienen algo que comprar, o todos al llegar directo a preparar', () => {
    expect(seleccionInicial(LINEAS, 'urgentes').elegidas).toEqual(['a']);
    expect(seleccionInicial(LINEAS, 'todas').elegidas).toEqual(['a', 'b']);
  });

  it('entran en la compra lo elegido y lo ya aceptado; no lo descartado ni lo sin elegir', () => {
    const sel = { elegidas: ['a'], cantidades: {}, descartadas: [], conReserva: true };
    expect(lineasEnCompra(LINEAS, sel).map((l) => l.id)).toEqual(['a', 'd']);
    expect(lineasEnCompra(LINEAS, { ...sel, descartadas: ['a'] }).map((l) => l.id)).toEqual(['d']);
  });

  it('un insumo sin proveedor no cuenta como proveedor', () => {
    const lineas = [linea({ id: 'a' }), linea({ id: 'z', proveedor: null, cantidad_sugerida: 10 })];
    const sel = { elegidas: ['a', 'z'], cantidades: {}, descartadas: [], conReserva: true };
    expect(resumirCompra(lineas, sel)).toMatchObject({ insumos: 2, proveedores: 1 });
  });

  it('suma lo elegido con las cantidades escritas, cuenta lo cambiado y detecta lo inválido', () => {
    const sel = { elegidas: ['a', 'b'], cantidades: { a: '30' }, descartadas: [], conReserva: true };
    // a: 30 × 10, b: 20 × 2, d: 5 × 10 (ya aceptada)
    expect(resumirCompra(LINEAS, sel)).toEqual({ insumos: 3, proveedores: 2, costo: 390, cambiadas: 1, invalidas: 0 });
    expect(resumirCompra(LINEAS, { ...sel, cantidades: { a: 'abc' } }).invalidas).toBe(1);
    expect(cantidadElegida(LINEAS[0], { ...sel, cantidades: { a: 'abc' } })).toBeNull();
  });

  it('solo hay trabajo que perder si algo cambió respecto de la selección inicial', () => {
    const base = seleccionInicial(LINEAS, 'urgentes');
    expect(haTrabajado(LINEAS, base)).toBe(false);
    expect(haTrabajado(LINEAS, { ...base, elegidas: ['a', 'b'] })).toBe(true);
    expect(haTrabajado(LINEAS, { ...base, cantidades: { a: '3' } })).toBe(true);
    expect(haTrabajado(LINEAS, { ...base, descartadas: ['b'] })).toBe(true);
  });

  it('se guarda por semana calculada y no se rompe con datos ajenos', () => {
    const sel = { elegidas: ['a'], cantidades: { a: '3' }, descartadas: ['b'], conReserva: false };
    guardarSeleccion('2026-12-18', sel);
    expect(leerSeleccionGuardada('2026-12-18')).toEqual(sel);
    expect(leerSeleccionGuardada('otra')).toBeNull();
    window.sessionStorage.setItem('rc.seleccion-compra.mala', '{"elegidas":1}');
    expect(leerSeleccionGuardada('mala')).toBeNull();
  });

  it('una selección guardada antes de existir el interruptor sigue con la reserva incluida', () => {
    window.sessionStorage.setItem('rc.seleccion-compra.vieja', '{"elegidas":["a"],"cantidades":{},"descartadas":[]}');
    expect(leerSeleccionGuardada('vieja')?.conReserva).toBe(true);
  });
});

describe('sin reserva de seguridad', () => {
  const sin = { elegidas: ['a', 'b', 'c'], cantidades: {}, descartadas: [], conReserva: false };

  it('usa lo que el servidor calcula sin reserva y recalcula el costo', () => {
    // a: 30 × 10, b: 12 × 2, d: 5 × 10 (ya aceptada, no cambia)
    expect(resumirCompra(LINEAS, sin)).toMatchObject({ insumos: 3, costo: 374, cambiadas: 0 });
    expect(cantidadElegida(LINEAS[0], sin)).toBe(30);
    expect(cantidadElegida(LINEAS[3], sin)).toBe(5);
  });

  it('lo escrito a mano no se pisa y se compara con la sugerencia vigente', () => {
    const escrita = { ...sin, cantidades: { a: '30' } };
    expect(cantidadElegida(LINEAS[0], escrita)).toBe(30);
    expect(fueCambiada(LINEAS[0], escrita)).toBe(false);
    expect(fueCambiada(LINEAS[0], { ...escrita, conReserva: true })).toBe(true);
  });

  it('un insumo que sin reserva queda en 0 deja de poder elegirse', () => {
    const justo = linea({ id: 'j', cantidad_sugerida: 3, cantidad_sin_reserva: 0 });
    expect(esElegible(justo, true)).toBe(true);
    expect(esElegible(justo, false)).toBe(false);
    expect(lineasEnCompra([justo], { elegidas: ['j'], cantidades: {}, descartadas: [], conReserva: false })).toEqual([]);
  });
});
