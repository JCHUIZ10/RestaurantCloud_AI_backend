import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from './routes.constants';
import { RequireSede } from './RequireSede';

const entrarEnAdmin = (usuario: object) => {
  useAuthStore.setState({ usuario: usuario as never });
  render(
    <MemoryRouter initialEntries={[ROUTES.ADMIN_PLANO_MESAS]}>
      <Routes>
        <Route path={ROUTES.PROPIETARIO_SEDES} element={<p>Mis sedes</p>} />
        <Route
          path={ROUTES.ADMIN_PLANO_MESAS}
          element={
            <RequireSede>
              <p>Plano de la sede</p>
            </RequireSede>
          }
        />
      </Routes>
    </MemoryRouter>
  );
};

describe('RequireSede', () => {
  afterEach(cleanup);

  it('manda a elegir sede al propietario que no eligió ninguna', () => {
    entrarEnAdmin({ rol: 'propietario' });

    expect(screen.getByText('Mis sedes')).toBeTruthy();
  });

  it.each([
    ['el propietario con sede elegida', { rol: 'propietario', local: { id: 's1', nombre: 'Centro' } }],
    ['el administrador de sede', { rol: 'admin_local', local: { id: 's1', nombre: 'Centro' } }],
  ])('deja pasar a %s', (_caso, usuario) => {
    entrarEnAdmin(usuario);

    expect(screen.getByText('Plano de la sede')).toBeTruthy();
  });
});
