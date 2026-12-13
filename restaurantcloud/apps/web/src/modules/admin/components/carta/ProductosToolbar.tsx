import React, { useState } from 'react';
import { CategoriaAdminDTO } from '@/types/admin';
import { Ban, CheckCircle2, Layers } from 'lucide-react';
import { Button, CampoBusqueda, FilaDesplazable, Pestanas } from '@/components/ui';

type Disponibilidad = 'todos' | 'disponible' | 'agotado';

interface ProductosToolbarProps {
  categorias: CategoriaAdminDTO[];
  categoriaSeleccionada: string; // 'todas' o id de categoría
  onSeleccionarCategoria: (id: string) => void;
  disponibilidadSeleccionada: Disponibilidad;
  onSeleccionarDisponibilidad: (disp: Disponibilidad) => void;
  busquedaActiva: string;
  onBuscar: (termino: string) => void;
  totalProductos: number;
  disponibles?: number;
  agotados?: number;
}

/** Filtros de la tabla de productos; va dentro de la tarjeta de la tabla. */
export const ProductosToolbar: React.FC<ProductosToolbarProps> = ({
  categorias,
  categoriaSeleccionada,
  onSeleccionarCategoria,
  disponibilidadSeleccionada,
  onSeleccionarDisponibilidad,
  busquedaActiva,
  onBuscar,
  totalProductos,
  disponibles,
  agotados,
}) => {
  const [terminoLocal, setTerminoLocal] = useState(busquedaActiva);

  // La búsqueda se envía al confirmar (Enter o botón) para no consultar en cada tecla
  const handleEjecutarBusqueda = (e: React.FormEvent) => {
    e.preventDefault();
    onBuscar(terminoLocal.trim());
  };

  const handleCambiarTermino = (texto: string) => {
    setTerminoLocal(texto);
    if (texto === '' && busquedaActiva) onBuscar('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <form onSubmit={handleEjecutarBusqueda} role="search" className="flex items-center gap-2 flex-1 min-w-[18rem]">
          <CampoBusqueda
            valor={terminoLocal}
            onCambiar={handleCambiarTermino}
            placeholder="Buscar plato, ingrediente o descripción"
            etiqueta="Buscar productos"
          />
          <Button type="submit" variant="outline" className="shrink-0">
            Buscar
          </Button>
        </form>
        <Pestanas
          etiqueta="Filtrar por disponibilidad"
          valor={disponibilidadSeleccionada}
          onCambiar={onSeleccionarDisponibilidad}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos', icono: Layers, colorIcono: 'bg-cobre-100 text-cobre-700' },
            {
              valor: 'disponible',
              etiqueta: 'Disponibles',
              conteo: disponibles,
              icono: CheckCircle2,
              colorIcono: 'bg-estado-ok-100 text-estado-ok-700',
            },
            {
              valor: 'agotado',
              etiqueta: 'Agotados',
              conteo: agotados,
              icono: Ban,
              colorIcono: 'bg-estado-error-100 text-estado-error-700',
              alerta: agotados ? `${agotados} agotados` : undefined,
            },
          ]}
          className="shrink-0"
        />
      </div>

      <FilaDesplazable>
        <Pestanas
          etiqueta="Filtrar por categoría"
          valor={categoriaSeleccionada}
          onCambiar={onSeleccionarCategoria}
          opciones={[
            { valor: 'todas', etiqueta: 'Todas', conteo: totalProductos },
            ...categorias.map((cat) => ({ valor: cat.id, etiqueta: cat.nombre, conteo: cat.total_productos })),
          ]}
        />
      </FilaDesplazable>
    </div>
  );
};
