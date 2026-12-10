/**
 * Único lugar que conoce cómo se guarda la sesión en `localStorage`. Sin dependencias (ni axios ni el store) para que
 * el cliente HTTP, el store y los servicios puedan usarlo sin importarse entre sí.
 */
export const CLAVES_SESION = {
  TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USUARIO: 'auth_usuario',
  LOCAL_ACTIVO: 'active_local_id',
} as const;

/** Claves que versiones anteriores escribían y ya nadie lee: solo se borran, para no dejar datos de una cuenta. */
const CLAVES_OBSOLETAS = ['usuario_rol', 'usuario_id', 'usuario_nombre', 'active_local_nombre'] as const;

export function tokenDeSesion(): string | null {
  return localStorage.getItem(CLAVES_SESION.TOKEN);
}

/** Guarda la sesión que emitió el backend (login, selección de cuenta, alta). Sin refresh token se conserva el que había. */
export function guardarTokens(token: string, refreshToken?: string | null): void {
  localStorage.setItem(CLAVES_SESION.TOKEN, token);
  if (refreshToken) localStorage.setItem(CLAVES_SESION.REFRESH_TOKEN, refreshToken);
}

/** Rol del usuario guardado, o `null` si no hay sesión o los datos no se pueden leer. */
export function rolGuardado(): string | null {
  try {
    const rol = JSON.parse(localStorage.getItem(CLAVES_SESION.USUARIO) ?? 'null')?.rol;
    return typeof rol === 'string' ? rol : null;
  } catch {
    return null;
  }
}

/**
 * Sede que se manda en `X-Local-Id`, la misma para el núcleo y los microservicios. Solo el propietario elige sede:
 * quien tiene una fija ya la lleva en su sesión, y si pidiera otra los microservicios responderían 403.
 * Una sede que quedó guardada de otra cuenta no se envía.
 */
export function sedeElegida(): string | null {
  return rolGuardado() === 'propietario' ? localStorage.getItem(CLAVES_SESION.LOCAL_ACTIVO) : null;
}

/** El propietario entra a una sede: desde aquí todas las peticiones la llevan en `X-Local-Id`. */
export function guardarSedeElegida(localId: string): void {
  localStorage.setItem(CLAVES_SESION.LOCAL_ACTIVO, localId);
}

/** Borra todo rastro de la sesión: lo usan el cierre manual y la expiración de la sesión. */
export function limpiarSesionLocal(): void {
  [...Object.values(CLAVES_SESION), ...CLAVES_OBSOLETAS].forEach((clave) => localStorage.removeItem(clave));
}
