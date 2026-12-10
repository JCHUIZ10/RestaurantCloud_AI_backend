import { create } from 'zustand';
import type { AuthState, UsuarioSesionDTO } from '@/types/auth';
import { CLAVES_SESION, guardarTokens, limpiarSesionLocal, tokenDeSesion } from '@/shared/utils/sesionLocal';

interface AuthStore extends AuthState {
  setUsuario: (usuario: UsuarioSesionDTO | null, token?: string) => void;
  /** Token renovado por `/auth/refresh`: cambia solo el token, el usuario sigue siendo el mismo. */
  actualizarToken: (token: string) => void;
  /** Limpia toda la sesión local (storage y estado). No llama al backend ni navega. */
  logout: () => void;
}

const getStoredUser = (): UsuarioSesionDTO | null => {
  try {
    const raw = localStorage.getItem(CLAVES_SESION.USUARIO);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const useAuthStore = create<AuthStore>((set) => ({
  usuario: getStoredUser(),
  token: tokenDeSesion(),
  autenticado: !!tokenDeSesion() && !!getStoredUser(),
  cargando: false,

  setUsuario: (usuario, token) => {
    if (token) {
      guardarTokens(token);
    }
    if (usuario) {
      localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify(usuario));
    } else {
      localStorage.removeItem(CLAVES_SESION.USUARIO);
    }
    set({ usuario, token: token ?? null, autenticado: !!usuario });
  },

  actualizarToken: (token) => {
    guardarTokens(token);
    set({ token });
  },

  logout: () => {
    limpiarSesionLocal();
    set({ usuario: null, token: null, autenticado: false });
  },
}));
