import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ComprobantePublicoDTO } from '@/types/comprobante';

const api = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock('@/services/api/client', () => api);
vi.mock('@/services/serviceAdapter', () => ({ IS_REAL_API: true }));

import { getComprobantePorToken } from '../services/mockComprobanteService';
import { ComprobanteDigitalPage } from './ComprobanteDigitalPage';

const TOKEN = '11111111-1111-4111-8111-111111111111';

type Documento = NonNullable<ComprobantePublicoDTO['documento_digital']>;

let base: ComprobantePublicoDTO;

// El servicio simulado espera con temporizadores reales: se consulta antes de activar el reloj falso.
beforeAll(async () => {
  base = (await getComprobantePorToken('token-boleta-demo')).datos!;
});

function comprobanteCon(documento: Documento) {
  return { exito: true, datos: { ...base, token: TOKEN, documento_digital: documento } };
}

const generando: Documento = { estado: 'generando', pdf_disponible: false, url_descarga_pdf: null };
const disponible: Documento = { estado: 'disponible', pdf_disponible: true, url_descarga_pdf: 'http://api/pdf' };
const conError: Documento = { estado: 'error', pdf_disponible: false, url_descarga_pdf: null };

function montar() {
  return render(
    <MemoryRouter initialEntries={[`/c/${TOKEN}`]}>
      <Routes>
        <Route path="/c/:token" element={<ComprobanteDigitalPage />} />
      </Routes>
    </MemoryRouter>
  );
}

/** Deja resolver las promesas pendientes y avanza el reloj simulado. */
async function avanzar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('ComprobanteDigitalPage: estado del PDF', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    api.apiGet.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('se actualiza sola cuando el PDF pasa de generando a disponible', async () => {
    api.apiGet
      .mockResolvedValueOnce(comprobanteCon(generando))
      .mockResolvedValue(comprobanteCon(disponible));

    montar();
    await avanzar(0);
    expect(screen.getAllByText('PDF en generación').length).toBeGreaterThan(0);
    expect(api.apiGet).toHaveBeenCalledTimes(1);

    await avanzar(3000);

    expect(api.apiGet).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('PDF en generación')).toBeNull();
    expect(screen.getAllByText(/Descargar (Comprobante )?PDF Oficial/).length).toBeGreaterThan(0);
  });

  it('deja de consultar una vez que el PDF está disponible', async () => {
    api.apiGet.mockResolvedValue(comprobanteCon(disponible));

    montar();
    await avanzar(0);
    await avanzar(15_000);

    expect(api.apiGet).toHaveBeenCalledTimes(1);
  });

  it('avisa que el PDF demora y deja de consultar pasado el tiempo de espera', async () => {
    api.apiGet.mockResolvedValue(comprobanteCon(generando));

    montar();
    await avanzar(0);
    await avanzar(61_000);

    expect(screen.getAllByText(/está tardando más de lo normal/).length).toBeGreaterThan(0);

    const consultas = api.apiGet.mock.calls.length;
    await avanzar(30_000);
    expect(api.apiGet).toHaveBeenCalledTimes(consultas);
  });

  it('con error de generación avisa que el comprobante web es válido y no consulta de nuevo', async () => {
    api.apiGet.mockResolvedValue(comprobanteCon(conError));

    montar();
    await avanzar(0);

    expect(screen.getAllByText('PDF no disponible').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Este comprobante web es válido/).length).toBeGreaterThan(0);

    await avanzar(15_000);
    expect(api.apiGet).toHaveBeenCalledTimes(1);
  });
});
