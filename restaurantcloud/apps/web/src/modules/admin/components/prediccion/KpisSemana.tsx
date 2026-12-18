import React from 'react';
import { OctagonAlert, Store, Wallet, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { TotalesReposicionDTO } from '@/types/prediccion';
import { formatoSolesEntero } from './utilidades';

interface KpisSemanaProps {
  totales: TotalesReposicionDTO;
  /** Los totales ya vienen sin sumar la reserva */
  sinReserva?: boolean;
}

interface KpiProps {
  icono: LucideIcon;
  capsula: string;
  borde: string;
  etiqueta: string;
  valor: string | number;
  detalle: string;
  grande?: boolean;
}

const Kpi: React.FC<KpiProps> = ({ icono: Icono, capsula, borde, etiqueta, valor, detalle, grande }) => (
  <div className={cn('bg-white rounded-2xl border border-aurea-champagne/50 border-t-4 shadow-sm min-w-0 p-3 sm:p-4 flex flex-col gap-2.5', borde)}>
    <span className={cn('hidden sm:grid w-9 h-9 rounded-xl place-items-center', capsula)} aria-hidden="true">
      <Icono className="w-5 h-5" />
    </span>
    <div>
      <p className="text-xs font-semibold text-aurea-navy/70 whitespace-nowrap">{etiqueta}</p>
      <p className={cn('font-serif font-bold tabular-nums leading-none mt-1 whitespace-nowrap text-aurea-navy', grande ? 'text-xl sm:text-4xl' : 'text-xl sm:text-3xl')}>{valor}</p>
      <p className="hidden sm:block text-xs text-aurea-navy/60 mt-1.5">{detalle}</p>
    </div>
  </div>
);

/** Tres números para decidir: cuántos urgentes hay, cuánto costaría comprar todo lo sugerido y a cuántos proveedores. */
export const KpisSemana: React.FC<KpisSemanaProps> = ({ totales, sinReserva = false }) => (
  <section aria-label="Resumen de la semana" className="grid grid-cols-3 gap-3">
    <Kpi icono={OctagonAlert} capsula="bg-estado-error-50 text-estado-error-700" borde="border-t-estado-error-500" etiqueta="Urgentes" valor={totales.por_prioridad.urgente} detalle="no alcanzan para el primer día" grande />
    <Kpi icono={Wallet} capsula="bg-champan-100 text-cobre-700" borde="border-t-aurea-copper" etiqueta="Inversión" valor={formatoSolesEntero(totales.costo)} detalle={sinReserva ? 'estimada, sin reserva' : 'estimada, si compras todo lo sugerido'} />
    <Kpi icono={Store} capsula="bg-aurea-navy/5 text-aurea-navy" borde="border-t-aurea-navy" etiqueta="Proveedores" valor={totales.proveedores} detalle="para esta compra" />
  </section>
);
