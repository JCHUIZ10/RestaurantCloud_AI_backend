import { describe, expect, it } from 'vitest';
import { codigoDeErrorApi, mensajeDeErrorApi } from './errorApi';

const errorCon = (data: unknown) => ({ response: { data }, message: 'Request failed with status code 422' });

describe('mensajeDeErrorApi', () => {
  it('prefiere el mensaje del contrato propio', () => {
    expect(mensajeDeErrorApi(errorCon({ errores: [{ codigo: 'X', mensaje: 'Del contrato' }], message: 'Otro' }), 'Defecto')).toBe('Del contrato');
  });

  it('usa el primer mensaje de validación de Laravel', () => {
    expect(mensajeDeErrorApi(errorCon({ errors: { correo: ['Correo inválido'] } }), 'Defecto')).toBe('Correo inválido');
  });

  it('acepta un mensaje suelto en `mensaje` o `message`', () => {
    expect(mensajeDeErrorApi(errorCon({ mensaje: 'En español' }), 'Defecto')).toBe('En español');
    expect(mensajeDeErrorApi(errorCon({ message: 'In English' }), 'Defecto')).toBe('In English');
  });

  it('sin cuerpo útil usa el texto de la pantalla, no el mensaje técnico de axios', () => {
    expect(mensajeDeErrorApi({ message: 'Network Error' }, 'Revisa tu conexión')).toBe('Revisa tu conexión');
    expect(mensajeDeErrorApi(errorCon({}), 'Revisa tu conexión')).toBe('Revisa tu conexión');
  });
});

describe('codigoDeErrorApi', () => {
  it('lee el código de negocio de una excepción de axios', () => {
    expect(codigoDeErrorApi(errorCon({ errores: [{ codigo: 'ANULACION_DUPLICADA' }] }))).toBe('ANULACION_DUPLICADA');
    expect(codigoDeErrorApi(new Error('x'))).toBeUndefined();
  });
});
