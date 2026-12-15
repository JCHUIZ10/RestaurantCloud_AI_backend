import React from 'react';
import { Bell, CheckCircle2, Flame } from 'lucide-react';
import { EstadoBadge } from '@/components/ui';
import type { EstadoItemCocina } from '../../../../types/mozo';

interface EstadoCocinaBadgeProps {
  estado: EstadoItemCocina;
}

/** Etiqueta del avance de un plato en cocina: servido, listo en el pase, en cocina o pendiente. */
export const EstadoCocinaBadge: React.FC<EstadoCocinaBadgeProps> = ({ estado }) => {
  switch (estado) {
    case 'entregado':
      return <EstadoBadge tema="oscuro" tono="ok" icono={CheckCircle2}>Servido</EstadoBadge>;
    case 'listo':
      return <EstadoBadge tema="oscuro" tono="alerta" icono={Bell}>Listo en el pase</EstadoBadge>;
    case 'en_preparacion':
      return <EstadoBadge tema="oscuro" tono="info" icono={Flame}>En cocina</EstadoBadge>;
    default:
      return <EstadoBadge tema="oscuro" tono="neutro">Pendiente</EstadoBadge>;
  }
};
