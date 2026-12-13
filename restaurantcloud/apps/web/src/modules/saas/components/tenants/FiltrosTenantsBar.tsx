import React from 'react';
import { Archive, Ban, Building2, CheckCircle2, Clock } from 'lucide-react';
import { CampoBusqueda, Pestanas, type OpcionPestana } from '@/components/ui';
import type { ParametrosFiltroTenants, MetricasSaaSResumenDTO } from '@/types/saasTenants';

type TabEstado = ParametrosFiltroTenants['tab_estado'];

interface FiltrosTenantsBarProps {
  filtros: ParametrosFiltroTenants;
  onFiltrosChange: (nuevosFiltros: Partial<ParametrosFiltroTenants>) => void;
  metricas?: MetricasSaaSResumenDTO;
  /** Texto del buscador controlado por el padre (permite aplicar la búsqueda con retardo) */
  valorBusqueda: string;
  onBusquedaChange: (texto: string) => void;
}

export const FiltrosTenantsBar: React.FC<FiltrosTenantsBarProps> = ({
  filtros,
  onFiltrosChange,
  metricas,
  valorBusqueda,
  onBusquedaChange,
}) => {
  const tabs: OpcionPestana<TabEstado>[] = [
    {
      valor: 'todos',
      etiqueta: 'Todas',
      conteo: metricas?.total_empresas,
      icono: Building2,
      colorIcono: 'bg-cobre-100 text-cobre-700',
    },
    {
      valor: 'activa',
      etiqueta: 'Activas',
      conteo: metricas?.suscripciones_activas,
      icono: CheckCircle2,
      colorIcono: 'bg-estado-ok-100 text-estado-ok-700',
    },
    {
      valor: 'periodo_gracia',
      etiqueta: 'En gracia',
      conteo: metricas?.suscripciones_en_gracia,
      icono: Clock,
      colorIcono: 'bg-estado-alerta-100 text-estado-alerta-700',
    },
    {
      valor: 'suspendida',
      etiqueta: 'Suspendidas',
      conteo: metricas?.suscripciones_suspendidas,
      icono: Ban,
      colorIcono: 'bg-estado-error-100 text-estado-error-700',
    },
    {
      valor: 'pendiente_baja',
      etiqueta: 'Baja',
      conteo: metricas?.suscripciones_pendiente_baja,
      icono: Archive,
      colorIcono: 'bg-tinta-100 text-tinta-600',
    },
  ];

  return (
    <div className="space-y-3">
      <Pestanas
        etiqueta="Filtrar por estado de suscripción"
        opciones={tabs}
        valor={filtros.tab_estado}
        onCambiar={(tab_estado) => onFiltrosChange({ tab_estado })}
        className="[&>button[aria-pressed=false]:hover]:bg-cobre-100"
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <CampoBusqueda
          valor={valorBusqueda}
          onCambiar={onBusquedaChange}
          placeholder="Buscar por razón social, nombre, RUC o código"
          etiqueta="Buscar empresas"
          className="flex-1 [&>input:hover]:border-aurea-copper"
        />
        <select
          value={filtros.plan_id ?? 'todos'}
          onChange={(e) =>
            onFiltrosChange({
              plan_id: e.target.value === 'todos' ? 'todos' : Number(e.target.value),
            })
          }
          aria-label="Filtrar por plan"
          className="w-full sm:w-52 min-h-tactil px-3 rounded-xl bg-white border border-aurea-champagne/70 shadow-sm cursor-pointer hover:border-aurea-copper hover:bg-cobre-50 text-base md:text-sm font-medium text-aurea-navy focus:outline-none focus:border-aurea-copper"
        >
          <option value="todos">Plan: Todos</option>
          <option value="1">Starter</option>
          <option value="2">Pro</option>
          <option value="3">Enterprise</option>
        </select>
      </div>
    </div>
  );
};
