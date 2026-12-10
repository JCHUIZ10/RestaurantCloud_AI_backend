import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types/api';
import { registrarMarcaServidor } from '@/shared/utils/fechaServidor';
import { CLAVES_SESION, sedeElegida } from '@/shared/utils/sesionLocal';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from '@/router/routes.constants';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  // Prevenir duplicación si la URL ya contiene el prefijo baseURL (/api/v1/)
  if (config.url && config.url.startsWith('/api/v1/')) {
    config.url = config.url.replace(/^\/api\/v1/, '');
  }
  const token = localStorage.getItem('auth_token');
  if (token && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Un X-Local-Id explícito de la petición manda sobre la sede guardada
  const sede = sedeElegida();
  if (sede && config.headers && !config.headers['X-Local-Id']) {
    config.headers['X-Local-Id'] = sede;
  }

  // Log en desarrollo
  if (import.meta.env.DEV) {
    console.log(`🚀 [API] ${config.method?.toUpperCase()} ${config.url}`, {
      params: config.params,
      data: config.data,
    });
  }

  return config;
});

const RUTA_SUSCRIPCION = '/propietario/suscripcion';

/**
 * Empresa suspendida por falta de pago: el propietario solo conserva "Mi suscripción",
 * donde puede actualizar la tarjeta y regularizar. Cualquier otra pantalla lo lleva allí.
 */
function redirigirSiEmpresaSuspendida(error: { response?: { status?: number; data?: { errores?: Array<{ codigo?: string }> } } }): void {
  if (error.response?.status !== 403 || error.response.data?.errores?.[0]?.codigo !== 'EMPRESA_SUSPENDIDA') {
    return;
  }

  try {
    const rol = JSON.parse(localStorage.getItem('auth_usuario') ?? 'null')?.rol;
    if (rol === 'propietario' && !window.location.pathname.startsWith(RUTA_SUSCRIPCION)) {
      window.location.assign(RUTA_SUSCRIPCION);
    }
  } catch {
    // Sin datos de sesión legibles no hay a dónde redirigir
  }
}

/** Rutas cuyo 401 es la respuesta esperada (credenciales o refresh inválidos): no se renueva la sesión por ellas. */
const RUTAS_SIN_RENOVACION = ['/auth/login', '/auth/seleccionar-cuenta', '/auth/refresh', '/auth/logout', '/auth/password/'];

const esRutaSinRenovacion = (url?: string): boolean => RUTAS_SIN_RENOVACION.some((ruta) => url?.includes(ruta));

/**
 * Renovación en curso, compartida por todos los 401 que lleguen mientras dura. El backend borra la sesión anterior
 * en cada `/auth/refresh`, así que dos renovaciones simultáneas se invalidarían entre sí.
 */
let renovacionEnCurso: Promise<string> | null = null;

function renovarSesion(): Promise<string> {
  renovacionEnCurso ??= pedirRenovacion().finally(() => {
    renovacionEnCurso = null;
  });
  return renovacionEnCurso;
}

async function pedirRenovacion(): Promise<string> {
  const refreshToken = localStorage.getItem(CLAVES_SESION.REFRESH_TOKEN);
  if (!refreshToken) throw new Error('No hay refresh token para renovar la sesión.');

  const { data } = await apiClient.post<ApiResponse<{ token: string; refresh_token?: string }>>('/auth/refresh', {
    refresh_token: refreshToken,
  });
  const datos = data?.exito ? data.datos : null;
  if (typeof datos?.token !== 'string' || !datos.token) throw new Error('El backend no devolvió un token renovado.');

  if (datos.refresh_token) localStorage.setItem(CLAVES_SESION.REFRESH_TOKEN, datos.refresh_token);
  useAuthStore.getState().actualizarToken(datos.token);
  return datos.token;
}

/**
 * La sesión ya no se puede renovar: se limpia por completo (storage y store) y se vuelve al login.
 * Cuando varias peticiones fallan a la vez solo actúa la primera, porque las demás ya no encuentran token.
 */
function expirarSesion(): void {
  if (!localStorage.getItem(CLAVES_SESION.TOKEN)) return;
  useAuthStore.getState().logout();
  if (!window.location.pathname.startsWith(ROUTES.LOGIN)) {
    window.location.assign(ROUTES.LOGIN);
  }
}

apiClient.interceptors.response.use(
  (response) => {
    // Log en desarrollo
    if (import.meta.env.DEV) {
      console.log(
        `✅ [API] ${response.config.method?.toUpperCase()} ${response.config.url}`,
        {
          status: response.status,
          data: response.data,
        }
      );
    }
    // La fecha del servidor (no la del dispositivo) rige las reglas de "hoy" del backend
    const marcaServidor = response.data?.meta?.timestamp;
    if (typeof marcaServidor === 'string') registrarMarcaServidor(marcaServidor);
    return response;
  },
  async (error) => {
    // Log de error en desarrollo
    if (import.meta.env.DEV) {
      console.error(
        `❌ [API ERROR] ${error.config?.method?.toUpperCase()} ${error.config?.url}`,
        {
          status: error.response?.status,
          data: error.response?.data,
          error,
        }
      );
    }

    redirigirSiEmpresaSuspendida(error);

    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const tokenActual = localStorage.getItem(CLAVES_SESION.TOKEN);
    // Solo se intenta recuperar un 401 de quien tiene sesión, una vez por petición y fuera de las rutas de autenticación
    if (error.response?.status !== 401 || !original || original._retry || !tokenActual || esRutaSinRenovacion(original.url)) {
      return Promise.reject(error);
    }
    original._retry = true;

    // Salió con un token que otra petición ya renovó: basta con reintentarla con el vigente
    if (original.headers.Authorization !== `Bearer ${tokenActual}`) {
      original.headers.Authorization = `Bearer ${tokenActual}`;
      return apiClient(original);
    }

    try {
      original.headers.Authorization = `Bearer ${await renovarSesion()}`;
    } catch {
      expirarSesion();
      return Promise.reject(error);
    }
    return apiClient(original);
  }
);


export async function apiGet<T>(
  url: string,
  params?: Record<string, unknown>,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const response = await apiClient.get<ApiResponse<T>>(url, { params, ...config });
  return response.data;
}

export async function apiPost<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const response = await apiClient.post<ApiResponse<T>>(url, data, config);
  return response.data;
}

export async function apiPut<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const response = await apiClient.put<ApiResponse<T>>(url, data, config);
  return response.data;
}

export async function apiPatch<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const response = await apiClient.patch<ApiResponse<T>>(url, data, config);
  return response.data;
}

/**
 * Descarga un PDF protegido y lo guarda en el equipo con el nombre indicado.
 * `token` permite descargar con una sesión que aún no se guardó en localStorage
 * (p. ej. la constancia en el Paso 5 del registro).
 */
export async function apiObtenerPdf(url: string, token?: string | null): Promise<Blob> {
  const response = await apiClient.get(url, {
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return new Blob([response.data], { type: 'application/pdf' });
}

export function guardarBlobComoArchivo(blob: Blob, nombreArchivo: string): void {
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(blobUrl);
}

export async function apiDescargarPdf(url: string, nombreArchivo: string, token?: string | null): Promise<void> {
  guardarBlobComoArchivo(await apiObtenerPdf(url, token), nombreArchivo);
}

export async function apiDelete<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const response = await apiClient.delete<ApiResponse<T>>(url, config);
  return response.data;
}
