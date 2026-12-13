import { create } from 'zustand';
import type { AuthState, UsuarioSesionDTO } from '@/types/auth';
import { CLAVES_SESION, guardarSedeElegida, guardarTokens, limpiarSesionLocal, tokenDeSesion } from '@/shared/utils/sesionLocal';

interface AuthStore extends AuthState {
  /** Usuario de la sesión; con `token`, además guarda la sesión recién emitida (login, activación, alta). */
  setUsuario: (usuario: UsuarioSesionDTO | null, token?: string) => void;
  /**
   * El propietario entra a una sede: la pantalla (`usuario.local`) y las peticiones (`X-Local-Id`) cambian juntas,
   * para que nunca se muestre una sede mientras se consultan los datos de otra.
   */
  entrarASede: (local: { id: string; nombre: string }) => void;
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

export const useAuthStore = create<AuthStore>((set, get) => ({
  usuario: getStoredUser(),
  autenticado: !!tokenDeSesion() && !!getStoredUser(),
  cargando: false,

  setUsuario: (usuario, token) => {
    if (token) {
      guardarTokens(token);
      // Una sesión nueva empieza sin sede: no hereda la que eligió la anterior
      localStorage.removeItem(CLAVES_SESION.LOCAL_ACTIVO);
    }
    if (usuario) {
      localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify(usuario));
    } else {
      localStorage.removeItem(CLAVES_SESION.USUARIO);
    }
    set({ usuario, autenticado: !!usuario });
  },

  entrarASede: (local) => {
    guardarSedeElegida(local.id);
    const usuario = get().usuario;
    if (!usuario) return;
    const conSede = { ...usuario, local: { id: local.id, nombre: local.nombre } };
    localStorage.setItem(CLAVES_SESION.USUARIO, JSON.stringify(conSede));
    set({ usuario: conSede });
  },

  logout: () => {
    limpiarSesionLocal();
    set({ usuario: null, autenticado: false });
  },
}));
