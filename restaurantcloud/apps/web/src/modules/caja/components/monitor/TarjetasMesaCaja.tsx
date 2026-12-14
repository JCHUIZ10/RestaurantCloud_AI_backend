import React from 'react';
import { Clock, FileText, Receipt, Siren, Split, Timer, User, Users } from 'lucide-react';
import { MesaCajaMonitorDTO } from '@/types/caja';
import { Button } from '@/components/ui';
import { cn, formatPEN } from '@/shared/utils';
import { MINUTOS_ESPERA_CRITICA, nombreMesa } from './estadosMesaCaja';

const TARJETA =
  'rounded-xl bg-white border border-aurea-champagne/70 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]';

const Dato: React.FC<{ icono: typeof User; etiqueta: string; children: React.ReactNode }> = ({
  icono: Icono,
  etiqueta,
  children,
}) => (
  <span className="inline-flex items-center gap-1 min-w-0">
    <Icono className="w-4 h-4 shrink-0" aria-hidden="true" />
    <span className="sr-only">{etiqueta}:</span>
    <span className="truncate">{children}</span>
  </span>
);

interface TarjetaCuentaPedidaProps {
  mesa: MesaCajaMonitorDTO;
  /** Solo la mesa crítica que más espera parpadea */
  destacada: boolean;
  onEmitirComprobante: (mesa: MesaCajaMonitorDTO) => void;
}

export const TarjetaCuentaPedida: React.FC<TarjetaCuentaPedidaProps> = ({ mesa, destacada, onEmitirComprobante }) => {
  const espera = mesa.minutos_espera_cuenta ?? 0;
  const critica = espera >= MINUTOS_ESPERA_CRITICA;
  const IconoEspera = critica ? Siren : Timer;
  const partes = mesa.subcuentas_count ?? 0;

  return (
    <article className={cn(TARJETA, 'relative overflow-hidden p-4 pl-5', critica && 'ring-2 ring-estado-error-200')}>
      <span
        className={cn('absolute inset-y-0 left-0 w-1', critica ? 'bg-estado-error-600' : 'bg-estado-alerta-500')}
        aria-hidden="true"
      />
      <div className="flex flex-wrap justify-between items-start gap-2">
        <div>
          <h3 className="font-serif font-bold text-2xl leading-tight">{nombreMesa(mesa.numero)}</h3>
          <p className="text-xs text-aurea-navy/70">{mesa.piso_nombre}</p>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
            critica ? 'bg-estado-error-700 text-white' : 'bg-estado-alerta-100 text-estado-alerta-800',
            critica && destacada && 'motion-safe:animate-pulse'
          )}
        >
          <IconoEspera className="w-3.5 h-3.5" aria-hidden="true" />
          {espera} min esperando
        </span>
      </div>
      <p className="font-serif font-bold text-4xl mt-3 tabular-nums">{formatPEN(mesa.total_consumo)}</p>
      <p className="text-sm text-aurea-navy/70 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Dato icono={User} etiqueta="Mozo">{mesa.mozo_nombre}</Dato>
        <Dato icono={Users} etiqueta="Comensales">{mesa.comensales}</Dato>
        {partes > 0 && (
          <span className="inline-flex items-center gap-1 rounded-lg border border-aurea-champagne px-2 text-xs font-semibold">
            <Split className="w-3 h-3" aria-hidden="true" />
            {partes} partes
          </span>
        )}
      </p>
      <Button
        className="w-full mt-3"
        onClick={() => onEmitirComprobante(mesa)}
        leftIcon={<Receipt className="w-4 h-4" aria-hidden="true" />}
      >
        Emitir comprobante
      </Button>
    </article>
  );
};

interface TarjetaEnConsumoProps {
  mesa: MesaCajaMonitorDTO;
  onAbrirPrecuenta: (mesa: MesaCajaMonitorDTO) => void;
  onAbrirDividir: (mesa: MesaCajaMonitorDTO) => void;
}

export const TarjetaEnConsumo: React.FC<TarjetaEnConsumoProps> = ({ mesa, onAbrirPrecuenta, onAbrirDividir }) => {
  const partes = mesa.subcuentas_count ?? 0;

  return (
    <article className={cn(TARJETA, 'p-4 flex flex-col')}>
      <div className="flex flex-wrap justify-between items-start gap-2">
        <div>
          <h3 className="font-serif font-bold text-xl leading-tight">{nombreMesa(mesa.numero)}</h3>
          <p className="text-xs text-aurea-navy/70">{mesa.piso_nombre}</p>
        </div>
        <p className="font-serif font-bold text-2xl tabular-nums">{formatPEN(mesa.total_consumo)}</p>
      </div>
      <p className="text-sm text-aurea-navy/70 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Dato icono={User} etiqueta="Mozo">{mesa.mozo_nombre}</Dato>
        <Dato icono={Users} etiqueta="Comensales">{mesa.comensales}</Dato>
        <Dato icono={Clock} etiqueta="Tiempo en mesa">{mesa.minutos_en_mesa ?? 0} min</Dato>
        {partes > 0 && <Dato icono={Split} etiqueta="Subcuentas">{partes} partes</Dato>}
      </p>
      <div className="grid grid-cols-2 gap-2 mt-auto pt-3">
        <Button
          variant="outline"
          className="px-2"
          onClick={() => onAbrirPrecuenta(mesa)}
          leftIcon={<FileText className="w-4 h-4 shrink-0" aria-hidden="true" />}
        >
          Precuenta
        </Button>
        <Button
          variant="outline"
          className="px-2"
          onClick={() => onAbrirDividir(mesa)}
          leftIcon={<Split className="w-4 h-4 shrink-0" aria-hidden="true" />}
        >
          Dividir
        </Button>
      </div>
    </article>
  );
};
