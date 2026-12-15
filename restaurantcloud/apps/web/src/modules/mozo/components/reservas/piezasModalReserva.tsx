import React from 'react';
import { AlertCircle, AlertTriangle, Info, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';

// Piezas que comparten los modales de reservas (ficha, nueva reserva y cambio de mesa)

/** Emblema de la cabecera marina. */
export const EmblemaModal: React.FC<{ icono: LucideIcon }> = ({ icono: Icono }) => (
  <span
    className="w-11 h-11 shrink-0 rounded-xl border border-aurea-copper/30 bg-aurea-champagne/15 text-aurea-champagne grid place-items-center"
    aria-hidden="true"
  >
    <Icono className="w-5 h-5" />
  </span>
);

const TONOS_AVISO = {
  error: { clase: 'bg-estado-error-50 border-estado-error-200 text-estado-error-800', icono: AlertCircle },
  alerta: { clase: 'bg-estado-alerta-50 border-estado-alerta-200 text-estado-alerta-900', icono: AlertTriangle },
  info: { clase: 'bg-champan-100 border-champan-300 text-aurea-navy', icono: Info },
};

interface AvisoProps {
  tono?: keyof typeof TONOS_AVISO;
  icono?: LucideIcon;
  /** Los errores y bloqueos se anuncian al lector de pantalla */
  alerta?: boolean;
  children: React.ReactNode;
}

export const Aviso: React.FC<AvisoProps> = ({ tono = 'info', icono, alerta = false, children }) => {
  const Icono = icono ?? TONOS_AVISO[tono].icono;
  return (
    <div
      role={alerta ? 'alert' : undefined}
      className={cn('flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm', TONOS_AVISO[tono].clase)}
    >
      <Icono className="w-5 h-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
};

/** Tarjeta blanca de una sección, con número de paso opcional. */
export const Seccion: React.FC<{ titulo?: string; paso?: number; className?: string; children: React.ReactNode }> = ({
  titulo,
  paso,
  className,
  children,
}) => (
  <section
    className={cn('flex flex-col gap-2.5 rounded-2xl border border-aurea-champagne/80 bg-white p-3 shadow-sm', className)}
  >
    {titulo && (
      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cobre-700">
        {paso !== undefined && (
          <span className="w-6 h-6 shrink-0 rounded-full bg-aurea-navy text-aurea-champagne grid place-items-center">
            {paso}
          </span>
        )}
        {titulo}
      </h3>
    )}
    {children}
  </section>
);
