import { beforeEach, describe, expect, it } from 'vitest';
import { CLAVES_SESION, guardarTokens, limpiarSesionLocal, rolGuardado, tokenDeSesion } from './sesionLocal';

beforeEach(() => {
  localStorage.clear();
});

describe('sesionLocal', () => {
  it('guardarTokens guarda el token y el refresh token', () => {
    guardarTokens('t1', 'r1');

    expect(tokenDeSesion()).toBe('t1');
    expect(localStorage.getItem(CLAVES_SESION.REFRESH_TOKEN)).toBe('r1');
  });

  it('sin refresh token nuevo conserva el que había', () => {
    guardarTokens('t1', 'r1');

    guardarTokens('t2');

    expect(tokenDeSesion()).toBe('t2');
    expect(localStorage.getItem(CLAVES_SESION.REFRESH_TOKEN)).toBe('r1');
  });

  it('rolGuardado lee el rol del usuario y tolera datos ilegibles', () => {
    localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify({ rol: 'mozo' }));
    expect(rolGuardado()).toBe('mozo');

    localStorage.setItem(CLAVES_SESION.USUARIO, '{roto');
    expect(rolGuardado()).toBeNull();
  });

  it('limpiarSesionLocal borra también las claves que dejaron versiones anteriores', () => {
    ['usuario_rol', 'usuario_id', 'usuario_nombre', 'active_local_nombre'].forEach((clave) => localStorage.setItem(clave, 'x'));
    guardarTokens('t1', 'r1');
    localStorage.setItem('preferencia_ajena', 'se queda');

    limpiarSesionLocal();

    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem('preferencia_ajena')).toBe('se queda');
  });
});
