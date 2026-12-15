import React from 'react';
import { ArrowLeft, Calculator, Coins, Lock } from 'lucide-react';
import { Button } from '@/components/ui';
import { CLASE_TARJETA } from './estilosCierre';

interface TarjetaIniciarArqueoProps {
  /** Con mesas por cobrar el arqueo no puede empezar */
  bloqueado: boolean;
  onIniciarArqueo: () => void;
  onVolverPos: () => void;
}

const PASOS = ['Contar el efectivo', 'Revisar la diferencia', 'Emitir el Reporte Z'];

/** Paso final del balance: abre el arqueo (F8). Con el salón pendiente se muestra apagada y sin acción. */
export const TarjetaIniciarArqueo: React.FC<TarjetaIniciarArqueoProps> = ({ bloqueado, onIniciarArqueo, onVolverPos }) => {
  if (bloqueado) {
    return (
      <div className={`${CLASE_TARJETA} p-4 flex flex-wrap items-center gap-3`}>
        <div className="mr-auto min-w-0">
          <h3 className="font-serif font-bold text-xl text-aurea-navy/70">Conteo y arqueo de gaveta</h3>
          <p className="text-sm text-aurea-navy/70">Disponible cuando el salón esté al día.</p>
        </div>
        <Button disabled size="lg" leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}>
          Iniciar arqueo
        </Button>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-3xl p-5 sm:p-6 space-y-5 text-aurea-ivory shadow-xl shadow-aurea-navy/30 bg-marino"
    >
      <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-aurea-copper/20 blur-2xl" aria-hidden="true" />

      <div className="relative flex items-start gap-4">
        <span
          className="w-12 h-12 shrink-0 rounded-2xl grid place-items-center bg-aurea-copper text-aurea-navy shadow-lg shadow-aurea-copper/40"
          aria-hidden="true"
        >
          <Calculator className="w-6 h-6" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-aurea-copper">Paso siguiente · cierre formal</p>
          <h3 className="font-serif font-bold text-2xl leading-tight mt-0.5">Conteo y arqueo de gaveta</h3>
          <p className="text-sm text-aurea-ivory/80 mt-1">
            Digita el efectivo contado: el sistema calcula la diferencia y emite el Reporte Z oficial.
          </p>
        </div>
      </div>

      <ol className="relative grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {PASOS.map((paso, indice) => (
          <li key={paso} className="rounded-xl bg-white/10 border border-white/10 px-2.5 py-2 flex items-center gap-2">
            <span className="w-5 h-5 shrink-0 rounded-full bg-aurea-copper text-aurea-navy grid place-items-center font-bold text-xs">
              {indice + 1}
            </span>
            <span className="leading-tight">{paso}</span>
          </li>
        ))}
      </ol>

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-3">
        <button
          type="button"
          onClick={onIniciarArqueo}
          className="min-h-12 sm:flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold bg-aurea-copper text-aurea-navy shadow-lg shadow-aurea-copper/30 hover:bg-aurea-champagne transition-colors"
        >
          <Coins className="w-4 h-4" aria-hidden="true" />
          <span>Iniciar arqueo y cierre de caja</span>
          <kbd className="hidden lg:inline text-xs font-sans rounded bg-aurea-navy/15 px-1.5">F8</kbd>
        </button>
        <button
          type="button"
          onClick={onVolverPos}
          className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-aurea-ivory/85 hover:bg-white/10 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al monitor</span>
          <kbd className="hidden lg:inline text-xs font-sans rounded bg-white/15 px-1.5">Esc</kbd>
        </button>
      </div>
    </div>
  );
};
