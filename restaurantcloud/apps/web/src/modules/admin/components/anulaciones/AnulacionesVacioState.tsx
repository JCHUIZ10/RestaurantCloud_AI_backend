import React from 'react';
import { ArrowLeft, CheckCircle2, FilterX, SearchX } from 'lucide-react';
import { Button, EstadoVacio } from '@/components/ui';

interface AnulacionesVacioStateProps {
  /** Se mantiene por compatibilidad: la fecha ya se ve en la barra superior */
  fecha: string;
  esFiltroActivo: boolean;
  onLimpiarFiltros?: () => void;
  onVolverAHoy?: () => void;
}

export const AnulacionesVacioState: React.FC<AnulacionesVacioStateProps> = ({
  esFiltroActivo,
  onLimpiarFiltros,
  onVolverAHoy,
}) => (
  <section className="bg-white rounded-2xl border border-aurea-champagne/50 shadow-sm">
    {esFiltroActivo ? (
      <EstadoVacio
        icono={SearchX}
        titulo="Ninguna anulación coincide"
        descripcion="Prueba con otro filtro, elige otro mozo o borra lo que escribiste en el buscador."
        accion={
          onLimpiarFiltros && (
            <Button variant="outline" onClick={onLimpiarFiltros} leftIcon={<FilterX className="w-4 h-4" aria-hidden="true" />}>
              Limpiar filtros
            </Button>
          )
        }
      />
    ) : (
      <EstadoVacio
        icono={CheckCircle2}
        titulo="No hubo anulaciones este día"
        descripcion="Todos los pedidos de salón siguieron su curso: no se canceló ningún plato ni comanda."
        accion={
          onVolverAHoy && (
            <Button variant="outline" onClick={onVolverAHoy} leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}>
              Volver a hoy
            </Button>
          )
        }
      />
    )}
  </section>
);
