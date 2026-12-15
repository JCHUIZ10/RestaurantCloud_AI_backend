import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import { CAPSULA } from './estilosCierre';

interface TituloSeccionProps {
  icono: LucideIcon;
  titulo: string;
  tono?: keyof typeof CAPSULA;
  /** Elemento al extremo derecho (contador, etiqueta) */
  extra?: React.ReactNode;
  /** Nivel del encabezado según el lugar de la sección en la página */
  nivel?: 'h2' | 'h3';
}

/** Título de sección: icono en cápsula + título serif, con un extra opcional a la derecha. */
export const TituloSeccion: React.FC<TituloSeccionProps> = ({
  icono: Icono,
  titulo,
  tono = 'cobre',
  extra,
  nivel: Nivel = 'h2',
}) => (
  <div className="flex items-center gap-2">
    <span className={cn('w-8 h-8 shrink-0 rounded-lg grid place-items-center', CAPSULA[tono])} aria-hidden="true">
      <Icono className="w-4 h-4" />
    </span>
    <Nivel className="font-serif font-bold text-xl mr-auto leading-tight">{titulo}</Nivel>
    {extra}
  </div>
);

/** Etiqueta pequeña de dato en tarjetas: rótulo tenue y cifra destacada. */
export const DatoTarjeta: React.FC<{
  rotulo: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ rotulo, children, className }) => (
  <div className={cn('rounded-xl border border-aurea-champagne p-3', className)}>
    <p className="text-xs text-aurea-navy/70">{rotulo}</p>
    <p className="font-serif font-bold text-xl tabular-nums">{children}</p>
  </div>
);

/** Cifra con el prefijo de moneda más pequeño: «S/ 1,240.00». */
export const MontoGrande: React.FC<{
  valor: string;
  className?: string;
  prefijo?: string;
}> = ({ valor, className, prefijo = 'text-aurea-champagne' }) => {
  const sinMoneda = valor.replace(/^S\/\s*/, '');
  return (
    <span className={cn('font-serif font-bold tabular-nums leading-none', className)}>
      <span className={cn('text-[0.45em] mr-1', prefijo)}>S/</span>
      {sinMoneda}
    </span>
  );
};
