import React from 'react';
import { ArrowLeft, Layers, Timer, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/router/routes.constants';
import { Button, EstadoBadge, IconButton } from '@/components/ui';

interface ComandaHeaderProps {
  /** Se conserva por compatibilidad: la precuenta se pide desde el panel de la mesa en el salón. */
  mesaId?: string;
  mesaNumero: string;
  ambiente: string;
  comensales: number;
  minutosEnMesa?: number;
  /** Se conserva por compatibilidad: el nombre del mozo ya no se repite en la cabecera. */
  mozoNombre?: string;
  rondaActual: number;
}

export const ComandaHeader: React.FC<ComandaHeaderProps> = ({
  mesaNumero,
  ambiente,
  comensales,
  minutosEnMesa,
  rondaActual,
}) => {
  const navigate = useNavigate();
  const volver = () => navigate(ROUTES.MOZO_MESAS);

  const datos = (
    <>
      <EstadoBadge tono="neutro">{ambiente}</EstadoBadge>
      <EstadoBadge tono="info" icono={Users}>{comensales} personas</EstadoBadge>
      {minutosEnMesa && minutosEnMesa > 0 ? (
        <EstadoBadge tono="neutro" icono={Timer}>{minutosEnMesa} min</EstadoBadge>
      ) : null}
      {rondaActual > 1 && <EstadoBadge tono="alerta" icono={Layers}>Ronda {rondaActual}</EstadoBadge>}
    </>
  );

  return (
    <header className="bg-white border-b border-aurea-champagne/70 px-4 md:px-6 py-3 shrink-0 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="md:hidden">
          <IconButton etiqueta="Volver al salón" icono={ArrowLeft} variant="outline" onClick={volver} />
        </span>
        <Button
          variant="outline"
          className="hidden md:inline-flex"
          leftIcon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
          onClick={volver}
        >
          Salón
        </Button>
        <h1 className="font-serif font-bold text-2xl leading-none text-aurea-navy mr-auto md:mr-0">Mesa {mesaNumero}</h1>
        <div className="hidden md:flex items-center gap-2 mr-auto ml-2 min-w-0 flex-wrap">{datos}</div>
      </div>
      <div className="md:hidden flex items-center gap-2 overflow-x-auto scroll-fino">{datos}</div>
    </header>
  );
};
