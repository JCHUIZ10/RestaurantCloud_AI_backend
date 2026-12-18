import React from 'react';
import { Info } from 'lucide-react';

/** Aclara que los precios son una estimación con el último precio registrado de cada insumo. */
export const NotaPrecios: React.FC = () => (
  <p className="flex items-start gap-2 rounded-xl bg-aurea-navy/5 border border-aurea-navy/10 px-3.5 py-2.5 text-xs text-aurea-navy/80">
    <Info className="w-4 h-4 mt-px shrink-0" aria-hidden="true" />
    <span>
      <strong className="text-aurea-navy">Los precios son estimados.</strong> Usamos el último precio que registraste de cada insumo y pueden cambiar cuando compres.
    </span>
  </p>
);
