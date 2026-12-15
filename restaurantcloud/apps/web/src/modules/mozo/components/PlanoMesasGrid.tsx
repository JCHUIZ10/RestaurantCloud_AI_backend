import React from 'react';
import { CalendarDays, LayoutGrid, OctagonAlert, Receipt, UtensilsCrossed } from 'lucide-react';
import { MesaCardDTO } from '@/types/mozo';
import { Button, EstadoBadge, EstadoVacio } from '@/components/ui';
import { MesaCard } from './MesaCard';

interface PlanoMesasGridProps {
  mesas: MesaCardDTO[];
  onSeleccionarMesa: (mesa: MesaCardDTO) => void;
  onAbrirMesaRapido: (mesa: MesaCardDTO) => void;
  onAtenderQuiebre?: (mesa: MesaCardDTO) => void;
  mesaSeleccionadaId?: string | null;
  /** Quita el filtro activo; si no se entrega, el estado vacío no ofrece el botón. */
  onVerTodo?: () => void;
}

export const PlanoMesasGrid: React.FC<PlanoMesasGridProps> = ({
  mesas,
  onSeleccionarMesa,
  onAbrirMesaRapido,
  onAtenderQuiebre,
  mesaSeleccionadaId,
  onVerTodo,
}) => {
  // El ambiente no registra mesas o ninguna coincide con el filtro activo
  if (mesas.length === 0) {
    return (
      <div className="flex-1 min-w-0 overflow-y-auto scroll-fino p-4 md:p-6 bg-aurea-ivory">
        <div className="rounded-xl border border-aurea-champagne/70 bg-white">
          <EstadoVacio
            icono={UtensilsCrossed}
            titulo="No hay mesas para mostrar"
            descripcion="Este ambiente no tiene mesas o ninguna coincide con el filtro. Prueba con otro ambiente o muestra todo el salón."
            accion={
              onVerTodo && (
                <Button
                  variant="outline"
                  leftIcon={<LayoutGrid className="w-4 h-4" aria-hidden="true" />}
                  onClick={onVerTodo}
                >
                  Ver todo el salón
                </Button>
              )
            }
            className="py-14"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 overflow-y-auto scroll-fino p-4 md:p-6 bg-aurea-ivory">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4">
        {mesas.map((mesa) => (
          <MesaCard
            key={mesa.id}
            mesa={mesa}
            onSeleccionar={onSeleccionarMesa}
            onAbrirMesaRapido={onAbrirMesaRapido}
            onAtenderQuiebre={onAtenderQuiebre}
            esSeleccionada={mesaSeleccionadaId === mesa.id}
          />
        ))}
      </div>

      {/* Leyenda de estados */}
      <div className="mt-6 pt-4 border-t border-cobre-200 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-aurea-navy/60">Estados</span>
        <EstadoBadge tono="ok">Libre</EstadoBadge>
        <EstadoBadge tono="info">Ocupada</EstadoBadge>
        <EstadoBadge tono="alerta" icono={Receipt}>Cuenta pedida</EstadoBadge>
        <EstadoBadge tono="info" icono={CalendarDays}>Reservada</EstadoBadge>
        <EstadoBadge tono="error" icono={OctagonAlert}>Plato agotado</EstadoBadge>
        <span className="text-xs font-semibold text-cobre-700">Toca «¿Qué significa cada estado?» para ver el detalle</span>
      </div>
    </div>
  );
};
