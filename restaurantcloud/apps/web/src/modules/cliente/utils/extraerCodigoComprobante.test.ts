import { describe, expect, it } from 'vitest';
import { extraerCodigoComprobante } from './extraerCodigoComprobante';

const CODIGO = '4a08fba5-485e-4f15-84a8-d821dc91d497';

describe('extraerCodigoComprobante', () => {
  it('devuelve el código tal cual cuando se escribe solo', () => {
    expect(extraerCodigoComprobante(`  ${CODIGO} `)).toBe(CODIGO);
  });

  it('extrae el código de un enlace completo, con o sin datos extra', () => {
    expect(extraerCodigoComprobante(`https://app.restaurante.pe/c/${CODIGO}`)).toBe(CODIGO);
    expect(extraerCodigoComprobante(`http://localhost:5173/c/${CODIGO}/?utm=qr`)).toBe(CODIGO);
  });

  it('normaliza a minúsculas el código pegado en mayúsculas', () => {
    expect(extraerCodigoComprobante(CODIGO.toUpperCase())).toBe(CODIGO);
  });

  it('con un texto que no es un código toma el último tramo sin romper la ruta', () => {
    expect(extraerCodigoComprobante('https://sitio/c/abc')).toBe('abc');
    expect(extraerCodigoComprobante('B001-0012894')).toBe('B001-0012894');
    expect(extraerCodigoComprobante('   ')).toBe('');
  });
});
