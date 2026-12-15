import React from 'react';
import { Banknote, FileCheck2, Receipt, Wallet, type LucideIcon } from 'lucide-react';
import type { BalancePreArqueoDTO } from '@/types/caja';
import { cn, formatPEN } from '@/shared/utils';
import { esMedioVisible } from '../../utils/mediosVisibles';
import { MontoGrande } from './elementosCierre';
import { CLASE_TARJETA } from './estilosCierre';

interface IndicadoresCierreProps {
  balance: BalancePreArqueoDTO;
}

const Tarjeta: React.FC<{
  rotulo: string;
  icono: LucideIcon;
  franja: string;
  capsula: string;
  className?: string;
  children: React.ReactNode;
}> = ({ rotulo, icono: Icono, franja, capsula, className, children }) => (
  <div className={cn(CLASE_TARJETA, 'relative overflow-hidden p-4', className)}>
    <span className={cn('absolute inset-x-0 top-0 h-1', franja)} aria-hidden="true" />
    <div className="flex items-center gap-2">
      <span className={cn('w-10 h-10 shrink-0 rounded-xl grid place-items-center', capsula)} aria-hidden="true">
        <Icono className="w-5 h-5" />
      </span>
      <h2 className="text-xs font-bold uppercase tracking-wide">{rotulo}</h2>
    </div>
    {children}
  </div>
);

/** Cuatro cifras del turno: lo facturado, el efectivo que debe haber en la gaveta, el fondo y los documentos. */
export const IndicadoresCierre: React.FC<IndicadoresCierreProps> = ({ balance }) => {
  // Mismo criterio que la tabla de recaudación: si el servidor no trae el desglose se usa el cálculo previo
  const efectivoNeto = balance.efectivo_neto ?? balance.ingresos_efectivo - balance.egresos_devolucion_nc;
  const segmentos = [
    { clave: 'efectivo', monto: efectivoNeto, clase: 'bg-estado-ok-500', rotulo: 'Efectivo' },
    ...(esMedioVisible(balance.medios_visibles, 'tarjeta')
      ? [{ clave: 'tarjeta', monto: balance.tarjetas_pos_total, clase: 'bg-aurea-copper', rotulo: 'Tarjetas' }]
      : []),
    ...(esMedioVisible(balance.medios_visibles, 'billetera_digital')
      ? [{ clave: 'billetera', monto: balance.billeteras_total, clase: 'bg-aurea-champagne/60', rotulo: 'Yape / Plin' }]
      : []),
    ...(balance.otros_cobros_total > 0
      ? [{ clave: 'otros', monto: balance.otros_cobros_total, clase: 'bg-estado-info-400', rotulo: 'Otros' }]
      : []),
  ].filter((s) => s.monto > 0);
  const sumaSegmentos = segmentos.reduce((total, s) => total + s.monto, 0);

  const anulados = balance.comprobantes_anulados_count ?? 0;
  const notasCredito = balance.notas_credito_count ?? 0;
  const detalleDocumentos = [
    anulados > 0 ? `${anulados} ${anulados === 1 ? 'anulado' : 'anulados'}` : null,
    notasCredito > 0 ? `${notasCredito} ${notasCredito === 1 ? 'nota de crédito' : 'notas de crédito'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section aria-label="Indicadores del turno" className="grid grid-cols-2 xl:grid-cols-[1.5fr_1fr_1.1fr_1fr] gap-3">
      <div className="col-span-2 md:col-span-1 rounded-2xl bg-marino text-aurea-ivory p-4">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 shrink-0 rounded-xl grid place-items-center bg-white/10 text-aurea-champagne" aria-hidden="true">
            <Receipt className="w-5 h-5" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wide">Total facturado neto</h2>
        </div>
        <p className="mt-3">
          <MontoGrande valor={formatPEN(balance.total_facturado_neto)} className="text-4xl sm:text-5xl" />
        </p>
        {sumaSegmentos > 0 && (
          <div className="flex h-2 rounded-full overflow-hidden mt-3 gap-0.5 bg-white/10" aria-hidden="true">
            {segmentos.map((s) => (
              <span key={s.clave} className={s.clase} style={{ width: `${(s.monto / sumaSegmentos) * 100}%` }} />
            ))}
          </div>
        )}
        <p className="text-xs mt-2">
          {balance.total_comprobantes} {balance.total_comprobantes === 1 ? 'comprobante' : 'comprobantes'} en el turno
        </p>
      </div>

      <Tarjeta
        rotulo="Efectivo a contar"
        icono={Banknote}
        franja="bg-aurea-copper"
        capsula="bg-cobre-100 text-cobre-700"
        className="col-span-2 md:col-span-1 ring-2 ring-aurea-copper/50"
      >
        <p className="mt-3">
          <MontoGrande valor={formatPEN(balance.efectivo_esperado)} className="text-4xl" prefijo="text-cobre-700" />
        </p>
        <p className="text-xs text-aurea-navy/70 mt-3">Lo que debe haber en la gaveta</p>
      </Tarjeta>

      <Tarjeta rotulo="Fondo de apertura" icono={Wallet} franja="bg-estado-info-700" capsula="bg-estado-info-100 text-estado-info-700">
        <p className="mt-3">
          <MontoGrande valor={formatPEN(balance.monto_apertura)} className="text-3xl" prefijo="text-cobre-700" />
        </p>
        <p className="text-xs text-aurea-navy/70 mt-3">Cambio inicial</p>
      </Tarjeta>

      <Tarjeta rotulo="Documentos" icono={FileCheck2} franja="bg-estado-alerta-500" capsula="bg-estado-alerta-100 text-estado-alerta-700">
        <p className="font-serif font-bold text-3xl mt-3 leading-none tabular-nums">{balance.total_comprobantes}</p>
        <p className="text-xs text-aurea-navy/70 mt-3">{detalleDocumentos || 'Sin anulaciones'}</p>
      </Tarjeta>
    </section>
  );
};
