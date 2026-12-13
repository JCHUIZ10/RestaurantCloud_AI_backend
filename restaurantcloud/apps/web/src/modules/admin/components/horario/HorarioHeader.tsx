import React from 'react';
import { CalendarDays, CalendarOff, Clock } from 'lucide-react';
import { PageHeader, Pestanas } from '@/components/ui';

interface HorarioHeaderProps {
  tabActiva: 'semana' | 'excepciones';
  onCambiarTab: (tab: 'semana' | 'excepciones') => void;
  totalExcepciones: number;
}

export const HorarioHeader: React.FC<HorarioHeaderProps> = ({
  tabActiva,
  onCambiarTab,
  totalExcepciones,
}) => (
  <div className="space-y-4">
    <PageHeader
      icono={Clock}
      titulo="Horario de atención"
      descripcion="Días y turnos en que el local abre, y fechas con cierre u horario especial."
    />
    <Pestanas
      etiqueta="Sección del horario"
      valor={tabActiva}
      onCambiar={onCambiarTab}
      variante="tarjetas"
      opciones={[
        { valor: 'semana', etiqueta: 'Semana habitual', icono: CalendarDays, detalle: 'Días y turnos que se repiten' },
        {
          valor: 'excepciones',
          etiqueta: 'Feriados y cierres',
          icono: CalendarOff,
          tono: 'error',
          detalle: `${totalExcepciones} ${totalExcepciones === 1 ? 'fecha registrada' : 'fechas registradas'}`,
        },
      ]}
    />
  </div>
);
