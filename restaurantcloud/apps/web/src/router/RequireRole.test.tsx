import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useCerrarSesion } from '@/shared/hooks/useCerrarSesion';
import { ROUTES } from './routes.constants';
import { ROLES_AREA } from './accesoPorRol';
import { RequireRole } from './RequireRole';

vi.mock('@/services/serviceAdapter', () => ({ IS_REAL_API: true }));
vi.mock('@/services/api/realApiServices', () => ({
  realAuthService: { logout: vi.fn().mockResolvedValue(undefined) },
}));

const BotonSalir = () => {
  const cerrarSesion = useCerrarSesion();
  return <button onClick={() => void cerrarSesion()}>Salir</button>;
};

const montar = () => {
  const router = createMemoryRouter(
    [
      { path: ROUTES.LOGIN, element: <p>Login</p> },
      {
        path: ROUTES.ADMIN_PLANO_MESAS,
        element: (
          <RequireRole roles={ROLES_AREA.ADMIN}>
            <BotonSalir />
          </RequireRole>
        ),
      },
    ],
    { initialEntries: [ROUTES.ADMIN_PLANO_MESAS] }
  );
  render(<RouterProvider router={router} />);
  return router;
};

const administrador = { id: 'u1', nombre: 'Luis', rol: 'admin_local', local: { id: 's1', nombre: 'Centro' } } as never;

describe('RequireRole', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('tras un cierre manual no deja la ruta para el siguiente usuario', async () => {
    useAuthStore.getState().setUsuario(administrador, 'token');
    const router = montar();

    // Clic nativo y sin `act`: agrupar las actualizaciones ocultaría el orden en que las aplica el navegador
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    screen.getByRole('button', { name: 'Salir' }).click();

    await screen.findByText('Login');
    await waitFor(() => expect(router.state.navigation.state).toBe('idle'));
    expect(router.state.location.pathname).toBe(ROUTES.LOGIN);
    expect(router.state.location.search).toBe('');
  });
});
