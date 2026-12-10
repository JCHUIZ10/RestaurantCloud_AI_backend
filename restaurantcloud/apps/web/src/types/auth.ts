export type RolUsuario =
  | 'admin_saas'
  | 'propietario'
  | 'admin_local'
  | 'mozo'
  | 'cocina'
  | 'cajero';

export interface LoginRequestDTO {
  correo: string;
  password: string;
}

export interface SeleccionarCuentaRequestDTO {
  usuario_id: string;
}

export interface CuentaItemDTO {
  usuario_id: string;
  empresa_id: string;
  empresa_nombre: string;
  local_id: string | null;
  local_nombre: string;
  rol: RolUsuario;
  estado_empresa: 'activa' | 'periodo_gracia' | 'suspendida' | 'pendiente_baja';
  acceso_habilitado: boolean;
  motivo_bloqueo?: string;
}

export interface UsuarioSesionDTO {
  id: string;
  nombre: string;
  correo: string;
  rol: RolUsuario;
  empresa: {
    id: string;
    nombre: string;
  };
  local?: {
    id: string;
    nombre: string;
  };
}

export interface LoginResponseDTO {
  requiere_seleccion: boolean;
  token?: string;
  refresh_token?: string;
  temp_token?: string;
  expira_en_segundos?: number;
  usuario?: UsuarioSesionDTO;
  cuentas?: CuentaItemDTO[];
}

export interface BetaCredentialPreset {
  rol: RolUsuario | 'multi_cuenta';
  rolLabel: string;
  nombrePersona: string;
  correo: string;
  password: string;
  descripcion: string;
  destinoDashboard: string;
  badgeColor: string;
}

/** El token no vive aquí: su única fuente es `localStorage` (ver `shared/utils/sesionLocal`). */
export interface AuthState {
  usuario: UsuarioSesionDTO | null;
  autenticado: boolean;
  cargando: boolean;
}

export interface ValidarTokenResponseDTO {
  valido: boolean;
  token: string;
  usuario: {
    id: string;
    nombre: string;
    correo: string;
    rol: RolUsuario;
  };
  empresa: {
    id: string;
    nombre: string;
  };
  expira_en?: string;
}

export interface CompletarActivacionDTO {
  token: string;
  password: string;
  password_confirmation: string;
}

export interface CompletarActivacionResponseDTO {
  token: string;
  refresh_token?: string;
  usuario: {
    id: string;
    nombre: string;
    correo: string;
    rol: RolUsuario;
    empresa_id: string;
    local_id: string | null;
    telefono?: string;
  };
  mensaje: string;
}

// CU-AUTH-02: recuperación de contraseña
export interface SolicitarOtpResponseDTO {
  mensaje: string;
  correo_enmascarado: string;
  expira_en_segundos: number;
  cooldown_reenvio_segundos: number;
}

export interface VerificarOtpResponseDTO {
  reset_token: string;
  expira_en_segundos: number;
}

export interface RestablecerPasswordDTO {
  reset_token: string;
  password: string;
  password_confirmation: string;
}
