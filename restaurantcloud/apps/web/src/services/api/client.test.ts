import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, apiGet, apiPost, ocultarDatosSensibles } from './client';
import { hoyServidorStr, reiniciarMarcaServidor } from '@/shared/utils/fechaServidor';
import { useAuthStore } from '@/stores/authStore';
import { CLAVES_SESION, sedeElegida } from '@/shared/utils/sesionLocal';

const usuario = { id: 'u1', nombre: 'Ana', rol: 'propietario' };

interface Respuesta {
  status: number;
  data?: unknown;
}

/** `Authorization` con que salió cada petición (axios reutiliza el config al reintentar, por eso se copia) */
let autorizaciones: string[] = [];
/** `X-Local-Id` con que salió cada petición */
let sedesEnviadas: (string | null)[] = [];
/** Última petición que llegó al adaptador */
let ultima: InternalAxiosRequestConfig | null = null;
let refreshes = 0;
/** Lo que responde `/auth/refresh` en cada prueba */
let respuestaRefresh: Respuesta;
let assign: ReturnType<typeof vi.fn>;

const cabecera = (config: InternalAxiosRequestConfig, nombre: string) => config.headers.get(nombre);

function iniciarSesion(): void {
  localStorage.setItem(CLAVES_SESION.TOKEN, 'token-viejo');
  localStorage.setItem(CLAVES_SESION.REFRESH_TOKEN, 'refresh-1');
  localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify(usuario));
  localStorage.setItem(CLAVES_SESION.LOCAL_ACTIVO, 'sede-1');
  useAuthStore.setState({ usuario: usuario as never, token: 'token-viejo', autenticado: true });
}

beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ usuario: null, token: null, autenticado: false });
  autorizaciones = [];
  sedesEnviadas = [];
  ultima = null;
  refreshes = 0;
  respuestaRefresh = { status: 200, data: { exito: true, datos: { token: 'token-nuevo', refresh_token: 'refresh-1' } } };
  assign = vi.fn();
  vi.stubGlobal('location', { ...window.location, pathname: '/propietario/dashboard', assign });

  // Sin red: el refresh responde `respuestaRefresh`; el resto acepta solo el token nuevo
  apiClient.defaults.adapter = async (config) => {
    ultima = config;
    if (!config.url?.endsWith('/auth/refresh')) {
      autorizaciones.push(String(cabecera(config, 'Authorization')));
      sedesEnviadas.push((cabecera(config, 'X-Local-Id') as string | undefined) ?? null);
    }
    let siguiente: Respuesta;
    if (config.url?.endsWith('/auth/refresh')) {
      refreshes += 1;
      // Deja pasar un turno para que las demás peticiones lleguen mientras la renovación sigue en curso
      await new Promise((resolver) => setTimeout(resolver, 0));
      siguiente = respuestaRefresh;
    } else if (cabecera(config, 'Authorization') === 'Bearer token-nuevo') {
      siguiente = { status: 200, data: { exito: true, datos: { url: config.url } } };
    } else {
      siguiente = { status: 401, data: { exito: false, errores: [{ codigo: 'NO_AUTENTICADO' }] } };
    }
    const respuesta = { status: siguiente.status, data: siguiente.data, headers: {}, statusText: '', config } as AxiosResponse;
    if (siguiente.status >= 400) throw new AxiosError('falló', 'ERR_BAD_REQUEST', config, null, respuesta);
    return respuesta;
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function expectSesionCerrada(): void {
  Object.values(CLAVES_SESION).forEach((clave) => expect(localStorage.getItem(clave)).toBeNull());
  expect(useAuthStore.getState()).toMatchObject({ usuario: null, token: null, autenticado: false });
}

describe('apiClient: renovación de sesión', () => {
  it('varios 401 a la vez comparten un solo refresh y todos se reintentan con el token nuevo', async () => {
    iniciarSesion();

    const respuestas = await Promise.all([apiGet('/propietario/a'), apiGet('/propietario/b'), apiGet('/propietario/c')]);

    expect(refreshes).toBe(1);
    expect(respuestas.map((r) => r.exito)).toEqual([true, true, true]);
    expect(autorizaciones.filter((a) => a === 'Bearer token-viejo')).toHaveLength(3);
    expect(autorizaciones.filter((a) => a === 'Bearer token-nuevo')).toHaveLength(3);
    expect(localStorage.getItem(CLAVES_SESION.TOKEN)).toBe('token-nuevo');
    expect(useAuthStore.getState()).toMatchObject({ token: 'token-nuevo', autenticado: true });
  });

  it('una petición que salió con el token viejo y vuelve después del refresh se reintenta sin otro refresh', async () => {
    iniciarSesion();
    await apiGet('/propietario/a');
    expect(refreshes).toBe(1);

    const respuesta = await apiGet('/propietario/b', undefined, { headers: { Authorization: 'Bearer token-viejo' } });

    expect(respuesta.exito).toBe(true);
    expect(refreshes).toBe(1);
  });

  it('si el refresh responde 401 cierra la sesión por completo y lleva al login', async () => {
    iniciarSesion();
    respuestaRefresh = { status: 401, data: { exito: false, errores: [{ codigo: 'REFRESH_TOKEN_INVALIDO' }] } };

    await expect(apiGet('/propietario/a')).rejects.toMatchObject({ response: { status: 401 } });

    expectSesionCerrada();
    expect(assign).toHaveBeenCalledWith('/login');
  });

  it('si el refresh responde 200 sin éxito también cierra la sesión', async () => {
    iniciarSesion();
    respuestaRefresh = { status: 200, data: { exito: false, datos: null } };

    await expect(apiGet('/propietario/a')).rejects.toMatchObject({ response: { status: 401 } });

    expectSesionCerrada();
    expect(assign).toHaveBeenCalledWith('/login');
  });

  it('sin refresh token cierra la sesión sin llamar al backend', async () => {
    iniciarSesion();
    localStorage.removeItem(CLAVES_SESION.REFRESH_TOKEN);

    await expect(apiGet('/propietario/a')).rejects.toMatchObject({ response: { status: 401 } });

    expect(refreshes).toBe(0);
    expectSesionCerrada();
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it('varios 401 con el refresh vencido redirigen una sola vez', async () => {
    iniciarSesion();
    respuestaRefresh = { status: 401 };

    const resultados = await Promise.allSettled([apiGet('/propietario/a'), apiGet('/propietario/b'), apiGet('/propietario/c')]);

    expect(resultados.every((r) => r.status === 'rejected')).toBe(true);
    expect(refreshes).toBe(1);
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it.each(['/auth/login', '/auth/logout'])('un 401 en %s no intenta renovar ni redirige', async (ruta) => {
    iniciarSesion();

    await expect(apiPost(ruta)).rejects.toMatchObject({ response: { status: 401 } });

    expect(refreshes).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLAVES_SESION.TOKEN)).toBe('token-viejo');
  });

  it('un 401 sin sesión iniciada no renueva ni redirige', async () => {
    await expect(apiGet('/propietario/a')).rejects.toMatchObject({ response: { status: 401 } });

    expect(refreshes).toBe(0);
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('apiClient: sede elegida (X-Local-Id)', () => {
  /** Sesión con un token que el adaptador acepta, para que la petición no pase por la renovación */
  function sesionVigente(rol: string): void {
    localStorage.setItem(CLAVES_SESION.TOKEN, 'token-nuevo');
    localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify({ ...usuario, rol }));
    localStorage.setItem(CLAVES_SESION.LOCAL_ACTIVO, 'sede-1');
  }

  it('el propietario manda la sede que eligió', async () => {
    sesionVigente('propietario');

    await apiGet('/propietario/a');

    expect(sedesEnviadas).toEqual(['sede-1']);
  });

  it('quien tiene sede fija no manda la sede que quedó guardada de otra cuenta', async () => {
    sesionVigente('admin_local');

    await apiGet('/admin/a');

    expect(sedesEnviadas).toEqual([null]);
  });

  it('un X-Local-Id explícito de la petición manda sobre la sede guardada', async () => {
    sesionVigente('propietario');

    await apiPost('/admin/pronosticos', {}, { headers: { 'X-Local-Id': 'sede-2' } });

    expect(sedesEnviadas).toEqual(['sede-2']);
  });

  it('con los datos de sesión ilegibles no se manda sede', () => {
    localStorage.setItem(CLAVES_SESION.USUARIO, '{no es json');
    localStorage.setItem(CLAVES_SESION.LOCAL_ACTIVO, 'sede-1');

    expect(sedeElegida()).toBeNull();
  });
});

describe('apiClient: configuración', () => {
  beforeEach(() => {
    localStorage.setItem(CLAVES_SESION.TOKEN, 'token-nuevo');
  });

  it('un objeto se envía como JSON', async () => {
    await apiPost('/admin/a', { nombre: 'Lomo' });

    expect(ultima?.headers.getContentType()).toMatch(/application\/json/);
    expect(ultima?.data).toBe(JSON.stringify({ nombre: 'Lomo' }));
  });

  it('un FormData llega tal cual, sin convertirse a JSON', async () => {
    const formulario = new FormData();
    formulario.append('foto', new File(['x'], 'plato.jpg', { type: 'image/jpeg' }));

    await apiPost('/admin/productos/p1/foto', formulario);

    expect(ultima?.data).toBe(formulario);
    expect(String(ultima?.headers.getContentType() ?? '')).not.toMatch(/application\/json/);
  });

  it('no envía cookies: la sesión va solo en Authorization', async () => {
    await apiGet('/admin/a');

    expect(ultima?.withCredentials).toBeFalsy();
    expect(cabecera(ultima!, 'Authorization')).toBe('Bearer token-nuevo');
  });
});

describe('apiClient: marca del servidor y log', () => {
  it('registra la fecha del servidor también cuando la respuesta es un error', async () => {
    reiniciarMarcaServidor();
    apiClient.defaults.adapter = async (config) => {
      const respuesta = { status: 422, data: { exito: false, meta: { timestamp: '2030-01-15T23:30:00-05:00' } }, headers: {}, statusText: '', config } as AxiosResponse;
      throw new AxiosError('falló', 'ERR_BAD_REQUEST', config, null, respuesta);
    };
    await expect(apiGet('/propietario/a')).rejects.toBeDefined();

    expect(hoyServidorStr(Date.now())).toBe('2030-01-15');
    reiniciarMarcaServidor();
  });

  it('el log de desarrollo oculta contraseñas, tokens y códigos', () => {
    const cuerpo = {
      correo: 'ana@x.pe',
      password: 'secreta',
      datos: { token: 't', refresh_token: 'r', usuario: { nombre: 'Ana' } },
      pasos: [{ codigo_otp: '123456' }],
    };

    expect(ocultarDatosSensibles(cuerpo)).toEqual({
      correo: 'ana@x.pe',
      password: '***',
      datos: { token: '***', refresh_token: '***', usuario: { nombre: 'Ana' } },
      pasos: [{ codigo_otp: '***' }],
    });
    expect(cuerpo.password).toBe('secreta');
  });
});

describe('authStore.logout', () => {
  it('borra todas las claves de la sesión', () => {
    iniciarSesion();
    Object.values(CLAVES_SESION).forEach((clave) => localStorage.setItem(clave, 'x'));

    useAuthStore.getState().logout();

    expectSesionCerrada();
  });
});
