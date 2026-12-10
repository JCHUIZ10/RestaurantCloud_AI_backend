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

/** Borra todo rastro de la sesión: lo usan el cierre manual y la expiración de la sesión. */
export function limpiarSesionLocal(): void {
  Object.values(CLAVES_SESION).forEach((clave) => localStorage.removeItem(clave));
}
