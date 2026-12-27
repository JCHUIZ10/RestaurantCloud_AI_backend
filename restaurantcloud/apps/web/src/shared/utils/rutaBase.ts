/**
 * Carpeta en la que está publicada la aplicación, sin barra final: '' en la raíz del dominio o '/nube/grupo04' en
 * una subcarpeta. Sale de `base` de Vite (variable VITE_BASE al compilar).
 */
export const RUTA_BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Ruta de la aplicación o archivo público ('/login', '/favicon.ico') con la carpeta de publicación delante. */
export const conBase = (ruta: string): string => `${RUTA_BASE}${ruta}`;

/** Dirección pública completa de la aplicación, para enlaces que salen de ella (QR, invitaciones). */
export const urlSitio = (): string => (typeof window !== 'undefined' ? `${window.location.origin}${RUTA_BASE}` : '');

/** Ruta actual sin la carpeta de publicación, comparable con `ROUTES`. */
export const rutaActual = (): string => {
  const { pathname } = window.location;
  return RUTA_BASE && pathname.startsWith(RUTA_BASE) ? pathname.slice(RUTA_BASE.length) || '/' : pathname;
};
