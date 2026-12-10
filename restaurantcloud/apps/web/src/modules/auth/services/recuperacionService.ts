/**
 * Recuperación de contraseña por código al correo (CU-AUTH-02).
 * Siempre contra el backend: no tiene versión simulada.
 */
import { isAxiosError } from 'axios';
import { apiPost } from '@/services/api/client';
import type { ApiResponse } from '@/types/api';
import type { RestablecerPasswordDTO, SolicitarOtpResponseDTO, VerificarOtpResponseDTO } from '@/types/auth';

export class ErrorRecuperacion extends Error {
  constructor(
    public readonly codigo: string,
    mensaje: string,
    public readonly detalles: { intentos_restantes?: number; reintentar_en_segundos?: number } = {},
  ) {
    super(mensaje);
  }
}

/** Traduce los errores del API, de validación de Laravel (422) y de red a uno solo. */
function aErrorRecuperacion(err: unknown): ErrorRecuperacion {
  const respuesta = isAxiosError(err) ? err.response : undefined;
  const error = respuesta?.data?.errores?.[0];
  if (error?.codigo) return new ErrorRecuperacion(error.codigo, error.mensaje, error.detalles);

  if (respuesta?.status === 422) {
    return new ErrorRecuperacion('DATOS_INVALIDOS', Object.values<string[]>(respuesta.data?.errors ?? {})[0]?.[0] ?? 'Revisa los datos ingresados.');
  }
  if (respuesta?.status === 429) {
    return new ErrorRecuperacion('DEMASIADAS_SOLICITUDES', 'Demasiadas solicitudes. Espera un minuto e inténtalo otra vez.');
  }
  return new ErrorRecuperacion('ERROR_CONEXION', 'No fue posible conectar con el servidor. Inténtalo otra vez.');
}

async function enviar<T>(ruta: string, cuerpo: unknown): Promise<T> {
  let respuesta: ApiResponse<T>;
  try {
    respuesta = await apiPost<T>(`/auth/password/${ruta}`, cuerpo);
  } catch (err) {
    throw aErrorRecuperacion(err);
  }
  return respuesta.datos;
}

export const recuperacionService = {
  solicitarOtp: (correo: string) => enviar<SolicitarOtpResponseDTO>('solicitar-otp', { correo }),
  verificarOtp: (correo: string, otp: string) => enviar<VerificarOtpResponseDTO>('verificar-otp', { correo, otp }),
  restablecer: (datos: RestablecerPasswordDTO) => enviar<{ mensaje: string }>('restablecer', datos),
};
