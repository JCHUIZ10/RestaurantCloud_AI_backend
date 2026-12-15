import React from 'react';
import { ArrowLeft, Timer, Users, Link2, AlertTriangle, UtensilsCrossed } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, IconButton } from '@/components/ui';
import { ROUTES } from '@/router/routes.constants';

interface PrecuentaHeaderProps {
  mesaId: string;
  mesaNumero: string;
  esMesaUnida?: boolean;
  /** Se conserva por compatibilidad: el nombre del mozo ya no se repite en el encabezado */
  mozoNombre?: string;
  comensales: number;
  minutosEnMesa: number;
  tieneCocinaPendiente: boolean;
  alertaCocina?: string | null;
}

export const PrecuentaHeader: React.FC<PrecuentaHeaderProps> = ({
  mesaId,
  mesaNumero,
  esMesaUnida,
  comensales,
  minutosEnMesa,
  tieneCocinaPendiente,
  alertaCocina,
}) => {
  const navigate = useNavigate();

  const datos = (
    <div className="inline-flex items-center gap-3 rounded-full bg-tinta-950/50 px-3.5 py-1.5">
      {esMesaUnida && (
        <>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-aurea-champagne whitespace-nowrap">
            <Link2 className="w-4 h-4" aria-hidden="true" />
            Mesa unida
          </span>
          <span className="w-px h-4 bg-white/15" aria-hidden="true" />
        </>
      )}
      <span className="inline-flex items-center gap-1.5 text-sm text-tinta-100 whitespace-nowrap">
        <Users className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <span className="tabular-nums">{comensales} {comensales === 1 ? 'persona' : 'personas'}</span>
      </span>
      <span className="w-px h-4 bg-white/15" aria-hidden="true" />
      <span className="inline-flex items-center gap-1.5 text-sm text-tinta-100 whitespace-nowrap">
        <Timer className="w-4 h-4 text-aurea-copper" aria-hidden="true" />
        <span className="tabular-nums">{minutosEnMesa} min</span>
      </span>
    </div>
  );

  return (
    <>
      <header className="shrink-0 bg-aurea-navy border-b border-aurea-copper/20 px-4 md:px-6 py-3 flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <IconButton
            tema="oscuro"
            etiqueta="Volver al salón"
            icono={ArrowLeft}
            onClick={() => navigate(ROUTES.MOZO_MESAS)}
            className="rounded-full bg-white/5"
          />
          <div className="mr-auto min-w-0">
            <p className="text-xs uppercase tracking-wide font-semibold text-aurea-copper">Precuenta</p>
            <h1 className="font-serif font-bold text-2xl leading-none text-white">Mesa {mesaNumero}</h1>
          </div>
          <div className="hidden md:block">{datos}</div>
          <Button
            tema="oscuro"
            variant="outline"
            leftIcon={<UtensilsCrossed className="w-4 h-4" aria-hidden="true" />}
            onClick={() => navigate(ROUTES.MOZO_COMANDA(mesaId))}
            className="border-aurea-champagne/30 bg-aurea-champagne/15 text-aurea-champagne hover:bg-aurea-champagne/25"
          >
            <span className="hidden sm:inline">Editar comanda</span>
            <span className="sm:hidden">Editar</span>
          </Button>
        </div>
        <div className="md:hidden overflow-x-auto scroll-fino">{datos}</div>
      </header>

      {tieneCocinaPendiente && (
        <div
          role="status"
          className="relative overflow-hidden shrink-0 mx-4 md:mx-6 mt-4 rounded-xl border border-estado-alerta-800 bg-estado-alerta-950/50 p-3 pl-5 flex items-start gap-3 text-sm"
        >
          <span className="absolute inset-y-0 left-0 w-1 bg-estado-alerta-400" aria-hidden="true" />
          <AlertTriangle className="w-5 h-5 text-estado-alerta-300 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-tinta-100">
            <strong className="text-estado-alerta-300">Cobro final bloqueado:</strong>{' '}
            {alertaCocina || 'Hay platos sin servir en esta mesa.'} Puedes presentar la precuenta, pero Caja no
            podrá cerrar el cobro hasta que se sirvan.
          </p>
        </div>
      )}
    </>
  );
};
