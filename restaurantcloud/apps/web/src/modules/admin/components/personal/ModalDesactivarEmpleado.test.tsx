import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { EmpleadoResumenDTO, PrecheckDesactivacionDTO } from '@/types/admin';

const servicio = vi.hoisted(() => ({ precheckDesactivarEmpleado: vi.fn() }));

vi.mock('@/services/serviceAdapter', () => ({ adminService: servicio }));

import { ModalDesactivarEmpleado } from './ModalDesactivarEmpleado';

const mozo: EmpleadoResumenDTO = {
  id: 'mozo-1',
  local_id: 'local-1',
  nombre: 'Carlos Huamán',
  correo: 'mozo@aurea.local',
  telefono: '900000103',
  rol: 'mozo',
  estado: 'activo',
  ultimo_login: null,
  created_at: '2026-12-01T10:00:00Z',
  mesas_activas_count: 1,
  tiene_caja_abierta: false,
};

const conMesas: PrecheckDesactivacionDTO = {
  usuario_id: 'mozo-1',
  nombre: 'Carlos Huamán',
  rol: 'mozo',
  mesas_activas_pendientes: [
    { mesa_id: 'm-1', mesa_codigo: 'Mesa 4', piso_nombre: 'Salón', comanda_codigo: '#12', monto_actual: 40, minutos_activa: 15 },
  ],
  caja_abierta_pendiente: null,
  puede_desactivar_directo: false,
  requiere_reasignacion: true,
  mozos_sustitutos: [{ id: 'mozo-2', nombre: 'Ana Ríos', mesas_activas_count: 2 }],
};

function montar(onConfirmar = vi.fn().mockResolvedValue(true)) {
  render(
    <ModalDesactivarEmpleado
      abierto
      onCerrar={vi.fn()}
      empleado={mozo}
      mozosDisponibles={[]}
      onConfirmarDesactivacion={onConfirmar}
    />
  );
  return onConfirmar;
}

describe('ModalDesactivarEmpleado', () => {
  beforeEach(() => servicio.precheckDesactivarEmpleado.mockReset());

  it('propone a los mozos de toda la sede que envía la API y le pasa las mesas al elegido', async () => {
    servicio.precheckDesactivarEmpleado.mockResolvedValue({ exito: true, datos: conMesas });
    const onConfirmar = montar();

    expect(await screen.findByRole('option', { name: /Ana Ríos · 2 mesas/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Pasar mesas y desactivar/ }));

    await vi.waitFor(() =>
      expect(onConfirmar).toHaveBeenCalledWith('mozo-1', 'mozo-2', 'Fin de turno o reestructuración operativa')
    );
  });

  it('si la revisión previa falla, lo informa y no deja desactivar', async () => {
    servicio.precheckDesactivarEmpleado.mockResolvedValue({
      exito: false,
      datos: null,
      errores: [{ codigo: 'ERR_EMPLEADO_NO_ENCONTRADO', mensaje: 'El colaborador no existe en esta sede.' }],
    });
    montar();

    expect((await screen.findByRole('alert')).textContent).toContain('El colaborador no existe en esta sede.');
    expect((screen.getByRole('button', { name: /^Desactivar$/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
