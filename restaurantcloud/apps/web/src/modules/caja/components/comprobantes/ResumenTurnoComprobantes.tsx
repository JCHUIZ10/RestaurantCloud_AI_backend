import React from 'react';
import { Banknote, FileMinus2, Receipt, type LucideIcon } from 'lucide-react';
import { formatPEN, cn } from '@/shared/utils';
import type { MedioPagoCodigo, ResumenTurnoComprobantesDTO } from '@/types/caja';
import { MEDIOS_PAGO } from '../cobro/mediosPago';

const TRAMO_MEDIO: Record<MedioPagoCodigo, string> = {
  efectivo: 'bg-estado-ok-500',
  tarjeta: 'bg-aurea-copper',
  billetera_digital: 'bg-aurea-champagne/50',
};

const Tarjeta: React.FC<{
  icono: LucideIcon;
  rotulo: string;
  tono: string;
  franja: string;
  monto: number;
  nota: string;
}> = ({ icono: Icono, rotulo, tono, franja, monto, nota }) => (
  <div className="relative overflow-hidden p-4 rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
    <span className={cn('absolute inset-x-0 top-0 h-1', franja)} />
    <div className="flex items-center gap-2">
      <span className={cn('w-10 h-10 rounded-xl grid place-items-center shrink-0', tono)}>
        <Icono className="w-5 h-5" aria-hidden="true" />
      </span>
      <span className="text-xs font-bold uppercase tracking-wide">{rotulo}</span>
    </div>
    <p className="font-serif font-bold text-xl sm:text-3xl mt-3 tabular-nums leading-none">{formatPEN(monto)}</p>
    <p className="text-xs text-aurea-navy/70 mt-3">{nota}</p>
  </div>
);

interface ResumenTurnoComprobantesProps {
  resumen: ResumenTurnoComprobantesDTO;
  medioActivo: 'todos' | MedioPagoCodigo;
  onSeleccionarMedio: (medio: 'todos' | MedioPagoCodigo) => void;
}

/**
 * Resumen del turno por medio de pago. Los montos no dependen de los filtros de la tabla;
 * pulsar un medio filtra el listado (y volver a pulsarlo quita el filtro).
 */
export const ResumenTurnoComprobantes: React.FC<ResumenTurnoComprobantesProps> = ({
  resumen,
  medioActivo,
  onSeleccionarMedio,
}) => {
  // Solo los medios activos de la sede (o con cobros en este turno)
  const medios = resumen.por_medio.filter((medio) => medio.mostrar);
  const totalMedios = medios.reduce((suma, medio) => suma + Math.max(0, medio.neto), 0);

  return (
    <section aria-label="Resumen del turno" className="grid grid-cols-2 xl:grid-cols-[1.5fr_1fr_1fr_1.4fr] gap-3">
      <div className="col-span-2 md:col-span-1 rounded-2xl bg-marino text-aurea-ivory p-4">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-white/10 text-aurea-champagne shrink-0">
            <Receipt className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="text-xs font-bold uppercase tracking-wide">Total facturado neto</span>
        </div>
        <p className="font-serif font-bold text-4xl sm:text-5xl mt-3 tabular-nums leading-none">
          {formatPEN(resumen.total_neto)}
        </p>
        <div className="flex h-2 rounded-full overflow-hidden mt-3 gap-0.5 bg-white/10" aria-hidden="true">
          {totalMedios > 0 &&
            medios.map((medio) => (
              <span
                key={medio.codigo}
                className={TRAMO_MEDIO[medio.codigo]}
                style={{ width: `${(Math.max(0, medio.neto) / totalMedios) * 100}%` }}
              />
            ))}
        </div>
        <p className="text-xs mt-2">
          {resumen.vigentes_count} {resumen.vigentes_count === 1 ? 'comprobante vigente' : 'comprobantes vigentes'}
        </p>
      </div>

      <Tarjeta
        icono={Banknote}
        rotulo="En gaveta"
        tono="bg-estado-ok-100 text-estado-ok-700"
        franja="bg-estado-ok-500"
        monto={resumen.efectivo_gaveta}
        nota="Fondo + cobros − devoluciones"
      />
      <Tarjeta
        icono={FileMinus2}
        rotulo="Extornado con NC"
        tono="bg-estado-error-100 text-estado-error-700"
        franja="bg-estado-error-600"
        monto={resumen.notas_credito.monto}
        nota={`${resumen.notas_credito.count} ${resumen.notas_credito.count === 1 ? 'nota de crédito' : 'notas de crédito'}`}
      />

      <div className="col-span-2 md:col-span-1 relative overflow-hidden p-4 rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-aurea-copper" />
        <p className="text-xs font-bold uppercase tracking-wide mb-1">Cobros por medio</p>
        {medios.map((medio) => {
          const { icono: Icono, tono } = MEDIOS_PAGO[medio.codigo];
          const activo = medioActivo === medio.codigo;

          return (
            <button
              key={medio.codigo}
              type="button"
              aria-pressed={activo}
              onClick={() => onSeleccionarMedio(activo ? 'todos' : medio.codigo)}
              className={cn(
                'min-h-11 w-full flex items-center gap-2 rounded-lg px-2 text-left transition-colors',
                activo ? 'bg-cobre-100' : 'hover:bg-aurea-champagne/25'
              )}
            >
              <span className={cn('w-7 h-7 rounded-lg grid place-items-center shrink-0', tono)}>
                <Icono className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold mr-auto">
                {medio.nombre}{' '}
                <span className="text-xs font-normal text-aurea-navy/70">
                  · {medio.operaciones} {medio.operaciones === 1 ? 'cobro' : 'cobros'}
                </span>
              </span>
              <span className="text-sm font-bold tabular-nums whitespace-nowrap">{formatPEN(medio.neto)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
