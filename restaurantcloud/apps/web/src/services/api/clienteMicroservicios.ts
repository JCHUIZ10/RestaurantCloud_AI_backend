import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types/api';
import { registrarMarcaDeRespuesta } from '@/shared/utils/fechaServidor';
import { obtenerJwt } from './jwtServicios';
import { sedeElegida } from '@/shared/utils/sesionLocal';

/**
 * Cliente de los microservicios. Todo pasa por Kong (`/api/v1/analitica/...`), que valida el JWT; cada servicio lo
 * vuelve a validar. A diferencia del cliente del núcleo, no usa el token de sesión: usa el JWT de corta vida que
 * emite el núcleo (`jwtServicios`).
 */
export const clienteMicroservicios = axios.create({
  // Aparte solo cuando el núcleo y los microservicios están en servidores distintos (hosting + nube).
  baseURL: import.meta.env.VITE_MICROSERVICIOS_URL || import.meta.env.VITE_API_URL || '/api/v1',
  headers: { Accept: 'application/json' },
  timeout: 20_000,
});

clienteMicroservicios.interceptors.request.use(async (config) => {
  // En el hosting, ms-analítica tiene su propia dirección y no pasa por Kong
  if (import.meta.env.VITE_ANALITICA_URL && config.url?.startsWith('/analitica/')) {
    config.baseURL = import.meta.env.VITE_ANALITICA_URL;
  }
  const jwt = await obtenerJwt();
  config.headers.Authorization = `Bearer ${jwt}`;
  const local = sedeElegida();
  if (local && !config.headers['X-Local-Id']) config.headers['X-Local-Id'] = local;
  return config;
});

clienteMicroservicios.interceptors.response.use(
  (respuesta) => {
    registrarMarcaDeRespuesta(respuesta.data);
    return respuesta;
  },
  async (error: AxiosError) => {
    registrarMarcaDeRespuesta(error.response?.data);
    const original = error.config;
    // Un 401 con un JWT que debía estar vigente: se pide uno nuevo y se reintenta una sola vez
    if (error.response?.status === 401 && original && !original._reintentado) {
      original._reintentado = true;
      const jwt = await obtenerJwt(true);
      original.headers.Authorization = `Bearer ${jwt}`;
      return clienteMicroservicios(original);
    }
    return Promise.reject(error);
  }
);

/**
 * Los errores de negocio de un microservicio (403 plan, 422, 503) llegan con el cuerpo del contrato propio
 * (`exito: false`): se devuelven como respuesta para que la pantalla muestre el código y el mensaje.
 * Los que genera el gateway (429, 401) o la red se lanzan como excepción.
 */
export async function microserviciosGet<T>(url: string, params?: Record<string, unknown>, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
  return microserviciosPeticion<T>({ method: 'GET', url, params, ...config });
}

/** Igual que `microserviciosGet`, para las rutas que cambian algo (PATCH y POST sin cuerpo, como marcar un aviso leído). */
export async function microserviciosEnviar<T>(metodo: 'POST' | 'PATCH', url: string, cuerpo?: unknown): Promise<ApiResponse<T>> {
  return microserviciosPeticion<T>({ method: metodo, url, data: cuerpo });
}

async function microserviciosPeticion<T>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
  try {
    const respuesta = await clienteMicroservicios.request<ApiResponse<T>>(config);
    return respuesta.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.data?.exito === false) {
      return error.response.data as ApiResponse<T>;
    }
    throw error;
  }
}
