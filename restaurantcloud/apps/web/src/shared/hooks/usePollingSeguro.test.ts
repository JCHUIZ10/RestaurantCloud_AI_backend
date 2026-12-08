import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePollingSeguro } from './usePollingSeguro';

/** Promesa que la prueba resuelve o rechaza cuando quiere. */
function diferida<T>() {
  let resolver!: (v: T) => void;
  let rechazar!: (e: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

function fijarVisibilidad(estado: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => estado });
  document.dispatchEvent(new Event('visibilitychange'));
}

/** Deja correr las promesas pendientes sin avanzar el reloj. */
const vaciarPromesas = () => act(async () => {});

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('usePollingSeguro', () => {
  it('consulta cada intervalo y aplica la respuesta', async () => {
    const consultar = vi.fn().mockResolvedValue('datos');
    const aplicar = vi.fn();
    renderHook(() => usePollingSeguro(consultar, aplicar, { intervaloMs: 1000 }));

    expect(consultar).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(aplicar).toHaveBeenCalledWith('datos');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('no solapa consultas mientras una sigue en curso', async () => {
    const pendiente = diferida<string>();
    const consultar = vi.fn().mockReturnValueOnce(pendiente.promesa).mockResolvedValue('después');
    renderHook(() => usePollingSeguro(consultar, vi.fn(), { intervaloMs: 1000 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(consultar).toHaveBeenCalledTimes(1);

    await act(async () => {
      pendiente.resolver('lenta');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('descarta la respuesta de una consulta iniciada antes de invalidar()', async () => {
    const pendiente = diferida<string>();
    const consultar = vi.fn().mockReturnValueOnce(pendiente.promesa).mockResolvedValue('nueva');
    const aplicar = vi.fn();
    const { result } = renderHook(() => usePollingSeguro(consultar, aplicar, { intervaloMs: 1000 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    act(() => result.current.invalidar());
    await act(async () => {
      pendiente.resolver('vieja');
    });
    expect(aplicar).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(aplicar).toHaveBeenCalledWith('nueva');
  });

  it('se pausa con la pestaña oculta y consulta enseguida al volver', async () => {
    const consultar = vi.fn().mockResolvedValue('datos');
    renderHook(() => usePollingSeguro(consultar, vi.fn(), { intervaloMs: 1000 }));

    act(() => fijarVisibilidad('hidden'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(consultar).not.toHaveBeenCalled();

    act(() => fijarVisibilidad('visible'));
    await vaciarPromesas();
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('marca sinConexion tras 3 fallos seguidos y lo limpia con el primer éxito', async () => {
    const consultar = vi
      .fn()
      .mockRejectedValueOnce(new Error('red'))
      .mockRejectedValueOnce(new Error('red'))
      .mockRejectedValueOnce(new Error('red'))
      .mockResolvedValue('ok');
    const { result } = renderHook(() => usePollingSeguro(consultar, vi.fn(), { intervaloMs: 1000 }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(result.current.sinConexion).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.sinConexion).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.sinConexion).toBe(false);
  });

  it('no consulta mientras activo es false', async () => {
    const consultar = vi.fn().mockResolvedValue('datos');
    const { result } = renderHook(() => usePollingSeguro(consultar, vi.fn(), { intervaloMs: 1000, activo: false }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(consultar).not.toHaveBeenCalled();
    expect(result.current.sinConexion).toBe(false);
  });

  it('refrescar() consulta sin esperar al intervalo', async () => {
    const consultar = vi.fn().mockResolvedValue('datos');
    const aplicar = vi.fn();
    const { result } = renderHook(() => usePollingSeguro(consultar, aplicar, { intervaloMs: 1000 }));

    act(() => result.current.refrescar());
    await vaciarPromesas();
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(aplicar).toHaveBeenCalledWith('datos');
  });
});
