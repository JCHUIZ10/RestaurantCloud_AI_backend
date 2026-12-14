import { describe, expect, it } from 'vitest';
import { montosSugeridos } from './montosSugeridos';

describe('montosSugeridos', () => {
  it('propone los siguientes montos redondos por encima del total', () => {
    expect(montosSugeridos(214)).toEqual([220, 250, 300]);
    expect(montosSugeridos(42.5)).toEqual([50, 60, 100]);
  });

  it('nunca repite el total exacto', () => {
    expect(montosSugeridos(100)).not.toContain(100);
  });
});
