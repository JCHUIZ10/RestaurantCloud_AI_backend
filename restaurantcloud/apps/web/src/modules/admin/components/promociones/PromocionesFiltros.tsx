import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Banknote, CircleSlash, History, Layers, PauseCircle, Percent } from 'lucide-react';
import { FiltroEstadoPromocion, FiltroTipoPromocion } from '@/types/admin';
import { Button, CampoBusqueda, FilaDesplazable, Pestanas } from '@/components/ui';

interface PromocionesFiltrosProps {
  filtroEstado: FiltroEstadoPromocion;
  onChangeFiltroEstado: (estado: FiltroEstadoPromocion) => void;
  filtroTipo: FiltroTipoPromocion;
  onChangeFiltroTipo: (tipo: FiltroTipoPromocion) => void;
  busqueda: string;
  onBuscar: (busqueda: string) => void;
  onLimpiar: () => void;
  conteos: Record<FiltroEstadoPromocion, number>;
}

export const PromocionesFiltros: React.FC<PromocionesFiltrosProps> = ({
  filtroEstado,
  onChangeFiltroEstado,
  filtroTipo,
  onChangeFiltroTipo,
  busqueda,
  onBuscar,
  onLimpiar,
  conteos,
}) => {
  const [termino, setTermino] = useState(busqueda);
  useEffect(() => setTermino(busqueda), [busqueda]);

  const cambiarTermino = (texto: string) => {
    setTermino(texto);
    if (texto === '' && busqueda) onLimpiar();
  };

  return (
    <div className="bg-white rounded-2xl border border-aurea-champagne/70 shadow-sm p-3 sm:p-4 space-y-3">
      <FilaDesplazable>
        <Pestanas
          etiqueta="Filtrar por estado"
          valor={filtroEstado}
          onCambiar={onChangeFiltroEstado}
          opciones={[
            { valor: 'todas', etiqueta: 'Todas', conteo: conteos.todas, icono: Layers, colorIcono: 'bg-cobre-100 text-cobre-700' },
            { valor: 'vigentes', etiqueta: 'Vigentes', conteo: conteos.vigentes, icono: CheckCircle2, colorIcono: 'bg-estado-ok-100 text-estado-ok-700' },
            { valor: 'programadas', etiqueta: 'Programadas', conteo: conteos.programadas, icono: CalendarClock, colorIcono: 'bg-aurea-champagne/60 text-aurea-navy' },
            { valor: 'pausadas', etiqueta: 'Pausadas', conteo: conteos.pausadas, icono: PauseCircle, colorIcono: 'bg-estado-alerta-100 text-estado-alerta-700' },
            { valor: 'vencidas', etiqueta: 'Vencidas', conteo: conteos.vencidas, icono: History, colorIcono: 'bg-tinta-100 text-tinta-600' },
            { valor: 'agotadas', etiqueta: 'Agotadas', conteo: conteos.agotadas, icono: CircleSlash, colorIcono: 'bg-estado-error-100 text-estado-error-700' },
          ]}
        />
      </FilaDesplazable>

      <div className="flex flex-wrap items-center gap-3">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            onBuscar(termino.trim());
          }}
          className="flex items-center gap-2 flex-1 min-w-[18rem]"
        >
          <CampoBusqueda valor={termino} onCambiar={cambiarTermino} placeholder="Buscar por nombre o código" etiqueta="Buscar promociones" />
          <Button type="submit" variant="outline" className="shrink-0">
            Buscar
          </Button>
        </form>
        <Pestanas
          etiqueta="Filtrar por tipo de descuento"
          valor={filtroTipo}
          onCambiar={onChangeFiltroTipo}
          opciones={[
            { valor: 'todos', etiqueta: 'Todos', icono: Layers, colorIcono: 'bg-cobre-100 text-cobre-700' },
            { valor: 'porcentaje', etiqueta: 'Porcentaje', icono: Percent, colorIcono: 'bg-estado-info-100 text-estado-info-700' },
            { valor: 'monto_fijo', etiqueta: 'Monto fijo', icono: Banknote, colorIcono: 'bg-estado-ok-100 text-estado-ok-700' },
          ]}
        />
      </div>
    </div>
  );
};
