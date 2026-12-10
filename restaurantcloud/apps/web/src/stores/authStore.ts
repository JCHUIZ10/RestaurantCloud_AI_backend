import { create } from 'zustand';
import type { AuthState, UsuarioSesionDTO } from '@/types/auth';
import { CLAVES_SESION, limpiarSesionLocal } from '@/shared/utils/sesionLocal';

interface AuthStore extends AuthState {
  setUsuario: (usuario: UsuarioSesionDTO | null, token?: string) => void;
  /** Token renovado por `/auth/refresh`: cambia solo el token, el usuario sigue siendo el mismo. */
  actualizarToken: (token: string) => void;
  /** Limpia toda la sesión local (storage y estado). No llama al backend ni navega. */
  logout: () => void;
}

const getStoredUser = (): UsuarioSesionDTO | null => {
  try {
    const raw = localStorage.getItem('auth_usuario');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const useAuthStore = create<AuthStore>((set) => ({
  usuario: getStoredUser(),
  token: localStorage.getItem('auth_token'),
  autenticado: !!localStorage.getItem('auth_token') && !!getStoredUser(),
  cargando: false,

  setUsuario: (usuario, token) => {
    if (token) {
      localStorage.setItem('auth_token', token);
    }
    if (usuario) {
      localStorage.setItem('auth_usuario', JSON.stringify(usuario));
    } else {
      localStorage.removeItem('auth_usuario');
    }
    set({ usuario, token: token ?? null, autenticado: !!usuario });
  },

  actualizarToken: (token) => {
    localStorage.setItem(CLAVES_SESION.TOKEN, token);
    set({ token });
  },

  logout: () => {
    limpiarSesionLocal();
    set({ usuario: null, token: null, autenticado: false });
  },
}));
