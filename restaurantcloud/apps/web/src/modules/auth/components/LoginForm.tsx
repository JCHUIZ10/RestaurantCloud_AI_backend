import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';

interface LoginFormProps {
  correo: string;
  setCorreo: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  cargando: boolean;
  errorMensaje: string | null;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  correo,
  setCorreo,
  password,
  setPassword,
  onSubmit,
  cargando,
  errorMensaje,
}) => {
  const [mostrarPassword, setMostrarPassword] = useState<boolean>(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full space-y-6"
    >
      {/* Título (las utilidades con ! evitan que landing.css, si ya se cargó, lo pise) */}
      <div className="space-y-1.5">
        <h1 className="!font-serif !font-normal text-3xl sm:text-4xl text-aurea-navy leading-tight">
          Bienvenido de vuelta
        </h1>
        <p className="font-sans text-sm text-tinta-500">Ingresa a tu restaurante</p>
      </div>

      {/* Alerta de Error HTTP 401 / 429 */}
      {errorMensaje && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-3.5 rounded-xl bg-estado-error-50 border border-estado-error-200 text-estado-error-700 text-xs flex items-start gap-2.5 font-sans"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-estado-error-500" />
          <div className="leading-relaxed">
            <span className="font-bold">Error de Acceso: </span>
            {errorMensaje}
          </div>
        </motion.div>
      )}

      {/* Formulario */}
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Campo Correo Electrónico */}
        <div className="space-y-1.5">
          <label
            htmlFor="correo"
            className="block text-sm font-bold text-aurea-navy"
          >
            Correo electrónico
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-cobre-600">
              <Mail className="w-4 h-4" />
            </div>
            <input
              id="correo"
              type="email"
              required
              autoComplete="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="ejemplo@restaurante.pe"
              disabled={cargando}
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-tinta-200 text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none focus:bg-white focus:border-aurea-copper focus:ring-2 focus:ring-aurea-copper/20 transition-all font-sans"
            />
          </div>
        </div>

        {/* Campo Contraseña */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-sm font-bold text-aurea-navy"
            >
              Contraseña
            </label>
            <Link
              to={ROUTES.RECUPERAR_PASSWORD}
              className="text-sm text-cobre-600 hover:text-cobre-700 hover:underline font-bold"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-cobre-600">
              <Lock className="w-4 h-4" />
            </div>
            <input
              id="password"
              type={mostrarPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              disabled={cargando}
              className="w-full pl-11 pr-11 py-3.5 rounded-2xl bg-white border border-tinta-200 text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none focus:bg-white focus:border-aurea-copper focus:ring-2 focus:ring-aurea-copper/20 transition-all font-sans"
            />
            <button
              type="button"
              onClick={() => setMostrarPassword(!mostrarPassword)}
              aria-label={mostrarPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              className="absolute inset-y-0 right-3 flex items-center text-aurea-navy/50 hover:text-aurea-navy"
            >
              {mostrarPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Botón Principal de Envío */}
        <motion.button
          whileHover={{ scale: cargando ? 1 : 1.01 }}
          whileTap={{ scale: cargando ? 1 : 0.98 }}
          type="submit"
          disabled={cargando}
          className="w-full py-4 px-6 rounded-2xl bg-marino hover:brightness-125 text-white font-sans text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-aurea-navy/25 transition-all disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
        >
          {cargando ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-champan-200" />
              <span>Verificando credenciales...</span>
            </>
          ) : (
            <>
              <span>Iniciar sesión</span>
              <ArrowRight className="w-4 h-4 text-champan-200" />
            </>
          )}
        </motion.button>
      </form>

      {/* Enlace de Registro de Empresa */}
      <p className="pt-5 border-t border-cobre-200 text-center text-sm text-tinta-500">
        ¿Tu restaurante aún no utiliza Áurea?{' '}
        <Link to={ROUTES.REGISTRO} className="font-bold text-cobre-600 hover:text-cobre-700 hover:underline">
          Créalo aquí
        </Link>
      </p>
    </motion.div>
  );
};
