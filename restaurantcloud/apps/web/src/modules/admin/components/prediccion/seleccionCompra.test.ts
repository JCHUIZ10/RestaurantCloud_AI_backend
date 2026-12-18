import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaReposicionDTO } from '@/types/prediccion';
import { cantidadElegida, guardarSeleccion, haTrabajado, leerSeleccionGuardada, lineasEnCompra, resumirCompra, seleccionInicial } from './seleccionCompra';
import { leerCantidad } from './utilidades';

function linea(c: Partial<LineaReposicionDTO>): LineaReposicionDTO {
  return {
    id: 'x', insumo_id: 'ix', insumo: 'Insumo', unidad_medida: 'kg', prioridad: 'urgente', motivo: 'consumo', alcanza_dias: 0,
    consumo_previsto: 40, margen_seguridad: 10, stock_al_calcular: 10, stock_minimo: 5, cantidad_sugerida: 40, estado: 'pendiente',
    cantidad_final: null, decidido_en: null, costo_estimado: 0,
    proveedor: { id: 'p1', nombre: 'Mercado', precio: 10, ultima_compra: null },
    ...c,
  };
}

const LINEAS = [
  linea({ id: 'a', prioridad: 'urgente' }),
  linea({ id: 'b', prioridad: 'pronto', alcanza_dias: 1, cantidad_sugerida: 20, proveedor: { id: 'p2', nombre: 'Bebidas', precio: 2, ultima_compra: null } }),
  linea({ id: 'c', prioridad: 'cubierto', alcanza_dias: 7, cantidad_sugerida: 0 }),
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
    const sel = { elegidas: ['a'], cantidades: {}, descartadas: [] };
    expect(lineasEnCompra(LINEAS, sel).map((l) => l.id)).toEqual(['a', 'd']);
    expect(lineasEnCompra(LINEAS, { ...sel, descartadas: ['a'] }).map((l) => l.id)).toEqual(['d']);
  });

  it('suma lo elegido con las cantidades escritas, cuenta lo cambiado y detecta lo inválido', () => {
    const sel = { elegidas: ['a', 'b'], cantidades: { a: '30' }, descartadas: [] };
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
    const sel = { elegidas: ['a'], cantidades: { a: '3' }, descartadas: ['b'] };
    guardarSeleccion('2026-12-18', sel);
    expect(leerSeleccionGuardada('2026-12-18')).toEqual(sel);
    expect(leerSeleccionGuardada('otra')).toBeNull();
    window.sessionStorage.setItem('rc.seleccion-compra.mala', '{"elegidas":1}');
    expect(leerSeleccionGuardada('mala')).toBeNull();
  });
});
