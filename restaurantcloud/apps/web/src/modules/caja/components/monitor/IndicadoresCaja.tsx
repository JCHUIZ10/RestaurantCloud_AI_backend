import React from 'react';
import { Armchair, Banknote, BellRing, HandCoins, Timer, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { CajaMetricasPosDTO, MesaCajaMonitorDTO } from '@/types/caja';
import { cn, formatPEN } from '@/shared/utils';
import { MINUTOS_ESPERA_CRITICA, nombreMesa } from './estadosMesaCaja';

interface IndicadoresCajaProps {
  metricas: CajaMetricasPosDTO;
  mesas: MesaCajaMonitorDTO[];
  montoApertura: number;
}

const Tarjeta: React.FC<{
  rotulo: string;
  icono: LucideIcon;
  franja: string;
  capsula: string;
  className?: string;
  children: React.ReactNode;
}> = ({ rotulo, icono: Icono, franja, capsula, className, children }) => (
  <div
    className={cn(
      'relative overflow-hidden rounded-xl bg-white border border-aurea-champagne/70 p-4 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]',
      className
    )}
  >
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

export const IndicadoresCaja: React.FC<IndicadoresCajaProps> = ({ metricas, mesas, montoApertura }) => {
  const sumar = (estado: MesaCajaMonitorDTO['estado']) =>
    mesas.filter((m) => m.estado === estado).reduce((total, m) => total + m.total_consumo, 0);
  const montoPedida = sumar('cuenta_pedida');
  const montoConsumo = sumar('ocupada');
  const montoMesas = montoPedida + montoConsumo;
  const porcentajePedida = montoMesas > 0 ? (montoPedida / montoMesas) * 100 : 0;

  const mayorEspera = mesas
    .filter((m) => m.estado === 'cuenta_pedida')
    .sort((a, b) => (b.minutos_espera_cuenta ?? 0) - (a.minutos_espera_cuenta ?? 0))[0];
  const esperaCritica = (mayorEspera?.minutos_espera_cuenta ?? 0) >= MINUTOS_ESPERA_CRITICA;

  const variacion = metricas.efectivo_en_caja - montoApertura;
  const IconoVariacion = variacion < 0 ? TrendingDown : TrendingUp;

  return (
    <section
      aria-label="Indicadores de caja"
      className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-[1.6fr_1fr_1fr_1fr] gap-3"
    >
      <div className="col-span-2 md:col-span-3 xl:col-span-1 rounded-2xl bg-marino text-aurea-ivory p-4">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-white/10 text-aurea-champagne" aria-hidden="true">
            <HandCoins className="w-5 h-5" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wide">Por cobrar</h2>
        </div>
        <p className="font-serif font-bold text-4xl sm:text-5xl mt-3 leading-none tabular-nums">
          {formatPEN(metricas.monto_por_cobrar)}
        </p>
        <div className="flex h-2 rounded-full overflow-hidden mt-3 gap-0.5 bg-white/10" aria-hidden="true">
          <span className="bg-estado-alerta-400" style={{ width: `${porcentajePedida}%` }} />
          {montoConsumo > 0 && <span className="flex-1 bg-aurea-champagne/50" />}
        </div>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs mt-2 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-estado-alerta-400" aria-hidden="true" />
            Cuenta pedida {formatPEN(montoPedida)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-aurea-champagne/50" aria-hidden="true" />
            En consumo {formatPEN(montoConsumo)}
          </span>
        </div>
      </div>

      <Tarjeta rotulo="Cuentas pedidas" icono={BellRing} franja="bg-estado-alerta-500" capsula="bg-estado-alerta-100 text-estado-alerta-700">
        <p className="mt-3 leading-none">
          <span className="font-serif font-bold text-4xl tabular-nums">{metricas.mesas_cuenta_pedida}</span>{' '}
          <span className="text-sm font-medium text-aurea-navy/70">
            {metricas.mesas_cuenta_pedida === 1 ? 'mesa' : 'mesas'}
          </span>
        </p>
        {mayorEspera && (
          <p
            className={cn(
              'mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
              esperaCritica
                ? 'bg-estado-error-100 text-estado-error-800'
                : 'bg-estado-alerta-100 text-estado-alerta-800'
            )}
          >
            <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {nombreMesa(mayorEspera.numero)} espera {mayorEspera.minutos_espera_cuenta ?? 0} min
          </p>
        )}
      </Tarjeta>

      <Tarjeta rotulo="En gaveta" icono={Banknote} franja="bg-estado-ok-500" capsula="bg-estado-ok-100 text-estado-ok-700">
        <p className="font-serif font-bold text-2xl sm:text-3xl mt-3 leading-none tabular-nums">
          {formatPEN(metricas.efectivo_en_caja)}
        </p>
        <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 text-xs mt-3 pt-2 border-t border-cobre-200 tabular-nums">
          <span className="text-aurea-navy/70">
            Fondo <b className="text-aurea-navy">{formatPEN(montoApertura)}</b>
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-semibold',
              variacion < 0 ? 'text-estado-error-700' : 'text-estado-ok-700'
            )}
          >
            <IconoVariacion className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sr-only">Variación del turno:</span>
            {formatPEN(variacion)}
          </span>
        </div>
      </Tarjeta>

      <Tarjeta rotulo="Ocupación" icono={Armchair} franja="bg-aurea-copper" capsula="bg-cobre-100 text-cobre-700" className="col-span-2 md:col-span-1">
        <div className="flex items-center gap-3 mt-3">
          <div className="relative w-16 h-16 shrink-0">
            <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90" fill="none" strokeWidth="4" aria-hidden="true">
              <circle cx="18" cy="18" r="15.9155" className="stroke-cobre-100" />
              {metricas.porcentaje_ocupacion > 0 && (
                <circle
                  cx="18"
                  cy="18"
                  r="15.9155"
                  className="stroke-cobre-500"
                  strokeLinecap="round"
                  strokeDasharray={`${metricas.porcentaje_ocupacion} 100`}
                />
              )}
            </svg>
            <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums">
              {metricas.porcentaje_ocupacion}%
            </span>
          </div>
          <p className="text-xs text-aurea-navy/70">
            <b className="block font-serif text-2xl text-aurea-navy tabular-nums">
              {metricas.mesas_ocupadas_count} de {metricas.total_mesas_count}
            </b>
            mesas en uso
          </p>
        </div>
      </Tarjeta>
    </section>
  );
};
