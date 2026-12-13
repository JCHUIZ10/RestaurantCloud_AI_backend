import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { ROUTES } from './routes.constants';

/**
 * El propietario no tiene sede fija: sin haber elegido una, las pantallas de administración de sede no tienen
 * contexto (no se envía `X-Local-Id`), así que se le manda a elegirla. Los demás roles ya la llevan en su sesión.
 */
export const RequireSede: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const usuario = useAuthStore((s) => s.usuario);

  if (usuario?.rol === 'propietario' && !usuario.local?.id) {
    return <Navigate to={ROUTES.PROPIETARIO_SEDES} replace />;
  }

  return <>{children}</>;
};
