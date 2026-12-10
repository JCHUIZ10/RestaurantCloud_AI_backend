/**
 * Claves de la sesión guardadas en `localStorage`. Sin dependencias (ni axios ni el store) para que el cliente HTTP,
 * el store y los servicios puedan usarlas sin importarse entre sí.
 */
export const CLAVES_SESION = {
  TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USUARIO: 'auth_usuario',
  LOCAL_ACTIVO: 'active_local_id',
  USUARIO_ROL: 'usuario_rol',
  USUARIO_ID: 'usuario_id',
  USUARIO_NOMBRE: 'usuario_nombre',
} as const;

/**
 * Sede que se manda en `X-Local-Id`, la misma para el núcleo y los microservicios. Solo el propietario elige sede:
 * quien tiene una fija ya la lleva en su sesión, y si pidiera otra los microservicios responderían 403.
 * Una sede que quedó guardada de otra cuenta no se envía.
 */
export function sedeElegida(): string | null {
  try {
    const rol = JSON.parse(localStorage.getItem(CLAVES_SESION.USUARIO) ?? 'null')?.rol;
    return rol === 'propietario' ? localStorage.getItem(CLAVES_SESION.LOCAL_ACTIVO) : null;
  } catch {
    return null;
  }
}

/** El propietario entra a una sede: desde aquí todas las peticiones la llevan en `X-Local-Id`. */
export function guardarSedeElegida(localId: string): void {
  localStorage.setItem(CLAVES_SESION.LOCAL_ACTIVO, localId);
}

/** Borra todo rastro de la sesión: lo usan el cierre manual y la expiración de la sesión. */
export function limpiarSesionLocal(): void {
  Object.values(CLAVES_SESION).forEach((clave) => localStorage.removeItem(clave));
}
