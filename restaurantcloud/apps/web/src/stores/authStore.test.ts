import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from './authStore';
import { CLAVES_SESION, sedeElegida, tokenDeSesion } from '@/shared/utils/sesionLocal';
import type { UsuarioSesionDTO } from '@/types/auth';

const propietario = { id: 'u1', nombre: 'Ana', correo: 'ana@x.pe', rol: 'propietario' } as UsuarioSesionDTO;

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ usuario: null, autenticado: false });
});

describe('authStore', () => {
  it('setUsuario con token guarda la sesión; sin token conserva la que había', () => {
    useAuthStore.getState().setUsuario(propietario, 't1');
    expect(tokenDeSesion()).toBe('t1');

    useAuthStore.getState().setUsuario({ ...propietario, nombre: 'Ana María' });

    expect(tokenDeSesion()).toBe('t1');
    expect(useAuthStore.getState()).toMatchObject({ usuario: { nombre: 'Ana María' }, autenticado: true });
  });

  it('entrarASede cambia a la vez la sede de la pantalla y la de las peticiones', () => {
    useAuthStore.getState().setUsuario(propietario, 't1');

    useAuthStore.getState().entrarASede({ id: 'sede-2', nombre: 'Miraflores' });

    expect(useAuthStore.getState().usuario?.local).toEqual({ id: 'sede-2', nombre: 'Miraflores' });
    expect(JSON.parse(localStorage.getItem(CLAVES_SESION.USUARIO)!).local).toEqual({ id: 'sede-2', nombre: 'Miraflores' });
    expect(sedeElegida()).toBe('sede-2');
  });

  it('una sesión nueva no hereda la sede elegida en la anterior', () => {
    useAuthStore.getState().setUsuario(propietario, 't1');
    useAuthStore.getState().entrarASede({ id: 'sede-2', nombre: 'Miraflores' });

    useAuthStore.getState().setUsuario(propietario, 't2');

    expect(sedeElegida()).toBeNull();
  });

  it('el store no expone el token: su única fuente es localStorage', () => {
    useAuthStore.getState().setUsuario(propietario, 't1');

    expect(useAuthStore.getState()).not.toHaveProperty('token');
  });
});
