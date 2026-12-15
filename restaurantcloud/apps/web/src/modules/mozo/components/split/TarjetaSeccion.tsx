import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface TarjetaSeccionProps {
  icono: LucideIcon;
  titulo: string;
  accion?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** Tarjeta con cabecera usada por los dos pasos del reparto. */
export const TarjetaSeccion: React.FC<TarjetaSeccionProps> = ({
  icono: Icono,
  titulo,
  accion,
  className = '',
  children,
}) => (
  <section className={`rounded-2xl border border-cobre-200 bg-white shadow-sm overflow-hidden ${className}`}>
    <div className="shrink-0 flex flex-wrap items-center gap-2.5 px-3 py-2 min-h-12 border-b border-champan-200 bg-aurea-ivory">
      <span className="w-7 h-7 rounded-lg bg-champan-200 text-cobre-700 grid place-items-center" aria-hidden="true">
        <Icono className="w-4 h-4" />
      </span>
      <h3 className="text-sm font-bold text-aurea-navy mr-auto">{titulo}</h3>
      {accion}
    </div>
    {children}
  </section>
);
