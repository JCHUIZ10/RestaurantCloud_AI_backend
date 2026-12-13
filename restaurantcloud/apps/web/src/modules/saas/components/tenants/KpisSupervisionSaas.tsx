import React from 'react';
import { AlertTriangle, Building2, CheckCircle2, Clock, Store, TrendingUp, type LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { cn } from '@/shared/utils';
import type { MetricasSaaSResumenDTO } from '@/types/saasTenants';

interface KpisSupervisionSaasProps {
  metricas?: MetricasSaaSResumenDTO;
  cargando?: boolean;
}

const GRILLA = 'grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-[1.35fr_repeat(4,minmax(0,1fr))] gap-3 sm:gap-4';

const soles = (monto: number) =>
  monto.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Elevación al pasar el cursor; la comparten las cinco tarjetas
const ELEVA = 'transition-all duration-200 hover:shadow-xl hover:shadow-aurea-navy/15 motion-safe:hover:-translate-y-1';

const TONOS = {
  navy: {
    caja: 'border-aurea-champagne/70 hover:border-cobre-400 hover:bg-cobre-50',
    etiqueta: 'text-aurea-navy/70',
    icono: 'bg-cobre-100 text-cobre-600 group-hover:bg-aurea-navy group-hover:text-aurea-champagne',
    valor: 'text-aurea-navy',
  },
  ok: {
    caja: 'border-estado-ok-100 hover:border-estado-ok-400 hover:bg-estado-ok-50',
    etiqueta: 'text-estado-ok-700',
    icono: 'bg-estado-ok-100 text-estado-ok-700 group-hover:bg-estado-ok-600 group-hover:text-white',
    valor: 'text-estado-ok-700',
  },
  alerta: {
    caja: 'border-estado-alerta-300 border-l-4 border-l-estado-alerta-500 hover:border-estado-alerta-500 hover:bg-estado-alerta-50',
    etiqueta: 'text-estado-alerta-700',
    icono: 'bg-estado-alerta-500 text-white group-hover:bg-estado-alerta-600',
    valor: 'text-estado-alerta-700',
  },
};

interface IndicadorProps {
  icono: LucideIcon;
  etiqueta: string;
  valor: number;
  unidad?: string;
  detalle: string;
  tono?: keyof typeof TONOS;
}

const Indicador: React.FC<IndicadorProps> = ({ icono: Icono, etiqueta, valor, unidad, detalle, tono = 'navy' }) => {
  const t = TONOS[tono];
  return (
    <div className={cn('group bg-white rounded-2xl border p-4 shadow-sm flex flex-col justify-between gap-1 min-w-0', ELEVA, t.caja)}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-xs font-semibold uppercase tracking-wider truncate', t.etiqueta)}>{etiqueta}</p>
        <span
          className={cn('w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors', t.icono)}
          aria-hidden="true"
        >
          <Icono className="w-5 h-5" />
        </span>
      </div>
      <p className="flex items-baseline gap-2 min-w-0">
        <span className={cn('font-serif text-3xl 2xl:text-4xl tabular-nums', t.valor)}>{valor}</span>
        {unidad && <span className="text-xs text-aurea-navy/60 truncate">{unidad}</span>}
      </p>
      <p className="text-xs text-aurea-navy/70 truncate">{detalle}</p>
    </div>
  );
};

export const KpisSupervisionSaas: React.FC<KpisSupervisionSaasProps> = ({
  metricas,
  cargando = false,
}) => {
  if (!metricas) {
    if (!cargando) return null;
    return (
      <div className={GRILLA}>
        <Skeleton className="h-32 col-span-2 lg:col-span-4 xl:col-span-1" />
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  const porcentajeActivas =
    metricas.total_empresas > 0
      ? ((metricas.suscripciones_activas / metricas.total_empresas) * 100).toFixed(1)
      : '0.0';
  const enGracia = metricas.suscripciones_en_gracia;

  return (
    <div className={GRILLA}>
      {/* Cifra protagonista: único bloque oscuro de la pantalla */}
      <div
        className={cn(
          'col-span-2 lg:col-span-4 xl:col-span-1 bg-marino rounded-2xl p-5 text-aurea-ivory shadow-lg flex flex-col justify-between gap-2 min-w-0 ring-aurea-copper hover:ring-2',
          ELEVA
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-aurea-champagne">Ingreso mensual</p>
          <span className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-aurea-champagne shrink-0" aria-hidden="true">
            <TrendingUp className="w-4 h-4" />
          </span>
        </div>
        <p className="font-serif text-3xl 2xl:text-4xl text-aurea-champagne tabular-nums">
          <span className="text-lg">S/ </span>
          {soles(metricas.mrr_total_pen)}
        </p>
        <p className="text-xs flex items-center gap-1.5 text-aurea-ivory/80">
          {metricas.mrr_en_riesgo_pen > 0 ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-estado-alerta-300 shrink-0" aria-hidden="true" />
              S/ {soles(metricas.mrr_en_riesgo_pen)} en riesgo
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-estado-ok-300 shrink-0" aria-hidden="true" />
              Sin montos en riesgo
            </>
          )}
        </p>
      </div>

      <Indicador
        icono={Building2}
        etiqueta="Empresas"
        valor={metricas.total_empresas}
        unidad="registradas"
        detalle={`+${metricas.nuevas_empresas_este_mes} este mes`}
      />
      <Indicador
        icono={CheckCircle2}
        etiqueta="Activas"
        valor={metricas.suscripciones_activas}
        unidad={`${porcentajeActivas} %`}
        detalle="Facturación al día"
        tono="ok"
      />
      <Indicador
        icono={Clock}
        etiqueta="En gracia"
        valor={enGracia}
        unidad={enGracia > 0 ? 'por cobrar' : undefined}
        detalle={enGracia > 0 ? 'Plazo de 5 días' : 'Sin cobros pendientes'}
        tono={enGracia > 0 ? 'alerta' : 'navy'}
      />
      <Indicador
        icono={Store}
        etiqueta="Sedes"
        valor={metricas.sedes_operativas_totales}
        unidad="activas"
        detalle={`${metricas.promedio_sedes_por_tenant} por empresa`}
      />
    </div>
  );
};
