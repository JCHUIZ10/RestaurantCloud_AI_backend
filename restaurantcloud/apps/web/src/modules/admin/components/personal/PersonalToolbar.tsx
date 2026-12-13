import React from 'react';
import { Users } from 'lucide-react';
import { MetricasPersonalDTO } from '@/types/admin';
import { CampoBusqueda, Pestanas } from '@/components/ui';
import { cn } from '@/shared/utils';
import { ORDEN_ROLES, ROLES_PERSONAL } from './rolesPersonal';

interface PersonalToolbarProps {
  busqueda: string;
  onBusquedaChange: (val: string) => void;
  rolSeleccionado: string;
  onRolChange: (rol: string) => void;
  estadoSeleccionado: string;
  onEstadoChange: (estado: string) => void;
  metricas?: MetricasPersonalDTO;
}

/** Roles como pestañas y, debajo, búsqueda y estado; va dentro de la tarjeta de la tabla. */
export const PersonalToolbar: React.FC<PersonalToolbarProps> = ({
  busqueda,
  onBusquedaChange,
  rolSeleccionado,
  onRolChange,
  estadoSeleccionado,
  onEstadoChange,
  metricas,
}) => {
  const conteos: Record<string, number | undefined> = {
    todos: metricas?.total_empleados,
    mozo: metricas?.mozos_activos,
    cocina: metricas?.cocina_activos,
    cajero: metricas?.cajeros_activos,
  };

  const roles = [
    { valor: 'todos', etiqueta: 'Todo el equipo', Icono: Users, color: 'text-cobre-600' },
    ...ORDEN_ROLES.map((rol) => ({
      valor: rol as string,
      etiqueta: ROLES_PERSONAL[rol].etiqueta,
      Icono: ROLES_PERSONAL[rol].icono,
      color: ROLES_PERSONAL[rol].iconoColor,
    })),
  ];

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filtrar por rol" className="flex gap-1 overflow-x-auto border-b border-cobre-200">
        {roles.map(({ valor, etiqueta, Icono, color }) => {
          const activa = rolSeleccionado === valor;
          return (
            <button
              key={valor}
              type="button"
              aria-pressed={activa}
              onClick={() => onRolChange(valor)}
              className={cn(
                'min-h-12 inline-flex items-center gap-2 px-4 rounded-t-xl border-b-[3px] text-sm whitespace-nowrap transition-colors',
                activa
                  ? 'border-aurea-navy bg-cobre-50 text-aurea-navy font-bold'
                  : 'border-transparent text-aurea-navy/60 font-medium hover:text-aurea-navy hover:bg-cobre-50/60'
              )}
            >
              <Icono className={cn('w-4 h-4', color)} aria-hidden="true" />
              {etiqueta}
              {conteos[valor] !== undefined && (
                <span
                  className={cn(
                    'min-w-6 px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums',
                    activa ? 'bg-aurea-navy text-aurea-champagne' : 'bg-aurea-champagne/40 text-aurea-navy'
                  )}
                >
                  {conteos[valor]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <CampoBusqueda
          valor={busqueda}
          onCambiar={onBusquedaChange}
          placeholder="Buscar por nombre, correo o celular"
          etiqueta="Buscar personal"
          className="lg:flex-1"
        />
        <Pestanas
          etiqueta="Filtrar por estado"
          valor={estadoSeleccionado}
          onCambiar={onEstadoChange}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos' },
            { valor: 'activo', etiqueta: 'Activos', punto: 'bg-estado-ok-500' },
            { valor: 'inactivo', etiqueta: 'Inactivos', punto: 'bg-tinta-400' },
          ]}
          className="self-start lg:self-auto shrink-0"
        />
      </div>
    </div>
  );
};
