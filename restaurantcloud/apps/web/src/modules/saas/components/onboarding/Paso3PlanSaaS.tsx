import React from 'react';
import {
  CreditCard,
  Check,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Store,
  LayoutGrid,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/shared/utils';
import type { PlanSaaSDTO } from '@/types/saasTenants';
import { esPeriodoValido, validarPaso3 } from './validacionPasos';
import { PanelPaso } from './PanelPaso';
import { BORDE, BORDE_ERROR, CAMPO, ERROR_CAMPO, ETIQUETA } from './estilos';

const CICLOS = [
  { id: 'mensual', etiqueta: 'Mensual' },
  { id: 'anual', etiqueta: 'Anual · 2 meses gratis' },
] as const;

interface Paso3PlanSaaSProps {
  /** Catálogo de planes activos (GET /saas/planes) */
  planes: PlanSaaSDTO[];
  cargandoPlanes: boolean;
  errorPlanes: string | null;
  onReintentarPlanes: () => void;
  planId: number;
  ciclo: 'mensual' | 'anual';
  fechaInicio: string;
  fechaFinPeriodo: string;
  onChange: (fields: {
    planId?: number;
    ciclo?: 'mensual' | 'anual';
    fechaInicio?: string;
    fechaFinPeriodo?: string;
  }) => void;
  onAnterior: () => void;
  onSiguiente: () => void;
}

export const Paso3PlanSaaS: React.FC<Paso3PlanSaaSProps> = ({
  planes,
  cargandoPlanes,
  errorPlanes,
  onReintentarPlanes,
  planId,
  ciclo,
  fechaInicio,
  fechaFinPeriodo,
  onChange,
  onAnterior,
  onSiguiente,
}) => {
  const periodoValido = esPeriodoValido(fechaInicio, fechaFinPeriodo);
  const planExiste = planes.some((plan) => plan.id === planId);
  const esValido =
    planExiste &&
    validarPaso3({
      plan_id: planId,
      fecha_inicio: fechaInicio,
      fecha_fin_periodo: fechaFinPeriodo,
    });
  // Se recomienda el plan intermedio del catálogo (ordenado por id en el backend)
  const planRecomendadoId = planes.length >= 3 ? planes[Math.floor(planes.length / 2)].id : null;

  return (
    <PanelPaso
      icono={CreditCard}
      titulo="Plan y vigencia"
      descripcion="Qué contrata la empresa y hasta cuándo."
      pie={
        <>
          <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />} onClick={onAnterior}>
            Propietario
          </Button>
          <Button disabled={!esValido} onClick={onSiguiente}>
            Continuar al pago
            <ArrowRight className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
          </Button>
        </>
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p id="alta-ciclo" className="text-sm font-bold text-aurea-navy">Ciclo de facturación</p>
        <div role="group" aria-labelledby="alta-ciclo" className="flex rounded-xl bg-champan-100 p-1">
          {CICLOS.map(({ id, etiqueta }) => (
            <button
              key={id}
              type="button"
              aria-pressed={ciclo === id}
              onClick={() => onChange({ ciclo: id })}
              className={cn(
                'flex-1 min-h-9 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors cursor-pointer',
                ciclo === id ? 'bg-aurea-navy text-aurea-ivory shadow-sm' : 'text-aurea-navy/70 hover:bg-white hover:text-aurea-navy'
              )}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      </div>

      {errorPlanes && !cargandoPlanes && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-estado-error-200 bg-estado-error-50 p-4 text-sm text-estado-error-800"
        >
          <p className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            {errorPlanes}
          </p>
          <Button variant="outline" size="sm" leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />} onClick={onReintentarPlanes}>
            Reintentar
          </Button>
        </div>
      )}

      {cargandoPlanes && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" aria-busy="true" aria-label="Cargando planes">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-2xl border-2 border-aurea-champagne/60 p-4 motion-safe:animate-pulse">
              <div className="h-5 w-24 rounded bg-champan-100" />
              <div className="h-8 w-32 rounded bg-champan-100" />
              <div className="h-3 w-full rounded bg-champan-100" />
              <div className="h-3 w-3/4 rounded bg-champan-100" />
            </div>
          ))}
        </div>
      )}

      {!cargandoPlanes && planes.length > 0 && (
        <fieldset className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
          <legend className="sr-only">Plan contratado</legend>
          {planes.map((plan) => {
            const seleccionado = planId === plan.id;
            const precio = ciclo === 'anual' ? plan.precio_anual : plan.precio_mensual;
            const limites = [
              { icono: Store, valor: plan.max_locales, texto: 'sedes' },
              { icono: LayoutGrid, valor: plan.max_mesas, texto: 'mesas' },
              { icono: Users, valor: plan.max_usuarios, texto: 'cuentas de personal' },
            ];

            return (
              <label
                key={plan.id}
                className={cn(
                  'relative flex flex-col rounded-2xl border-2 p-4 cursor-pointer transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-aurea-copper/50',
                  seleccionado
                    ? 'border-aurea-navy bg-champan-100/50 shadow-md'
                    : 'border-aurea-champagne/70 bg-white hover:border-aurea-copper hover:shadow-md motion-safe:hover:-translate-y-0.5'
                )}
              >
                <input
                  type="radio"
                  name="alta-plan"
                  className="sr-only"
                  checked={seleccionado}
                  onChange={() => onChange({ planId: plan.id })}
                />
                {plan.id === planRecomendadoId && (
                  <span className="absolute -top-3 right-3 rounded-full bg-aurea-copper px-2.5 py-0.5 text-xs font-bold text-aurea-navy">
                    Recomendado
                  </span>
                )}
                <span className="flex items-center justify-between gap-2">
                  <span className="font-serif text-lg text-aurea-navy">{plan.nombre}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-full border-2',
                      seleccionado ? 'border-aurea-navy bg-aurea-navy text-white' : 'border-aurea-champagne'
                    )}
                  >
                    {seleccionado && <Check className="w-3 h-3" />}
                  </span>
                </span>
                <span className="mt-2 whitespace-nowrap">
                  <span className="font-serif text-2xl 2xl:text-3xl text-aurea-navy">S/ {precio.toLocaleString('es-PE')}</span>
                  <span className="text-xs text-aurea-navy/60">{ciclo === 'anual' ? ' / año' : ' / mes'}</span>
                </span>
                {plan.descripcion && <span className="mt-1 text-xs text-aurea-navy/65">{plan.descripcion}</span>}
                <span className="mt-3 block space-y-2 border-t border-aurea-champagne/60 pt-3 text-sm">
                  {limites.map(({ icono: Icono, valor, texto }) => (
                    <span key={texto} className="flex items-center gap-2">
                      <Icono className="w-4 h-4 shrink-0 text-cobre-500" aria-hidden="true" />
                      <span>
                        <strong className="tabular-nums">{valor}</strong> {texto}
                      </span>
                    </span>
                  ))}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}

      {!cargandoPlanes && planes.length > 0 && !planExiste && (
        <p role="alert" className={ERROR_CAMPO}>
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          Selecciona uno de los planes disponibles para continuar.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="alta-inicio" className={ETIQUETA}>Inicio de vigencia</label>
          <input
            id="alta-inicio"
            type="date"
            value={fechaInicio}
            onChange={(e) => onChange({ fechaInicio: e.target.value })}
            className={cn(CAMPO, BORDE)}
          />
        </div>
        <div>
          <label htmlFor="alta-fin" className={ETIQUETA}>Fin del periodo</label>
          <input
            id="alta-fin"
            type="date"
            value={fechaFinPeriodo}
            min={fechaInicio || undefined}
            onChange={(e) => onChange({ fechaFinPeriodo: e.target.value })}
            aria-invalid={!periodoValido}
            aria-describedby={!periodoValido ? 'error-periodo-contrato' : undefined}
            className={cn(CAMPO, periodoValido ? BORDE : BORDE_ERROR)}
          />
        </div>
        {!periodoValido && (
          <p id="error-periodo-contrato" role="alert" className={cn(ERROR_CAMPO, 'sm:col-span-2 mt-0')}>
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!fechaInicio || !fechaFinPeriodo
              ? 'Indica la fecha de inicio y la de fin del periodo contratado.'
              : 'La fecha de fin debe ser posterior a la fecha de inicio.'}
          </p>
        )}
      </div>
    </PanelPaso>
  );
};
