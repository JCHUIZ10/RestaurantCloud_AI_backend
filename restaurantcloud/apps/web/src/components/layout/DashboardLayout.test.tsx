import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from '@/router/routes.constants';
import { DashboardLayout } from './DashboardLayout';

vi.mock('@/services/serviceAdapter', async (original) => ({
  ...(await original<typeof import('@/services/serviceAdapter')>()),
  IS_REAL_API: false,
}));

const montar = (rol: 'admin_local' | 'propietario') => {
  useAuthStore.setState({
    usuario: { nombre: 'Rosa Díaz', rol, local: { id: '1', nombre: 'Sede Centro' } } as never,
  });
  render(
    <MemoryRouter initialEntries={[ROUTES.ADMIN_PLANO_MESAS]}>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="*" element={null} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
  return userEvent.setup();
};

describe('DashboardLayout', () => {
  beforeEach(() => {
    localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });
  afterEach(cleanup);

  it('despliega solo el grupo de la página actual y permite abrir otro', async () => {
    const usuario = montar('admin_local');

    expect(screen.getByRole('link', { name: 'Plano de mesas' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Proveedores' })).toBeNull();

    await usuario.click(screen.getByRole('button', { name: 'Inventario' }));
    expect(screen.getByRole('link', { name: 'Proveedores' })).toBeTruthy();
  });

  it('recuerda el menú contraído y abre los enlaces del grupo', async () => {
    const usuario = montar('admin_local');

    await usuario.click(screen.getByRole('button', { name: 'Contraer menú' }));
    expect(localStorage.getItem('menu_contraido')).toBe('1');

    await usuario.click(screen.getByRole('button', { name: 'Carta' }));
    expect(screen.getByRole('link', { name: 'Productos y recetas' })).toBeTruthy();

    await usuario.keyboard('{Escape}');
    expect(screen.queryByRole('link', { name: 'Productos y recetas' })).toBeNull();
  });

  it('ofrece al propietario volver a sus sedes y lo identifica', () => {
    montar('propietario');

    expect(screen.getByRole('link', { name: 'Volver a mis sedes' })).toBeTruthy();
    expect(screen.getByText('Propietario · supervisando')).toBeTruthy();
  });

  it('busca una sección sin tildes con Ctrl K', async () => {
    const usuario = montar('admin_local');

    await usuario.keyboard('{Control>}k{/Control}');
    await usuario.type(screen.getByLabelText('Nombre de la sección'), 'metodos');

    expect(screen.getByRole('button', { name: /Métodos de pago/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Proveedores/ })).toBeNull();
  });
});
