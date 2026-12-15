import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';

/** Tarjeta blanca con borde cobre y sombra cálida: separa los bloques del fondo marfil. */
export const CLASE_TARJETA = 'rounded-xl border border-cobre-300 bg-white shadow-[0_1px_3px_rgba(156,103,54,0.25)]';

/** Campos de formulario: borde cobre medio para que el contorno se distinga sobre el blanco. */
export const CLASE_CAMPO =
  'w-full rounded-xl border border-cobre-500 bg-white text-sm text-aurea-navy placeholder:text-aurea-navy/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-aurea-navy/40';

/** Botones secundarios con contorno de 2 px (se pasan como className a Button variant="outline"). */
export const CLASE_BOTON_CONTORNO = 'border-2 border-cobre-500 hover:border-cobre-600';

export const TituloSeccion: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={cn('text-xs font-bold uppercase tracking-wide text-aurea-navy/80', className)}>{children}</h3>
);

interface AvisoFranjaProps {
  tono: 'alerta' | 'error' | 'ok';
  icono: LucideIcon;
  children: React.ReactNode;
  /** alert para errores que deben anunciarse de inmediato; status en los demás casos */
  rol?: 'alert' | 'status';
  className?: string;
}

const TONOS = {
  alerta: { caja: 'border-estado-alerta-400 bg-estado-alerta-50', franja: 'bg-estado-alerta-500', icono: 'text-estado-alerta-700' },
  error: { caja: 'border-estado-error-400 bg-estado-error-50', franja: 'bg-estado-error-500', icono: 'text-estado-error-700' },
  ok: { caja: 'border-estado-ok-400 bg-estado-ok-50', franja: 'bg-estado-ok-500', icono: 'text-estado-ok-700' },
};

/** Aviso con franja lateral de 4 px: color + icono + texto (regla A4). */
export const AvisoFranja: React.FC<AvisoFranjaProps> = ({ tono, icono: Icono, children, rol = 'status', className }) => {
  const t = TONOS[tono];
  return (
    <div
      role={rol}
      className={cn('relative overflow-hidden rounded-xl border p-3 pl-5 flex items-start gap-3 text-sm text-aurea-navy', t.caja, className)}
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', t.franja)} aria-hidden="true" />
      <Icono className={cn('w-5 h-5 mt-0.5 shrink-0', t.icono)} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};
