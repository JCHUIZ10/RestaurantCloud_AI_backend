import React from 'react';
import { CalendarClock, Clock3, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button, PageHeader, Pestanas } from '@/components/ui';

interface PoliticasHeaderProps {
  vistaActiva: 'parametros' | 'simulador';
  onCambiarVista: (vista: 'parametros' | 'simulador') => void;
  onRestaurarRecomendados: () => void;
  isGuardando?: boolean;
}

export const PoliticasHeader: React.FC<PoliticasHeaderProps> = ({
  vistaActiva,
  onCambiarVista,
  onRestaurarRecomendados,
  isGuardando = false,
}) => (
  <div className="space-y-4">
    <PageHeader
      icono={CalendarClock}
      titulo="Políticas de reserva"
      descripcion="Tiempos de servicio, anticipación y bloqueo de mesas para las reservas del salón."
      acciones={
        <Button
          variant="outline"
          leftIcon={<RotateCcw className="w-4 h-4" aria-hidden="true" />}
          onClick={onRestaurarRecomendados}
          disabled={isGuardando}
          title="Restablece los parámetros recomendados (no cambia el interruptor de reservas)"
        >
          Restaurar recomendados
        </Button>
      }
    />
    <Pestanas
      variante="tarjetas"
      etiqueta="Vista de las políticas"
      valor={vistaActiva}
      onCambiar={onCambiarVista}
      opciones={[
        { valor: 'parametros', etiqueta: 'Configuración', detalle: 'Ajusta tiempos y anticipación', icono: SlidersHorizontal },
        { valor: 'simulador', etiqueta: 'Simulador de mesa', detalle: 'Prueba cómo se bloquea una mesa', icono: Clock3 },
      ]}
    />
  </div>
);
