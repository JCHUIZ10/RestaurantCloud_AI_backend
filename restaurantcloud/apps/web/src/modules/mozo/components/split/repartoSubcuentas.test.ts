import { describe, expect, it } from 'vitest';
import type { ItemParaDividirDTO } from '@/types/mozo';
import {
  crearSubcuenta,
  desglosarUnidades,
  itemsPorRepartir,
  problemaDeSubcuenta,
  recalcularSubcuentas,
} from './repartoSubcuentas';

const item = (id: string, cantidad: number, precio: number, cuenta: string | null = null): ItemParaDividirDTO => ({
  id,
  pedido_item_id: id,
  producto_id: id,
  nombre: id,
  cantidad,
  precio_unitario: precio,
  subtotal: cantidad * precio,
  subcuenta_asignada_id: cuenta,
});

const tresCuentas = () => {
  const a = crearSubcuenta([]);
  const b = crearSubcuenta([a]);
  return [a, b, crearSubcuenta([a, b])];
};

describe('crearSubcuenta', () => {
  it('no repite identificador ni nombre después de eliminar una cuenta intermedia', () => {
    const [a, , c] = tresCuentas();
    const restantes = [a, { ...c, numero_subcuenta: 2 }];

    const nueva = crearSubcuenta(restantes);

    expect(restantes.map((s) => s.id)).not.toContain(nueva.id);
    expect(restantes.map((s) => s.nombre_referencia)).not.toContain(nueva.nombre_referencia);
    expect(nueva.numero_subcuenta).toBe(3);
  });
});

describe('desglosarUnidades', () => {
  it('conserva en su cuenta las líneas de una unidad ya repartidas', () => {
    const cuentas = tresCuentas();
    const items = desglosarUnidades([item('lomo', 1, 38, cuentas[0].id), item('chicha', 2, 8, cuentas[1].id)]);

    const actualizadas = recalcularSubcuentas(cuentas, items);

    expect(actualizadas[0].items.map((i) => i.id)).toEqual(['lomo']);
    expect(actualizadas[0].subtotal_bruto).toBe(38);
    expect(actualizadas[1].items).toEqual([]);
    expect(itemsPorRepartir(items, cuentas).map((i) => i.id)).toEqual(['chicha-u1', 'chicha-u2']);
  });
});

describe('problemaDeSubcuenta', () => {
  const [base] = tresCuentas();
  const cuenta = { ...base, items: [item('lomo', 1, 38)], total_neto: 38 };

  it('da por lista una boleta a consumidor final con importe', () => {
    expect(problemaDeSubcuenta(cuenta, null)).toBeNull();
  });

  it('señala lo que falta según el comprobante y el medio de pago', () => {
    const factura = { ...cuenta, tipo_comprobante: 'factura' as const, documento_cliente: '' };

    expect(problemaDeSubcuenta(factura, null)?.etiqueta).toBe('Falta RUC');
    expect(problemaDeSubcuenta({ ...cuenta, medio_pago: 'billetera_digital' }, null)?.etiqueta).toBe('Verificar pago');
    expect(problemaDeSubcuenta({ ...cuenta, medio_pago: 'tarjeta' }, ['efectivo'])?.etiqueta).toBe('Cambiar pago');
  });
});
