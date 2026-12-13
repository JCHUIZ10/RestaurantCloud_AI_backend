import React from 'react';
import { User, Mail, ArrowLeft, ArrowRight, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn, extraerDigitosMovilPeru, formatearTelefonoPeru } from '@/shared/utils';
import { validarPaso2 } from './validacionPasos';
import { PanelPaso } from './PanelPaso';
import { AYUDA, BORDE, CAMPO, ETIQUETA, ICONO_CAMPO } from './estilos';

interface Paso2TitularPropietarioProps {
  propietarioNombre: string;
  propietarioEmail: string;
  propietarioTelefono: string;
  onChange: (fields: {
    propietarioNombre?: string;
    propietarioEmail?: string;
    propietarioTelefono?: string;
  }) => void;
  onAnterior: () => void;
  onSiguiente: () => void;
}

export const Paso2TitularPropietario: React.FC<Paso2TitularPropietarioProps> = ({
  propietarioNombre,
  propietarioEmail,
  propietarioTelefono,
  onChange,
  onAnterior,
  onSiguiente,
}) => {
  const digitosTelefono = extraerDigitosMovilPeru(propietarioTelefono);
  const telefonoNoMovil = digitosTelefono.length > 0 && !digitosTelefono.startsWith('9');
  const telefonoCompleto = !telefonoNoMovil && digitosTelefono.length === 9;

  const esValido = validarPaso2({
    propietario_nombre: propietarioNombre,
    propietario_email: propietarioEmail,
    propietario_telefono: propietarioTelefono,
  });

  return (
    <PanelPaso
      icono={User}
      titulo="Propietario"
      descripcion="Titular de la cuenta; activará su acceso con un enlace."
      pie={
        <>
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={onAnterior}>
            Empresa
          </Button>
          <Button disabled={!esValido} onClick={onSiguiente}>
            Continuar al plan
            <ArrowRight className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label htmlFor="alta-nombre" className={ETIQUETA}>Nombres y apellidos</label>
          <div className="relative">
            <User className={ICONO_CAMPO} aria-hidden="true" />
            <input
              id="alta-nombre"
              type="text"
              value={propietarioNombre}
              onChange={(e) => onChange({ propietarioNombre: e.target.value })}
              placeholder="ej. Jorge Medina Castro"
              className={cn(CAMPO, BORDE, 'pl-10 font-semibold')}
            />
          </div>
        </div>

        <div>
          <label htmlFor="alta-telefono" className={ETIQUETA}>Celular / WhatsApp</label>
          <div
            className={cn(
              'flex min-h-11 overflow-hidden rounded-xl border bg-white transition-colors focus-within:ring-2 focus-within:ring-aurea-copper/50',
              telefonoCompleto ? 'border-estado-ok-500' : telefonoNoMovil ? 'border-estado-error-500' : BORDE
            )}
          >
            <span className="flex items-center border-r border-aurea-champagne bg-aurea-ivory px-3 font-mono text-sm font-bold select-none">
              +51
            </span>
            <input
              id="alta-telefono"
              type="tel"
              inputMode="numeric"
              required
              value={formatearTelefonoPeru(propietarioTelefono)}
              onChange={(e) => {
                const digits = extraerDigitosMovilPeru(e.target.value);
                const formatted = formatearTelefonoPeru(digits);
                onChange({ propietarioTelefono: digits ? `+51 ${formatted}` : '' });
              }}
              placeholder="987 654 321"
              className="w-full min-w-0 bg-transparent px-3 font-mono text-sm text-aurea-navy placeholder:text-aurea-navy/40 focus:outline-none"
            />
          </div>
          {telefonoNoMovil ? (
            <p className="mt-1 text-xs font-semibold text-estado-error-700">Debe iniciar con 9</p>
          ) : telefonoCompleto ? (
            <p className="mt-1 text-xs font-semibold text-estado-ok-800">Número válido</p>
          ) : (
            <p className={AYUDA}>
              {digitosTelefono.length > 0 ? `${digitosTelefono.length} de 9 dígitos` : '9 dígitos'}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="alta-correo" className={ETIQUETA}>Correo</label>
          <div className="relative">
            <Mail className={ICONO_CAMPO} aria-hidden="true" />
            <input
              id="alta-correo"
              type="email"
              value={propietarioEmail}
              onChange={(e) => onChange({ propietarioEmail: e.target.value })}
              placeholder="admin@puertomarino.pe"
              className={cn(CAMPO, BORDE, 'pl-10')}
            />
          </div>
          <p className={AYUDA}>Será su usuario para iniciar sesión</p>
        </div>
      </div>

      <p className="flex items-start gap-2.5 rounded-xl bg-champan-100/60 px-4 py-3 text-sm text-aurea-navy/80">
        <KeyRound className="w-4 h-4 mt-0.5 shrink-0 text-cobre-500" aria-hidden="true" />
        Sin contraseñas provisionales: el titular fija la suya con un enlace de un solo uso, válido 72 horas.
      </p>
    </PanelPaso>
  );
};
