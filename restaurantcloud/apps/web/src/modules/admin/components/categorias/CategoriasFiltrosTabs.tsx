import React from 'react';
import { Eye, EyeOff, Layers } from 'lucide-react';
import { CampoBusqueda, Pestanas } from '@/components/ui';

export type FiltroEstadoCategoria = 'todas' | 'activas' | 'ocultas';

interface CategoriasFiltrosTabsProps {
  filtroEstado: FiltroEstadoCategoria;
  onCambiarFiltroEstado: (estado: FiltroEstadoCategoria) => void;
  busqueda: string;
  onCambiarBusqueda: (texto: string) => void;
  conteos: {
    todas: number;
    activas: number;
    ocultas: number;
  };
}

/** Barra de filtros que se monta en la cabecera de la tabla de categorías. */
export const CategoriasFiltrosTabs: React.FC<CategoriasFiltrosTabsProps> = ({
  filtroEstado,
  onCambiarFiltroEstado,
  busqueda,
  onCambiarBusqueda,
  conteos,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <Pestanas
      etiqueta="Filtrar categorías por visibilidad"
      valor={filtroEstado}
      onCambiar={onCambiarFiltroEstado}
      opciones={[
        {
          valor: 'todas',
          etiqueta: 'Todas',
          conteo: conteos.todas,
          icono: Layers,
          colorIcono: 'bg-cobre-100 text-cobre-700',
        },
        {
          valor: 'activas',
          etiqueta: 'Visibles',
          conteo: conteos.activas,
          icono: Eye,
          colorIcono: 'bg-estado-ok-100 text-estado-ok-700',
        },
        {
          valor: 'ocultas',
          etiqueta: 'Ocultas',
          conteo: conteos.ocultas,
          icono: EyeOff,
          colorIcono: 'bg-estado-alerta-100 text-estado-alerta-700',
        },
      ]}
    />
    <CampoBusqueda
      valor={busqueda}
      onCambiar={onCambiarBusqueda}
      placeholder="Buscar categoría"
      etiqueta="Buscar categoría"
      className="w-full sm:w-72"
    />
  </div>
);
