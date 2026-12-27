import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types/api';
import { registrarMarcaDeRespuesta } from '@/shared/utils/fechaServidor';
import { CLAVES_SESION, guardarTokens, rolGuardado, sedeElegida, tokenDeSesion } from '@/shared/utils/sesionLocal';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from '@/router/routes.constants';
import { rutaActual, conBase } from '@/shared/utils/rutaBase';

// ─── Instancia ───────────────────────────────────────────────────────────────

/**
 * Cliente del núcleo. La sesión viaja solo en `Authorization: Bearer` (sin cookies). No se fija `Content-Type`:
 * axios usa JSON para objetos y multipart con su boundary para `FormData`.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: { Accept: 'application/json' },
});

// ─── Log de desarrollo ───────────────────────────────────────────────────────

/** Campos que no deben aparecer en la consola: contraseñas, tokens y códigos de un solo uso. */
const CAMPO_SENSIBLE = /pass|contrase|token|otp/i;

/** Copia del cuerpo con los campos sensibles ocultos, para el log de desarrollo. FormData, Blob y textos quedan igual. */
export function ocultarDatosSensibles(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarDatosSensibles);
  if (valor !== null && typeof valor === 'object' && Object.getPrototypeOf(valor) === Object.prototype) {
    return Object.fromEntries(
      Object.entries(valor).map(([campo, dato]) => [campo, CAMPO_SENSIBLE.test(campo) ? '***' : ocultarDatosSensibles(dato)])
    );
  }
  return valor;
}

const ruta = (config?: AxiosRequestConfig): string => `${config?.method?.toUpperCase()} ${config?.url}`;

// ─── Petición: sesión y sede ─────────────────────────────────────────────────

apiClient.interceptors.request.use((config) => {
  const token = tokenDeSesion();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Un X-Local-Id explícito de la petición manda sobre la sede guardada
  const sede = sedeElegida();
  if (sede && !config.headers['X-Local-Id']) {
    config.headers['X-Local-Id'] = sede;
  }

  if (import.meta.env.DEV) {
    console.log(`🚀 [API] ${ruta(config)}`, { params: config.params, data: ocultarDatosSensibles(config.data) });
  }
  return config;
});

// ─── Empresa suspendida ──────────────────────────────────────────────────────

/**
 * Empresa suspendida por falta de pago: el propietario solo conserva "Mi suscripción",
 * donde puede actualizar la tarjeta y regularizar. Cualquier otra pantalla lo lleva allí.
 */
function redirigirSiEmpresaSuspendida(error: AxiosError<{ errores?: Array<{ codigo?: string }> }>): void {
  if (error.response?.status !== 403 || error.response.data?.errores?.[0]?.codigo !== 'EMPRESA_SUSPENDIDA') {
    return;
  }
  if (rolGuardado() === 'propietario' && !rutaActual().startsWith(ROUTES.PROPIETARIO_SUSCRIPCION)) {
    window.location.assign(conBase(ROUTES.PROPIETARIO_SUSCRIPCION));
  }
}

// ─── Renovación de la sesión ─────────────────────────────────────────────────

/**
 * Endpoints del API (no pantallas: esas están en `ROUTES`) cuyo 401 es la respuesta esperada, por credenciales o
 * refresh inválidos: no se renueva la sesión por ellos.
 */
const ENDPOINTS_SIN_RENOVACION = ['/auth/login', '/auth/seleccionar-cuenta', '/auth/refresh', '/auth/logout', '/auth/password/'];

const esEndpointSinRenovacion = (url?: string): boolean => ENDPOINTS_SIN_RENOVACION.some((e) => url?.includes(e));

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

  guardarTokens(datos.token, datos.refresh_token);
  return datos.token;
}

/**
 * La sesión ya no se puede renovar: se limpia por completo (storage y store) y se vuelve al login.
 * Cuando varias peticiones fallan a la vez solo actúa la primera, porque las demás ya no encuentran token.
 */
function expirarSesion(): void {
  if (!tokenDeSesion()) return;
  useAuthStore.getState().logout();
  if (!rutaActual().startsWith(ROUTES.LOGIN)) {
    window.location.assign(conBase(ROUTES.LOGIN));
  }
}

// ─── Respuesta ───────────────────────────────────────────────────────────────

apiClient.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      console.log(`✅ [API] ${ruta(response.config)}`, { status: response.status, data: ocultarDatosSensibles(response.data) });
    }
    // La fecha del servidor (no la del dispositivo) rige las reglas de "hoy" del backend
    registrarMarcaDeRespuesta(response.data);
    return response;
  },
  async (error: AxiosError) => {
    if (import.meta.env.DEV) {
      console.error(`❌ [API ERROR] ${ruta(error.config)}`, {
        status: error.response?.status,
        data: ocultarDatosSensibles(error.response?.data),
        mensaje: error.message,
      });
    }
    registrarMarcaDeRespuesta(error.response?.data);
    redirigirSiEmpresaSuspendida(error as AxiosError<{ errores?: Array<{ codigo?: string }> }>);

    const original = error.config;
    const tokenActual = tokenDeSesion();
    // Solo se intenta recuperar un 401 de quien tiene sesión, una vez por petición y fuera de las rutas de autenticación
    if (error.response?.status !== 401 || !original || original._reintentado || !tokenActual || esEndpointSinRenovacion(original.url)) {
      return Promise.reject(error);
    }
    original._reintentado = true;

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

// ─── Atajos JSON ─────────────────────────────────────────────────────────────

export async function apiGet<T>(url: string, params?: Record<string, unknown>, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return (await apiClient.get<ApiResponse<T>>(url, { params, ...config })).data;
}

export async function apiPost<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return (await apiClient.post<ApiResponse<T>>(url, data, config)).data;
}

export async function apiPut<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return (await apiClient.put<ApiResponse<T>>(url, data, config)).data;
}

export async function apiPatch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return (await apiClient.patch<ApiResponse<T>>(url, data, config)).data;
}

export async function apiDelete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return (await apiClient.delete<ApiResponse<T>>(url, config)).data;
}

// ─── Archivos ────────────────────────────────────────────────────────────────

/**
 * Obtiene un PDF protegido. `token` permite descargar con una sesión que aún no se guardó en localStorage
 * (p. ej. la constancia en el Paso 5 del registro).
 */
export async function apiObtenerPdf(url: string, token?: string | null): Promise<Blob> {
  const response = await apiClient.get(url, {
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return new Blob([response.data], { type: 'application/pdf' });
}

/** Tiempo que la URL del archivo sigue viva tras el clic: liberarla en el acto corta la descarga en Safari y Firefox. */
const VIDA_URL_DESCARGA_MS = 60_000;

export function guardarBlobComoArchivo(blob: Blob, nombreArchivo: string): void {
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => window.URL.revokeObjectURL(blobUrl), VIDA_URL_DESCARGA_MS);
}

/** Descarga un PDF protegido y lo guarda en el equipo con el nombre indicado. */
export async function apiDescargarPdf(url: string, nombreArchivo: string, token?: string | null): Promise<void> {
  guardarBlobComoArchivo(await apiObtenerPdf(url, token), nombreArchivo);
}
