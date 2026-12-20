import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    expect(screen.getAllByText(/Este comprobante es válido/).length).toBeGreaterThan(0);

    await avanzar(15_000);
    expect(api.apiGet).toHaveBeenCalledTimes(1);
  });
});

describe('ComprobanteDigitalPage: código no encontrado', () => {
  beforeEach(() => {
    api.apiGet.mockReset();
  });

  function montarEn(ruta: string) {
    return render(
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/c/:token" element={<ComprobanteDigitalPage />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it('con un 404 explica que no hay comprobante con ese código, sin hablar de error', async () => {
    api.apiGet.mockRejectedValue({ response: { status: 404 } });
    montarEn('/c/00000000-0000-4000-8000-000000000000');

    expect(await screen.findByText(/No encontramos un comprobante con ese código/i)).toBeTruthy();
    expect(screen.queryByText(/Ocurrió un error/i)).toBeNull();
  });

  it('con una falla distinta de 404 avisa que ocurrió un error', async () => {
    api.apiGet.mockRejectedValue({ response: { status: 500 } });
    montarEn(`/c/${TOKEN}`);

    expect(await screen.findByText(/Ocurrió un error al cargar el comprobante/i)).toBeTruthy();
  });

  it('al pegar el enlace completo consulta solo el código', async () => {
    api.apiGet.mockRejectedValueOnce({ response: { status: 404 } });
    api.apiGet.mockResolvedValue(comprobanteCon(disponible));
    montarEn('/c/abc');

    const campo = await screen.findByLabelText('Código del comprobante');
    fireEvent.change(campo, { target: { value: `https://app.restaurante.pe/c/${TOKEN}` } });
    fireEvent.click(screen.getByRole('button', { name: /consultar comprobante/i }));

    await waitFor(() => expect(api.apiGet).toHaveBeenLastCalledWith(`/public/comprobantes/${TOKEN}`));
  });

  it('si escriben la serie y el número de la boleta explica qué código se necesita y no consulta', async () => {
    api.apiGet.mockRejectedValue({ response: { status: 404 } });
    montarEn('/c/abc');
    await screen.findByLabelText('Código del comprobante');
    api.apiGet.mockClear();

    fireEvent.change(screen.getByLabelText('Código del comprobante'), { target: { value: 'B001-18' } });
    expect(screen.getByText(/parece el número de tu boleta/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /consultar comprobante/i }));
    await act(async () => {});
    expect(api.apiGet).not.toHaveBeenCalled();
  });

  it('con el campo vacío pide escribir o pegar el código', async () => {
    api.apiGet.mockRejectedValue({ response: { status: 404 } });
    montarEn('/c/abc');
    await screen.findByLabelText('Código del comprobante');

    fireEvent.click(screen.getByRole('button', { name: /consultar comprobante/i }));

    expect(await screen.findByText(/Escribe o pega el código/i)).toBeTruthy();
  });
});
