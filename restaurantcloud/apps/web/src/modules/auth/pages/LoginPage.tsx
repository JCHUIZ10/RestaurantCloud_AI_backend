import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { PanelMarcaLogin } from '../components/PanelMarcaLogin';
import { SelectorCuentaModal } from '../components/SelectorCuentaModal';
import { BetaCredentialsWidget } from '../components/BetaCredentialsWidget';
import { loginWithCredentials, seleccionarCuenta } from '@/services/serviceAdapter';
import { useAuthStore } from '@/stores/authStore';
import { homeDeRol, destinoSeguro } from '@/router/accesoPorRol';
import type { CuentaItemDTO, RolUsuario } from '@/types/auth';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setUsuario = useAuthStore((s) => s.setUsuario);

  // Estados del Formulario
  const [correo, setCorreo] = useState<string>('propietario@aurea.local');
  const [password, setPassword] = useState<string>('propietario2026');
  const [cargando, setCargando] = useState<boolean>(false);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);

  // Estados para Resolución Multi-Cuenta
  const [requiereSeleccion, setRequiereSeleccion] = useState<boolean>(false);
  const [cuentasMultiTenant, setCuentasMultiTenant] = useState<CuentaItemDTO[]>([]);
  const [tempToken, setTempToken] = useState<string>('');
  const [expiraEnSegundos, setExpiraEnSegundos] = useState<number>(300);

  // Redirige a la ruta solicitada antes del login (?next=) o al inicio del rol.
  // Si el rol no puede ver la ruta solicitada, el guard lo devuelve a su inicio.
  const redirigirPorRol = (rol: RolUsuario) => {
    navigate(destinoSeguro(searchParams.get('next')) ?? homeDeRol(rol), { replace: true });
  };

  // Manejo del Login con Credenciales
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setErrorMensaje(null);

    try {
      const res = await loginWithCredentials({ correo, password });

      if (res.exito && res.datos) {
        if (res.datos.requiere_seleccion) {
          // Bifurcación: Desplegar selector de empresas
          setRequiereSeleccion(true);
          setCuentasMultiTenant(res.datos.cuentas || []);
          setTempToken(res.datos.temp_token || '');
          setExpiraEnSegundos(res.datos.expira_en_segundos || 300);
        } else if (res.datos.usuario && res.datos.token) {
          // Acceso directo: Guardar en Zustand y redirigir
          setUsuario(res.datos.usuario, res.datos.token);
          redirigirPorRol(res.datos.usuario.rol);
        }
      } else {
        setErrorMensaje(
          res.errores?.[0]?.mensaje || 'Credenciales inválidas. Revisa tu correo y contraseña.'
        );
      }
    } catch {
      setErrorMensaje('Ocurrió un error inesperado al conectar con el servidor.');
    } finally {
      setCargando(false);
    }
  };

  // Manejo de la Selección de Cuenta Multi-Tenant
  const handleSeleccionarCuenta = async (usuarioId: string) => {
    setCargando(true);
    setErrorMensaje(null);

    try {
      const res = await seleccionarCuenta({ usuario_id: usuarioId }, tempToken);

      if (res.exito && res.datos?.usuario && res.datos?.token) {
        setUsuario(res.datos.usuario, res.datos.token);
        redirigirPorRol(res.datos.usuario.rol);
      } else {
        setErrorMensaje(
          res.errores?.[0]?.mensaje || 'No se pudo autorizar el acceso a este restaurante.'
        );
      }
    } catch {
      setErrorMensaje('Error de red al seleccionar la cuenta.');
    } finally {
      setCargando(false);
    }
  };

  // Auto-completado disparado desde el widget flotante beta
  const handleAutoFill = (nuevoCorreo: string, nuevoPass: string) => {
    setCorreo(nuevoCorreo);
    setPassword(nuevoPass);
    setErrorMensaje(null);
    setRequiereSeleccion(false);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row selection:bg-aurea-champagne selection:text-aurea-navy">
      <PanelMarcaLogin />

      {/* Columna del formulario (cambia entre LoginForm y SelectorCuenta) */}
      <section className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10">
        <div className="w-full max-w-md">
          {!requiereSeleccion ? (
            <LoginForm
              correo={correo}
              setCorreo={setCorreo}
              password={password}
              setPassword={setPassword}
              onSubmit={handleSubmit}
              cargando={cargando}
              errorMensaje={errorMensaje}
            />
          ) : (
            <SelectorCuentaModal
              cuentas={cuentasMultiTenant}
              expiraEnSegundos={expiraEnSegundos}
              onSeleccionarCuenta={handleSeleccionarCuenta}
              onVolverALogin={() => {
                setRequiereSeleccion(false);
                setErrorMensaje(null);
              }}
              cargando={cargando}
            />
          )}
        </div>
      </section>

      {/* Widget Flotante de Credenciales Beta para Evaluadores */}
      <BetaCredentialsWidget onAutoFill={handleAutoFill} />
    </div>
  );
};
