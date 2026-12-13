import React from 'react';
import { Building2, CheckCircle2, RefreshCw, SearchX } from 'lucide-react';
import { Button, EstadoVacio } from '@/components/ui';

interface EstadoVacioTenantsProps {
  tabActiva: string;
  /** Hay pestaña, plan o búsqueda aplicados */
  conFiltros: boolean;
  onVerTodas: () => void;
  onRecargar: () => void;
}

export const EstadoVacioTenants: React.FC<EstadoVacioTenantsProps> = ({
  tabActiva,
  conFiltros,
  onVerTodas,
  onRecargar,
}) => {
  const sinCobrosPendientes = tabActiva === 'periodo_gracia';

  return (
    <EstadoVacio
      icono={sinCobrosPendientes ? CheckCircle2 : conFiltros ? SearchX : Building2}
      titulo={
        sinCobrosPendientes
          ? 'No hay empresas en período de gracia'
          : conFiltros
            ? 'Ninguna empresa coincide con los filtros'
            : 'Aún no hay empresas registradas'
      }
      descripcion={
        sinCobrosPendientes
          ? 'No se registran cobros pendientes en este momento.'
          : conFiltros
            ? 'Cambia la búsqueda, el plan o el estado seleccionado.'
            : 'Las empresas aparecerán aquí cuando se registren.'
      }
      accion={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="outline"
            onClick={onRecargar}
            leftIcon={<RefreshCw className="w-4 h-4 text-cobre-600" aria-hidden="true" />}
          >
            Actualizar
          </Button>
          {conFiltros && <Button onClick={onVerTodas}>Ver todas las empresas</Button>}
        </div>
      }
    />
  );
};
