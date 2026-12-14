import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiPost } from './client';
import { realSaasTenantsService } from './realSaasTenantsService';

vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  apiPost: vi.fn().mockResolvedValue({ exito: true, datos: { estado: 'suspendida' } }),
}));

describe('reactivarEmpresa', () => {
  it('envía la nota de auditoría a la ruta de reactivación', async () => {
    await realSaasTenantsService.reactivarEmpresa('e1', 'Se aclaró el caso con el titular.');

    expect(apiPost).toHaveBeenCalledWith('/saas/tenants/e1/reactivar', { nota: 'Se aclaró el caso con el titular.' });
  });
});

describe('suspenderEmpresaPreventiva', () => {
  beforeEach(() => vi.mocked(apiPost).mockClear());

  it('envía el motivo recortado a 100 caracteres y el texto completo como detalle', async () => {
    const texto = 'Riesgo de fraude. '.repeat(10);

    await realSaasTenantsService.suspenderEmpresaPreventiva('e1', texto);

    expect(apiPost).toHaveBeenCalledWith('/saas/tenants/e1/suspender', {
      motivo: texto.slice(0, 100),
      detalle: texto,
    });
  });
});
