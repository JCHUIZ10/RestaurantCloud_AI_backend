import React from 'react';
import { FileText, User, UserCheck } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import { formatPEN } from '@/shared/utils';
import { NOMBRE_COMPROBANTE, type CuentaFiscalItem } from './cuentaFiscal';

/** Cuánto se cobra, con sus impuestos. */
export const TotalCobro: React.FC<{ cuenta: CuentaFiscalItem }> = ({ cuenta }) => (
  <div className="rounded-2xl bg-marino text-aurea-ivory p-4">
    <p className="text-xs font-bold uppercase tracking-wide">Total a cobrar</p>
    <p className="font-serif font-bold text-4xl md:text-5xl tabular-nums leading-none mt-2">{formatPEN(cuenta.total_neto)}</p>
    <p className="flex flex-wrap justify-between gap-2 text-xs mt-3 pt-3 border-t border-white/15 tabular-nums">
      <span>Base {formatPEN(cuenta.base_imponible)}</span>
      <span>IGV 18% {formatPEN(cuenta.igv)}</span>
    </p>
  </div>
);

/** Qué se emite y a nombre de quién. */
export const DatosComprobante: React.FC<{ cuenta: CuentaFiscalItem }> = ({ cuenta }) => (
  <div className="rounded-xl border border-aurea-champagne p-3">
    <p className="flex items-center gap-2 text-sm font-bold">
      <FileText className="w-4 h-4 shrink-0 text-cobre-600" aria-hidden="true" />
      {NOMBRE_COMPROBANTE[cuenta.tipo_comprobante]}
    </p>
    <p className="text-xs text-aurea-navy/70 mt-0.5">{cuenta.serie_numero}</p>
    <div className="border-t border-cobre-200 mt-2 pt-2 space-y-1">
      <p className="text-sm font-semibold">{cuenta.titular}</p>
      <p className="text-xs text-aurea-navy/70">
        {cuenta.numero_documento ? `${cuenta.tipo_documento}: ${cuenta.numero_documento}` : 'Sin documento'}
      </p>
      <EstadoBadge tono="info" icono={cuenta.cliente_encontrado_en_bd ? UserCheck : User}>
        {cuenta.cliente_encontrado_en_bd ? 'Cliente registrado' : 'Sin cliente registrado'}
      </EstadoBadge>
    </div>
  </div>
);
