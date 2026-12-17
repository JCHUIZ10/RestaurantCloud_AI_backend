import React from 'react';
import { Bell, CheckCircle2, Flame } from 'lucide-react';
import { EstadoBadge, type TemaUI } from '@/components/ui';
import type { EstadoItemCocina } from '../../../../types/mozo';

interface EstadoCocinaBadgeProps {
  estado: EstadoItemCocina;
  /** Superficie donde se dibuja; oscuro por defecto (tarjeta de consumo marino) */
  tema?: TemaUI;
}

/** Etiqueta del avance de un plato en cocina: servido, listo en el pase, en cocina o pendiente. */
export const EstadoCocinaBadge: React.FC<EstadoCocinaBadgeProps> = ({ estado, tema = 'oscuro' }) => {
  switch (estado) {
    case 'entregado':
      return <EstadoBadge tema={tema} tono="ok" icono={CheckCircle2}>Servido</EstadoBadge>;
    case 'listo':
      return <EstadoBadge tema={tema} tono="alerta" icono={Bell}>Listo en el pase</EstadoBadge>;
    case 'en_preparacion':
      return <EstadoBadge tema={tema} tono="info" icono={Flame}>En cocina</EstadoBadge>;
    default:
      return <EstadoBadge tema={tema} tono="neutro">Pendiente</EstadoBadge>;
  }
};
