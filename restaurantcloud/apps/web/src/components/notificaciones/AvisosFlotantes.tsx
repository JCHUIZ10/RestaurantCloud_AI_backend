import React, { useEffect } from 'react';
import { cn } from '@/shared/utils';
import { ESTILO_SEVERIDAD, ETIQUETA_SEVERIDAD, FONDO_SIN_LEER, FRANJA_SEVERIDAD } from './formato';
import type { Flotante } from './useNotificaciones';

interface Props {
  flotantes: Flotante[];
  onCerrar: (id: string) => void;
}

const Aviso: React.FC<{ flotante: Flotante; onCerrar: (id: string) => void }> = ({ flotante, onCerrar }) => {
  const { aviso, ms } = flotante;
  const critico = aviso.severidad === 'critica';

  useEffect(() => {
    const t = setTimeout(() => onCerrar(aviso.id), ms);
    return () => clearTimeout(t);
  }, [aviso.id, ms, onCerrar]);

  return (
    // Un crítico se anuncia de inmediato (assertive); el discreto, cuando el lector termine lo que dice (polite)
    <div
      role={critico ? 'alert' : 'status'}
      aria-live={critico ? 'assertive' : 'polite'}
      data-severidad={aviso.severidad}
      className={cn(
        'pointer-events-auto grid gap-1.5 rounded-2xl px-4 pt-3.5 pb-3 shadow-2xl motion-safe:animate-aviso-entra',
        critico
          ? 'bg-estado-error-900 text-white border border-estado-error-700'
          : cn('text-aurea-navy border border-l-4', FONDO_SIN_LEER[aviso.severidad], FRANJA_SEVERIDAD[aviso.severidad]),
      )}
    >
      <div className="flex items-center gap-2 text-xs">
        <span
          className={cn(
            'px-1.5 py-0.5 rounded-md border text-xs font-bold uppercase tracking-wide',
            critico ? 'bg-white text-estado-error-900 border-white' : ESTILO_SEVERIDAD[aviso.severidad],
          )}
        >
          {ETIQUETA_SEVERIDAD[aviso.severidad]}
        </span>
        <span className="ml-auto opacity-70">Ahora</span>
      </div>
      <h4 className="text-[15px] font-bold">{aviso.titulo}</h4>
      <p className="text-[13.5px] opacity-90">{aviso.mensaje}</p>
      <div className="mt-1 flex items-center gap-3">
        <span className={cn('flex-1 h-1 rounded-full overflow-hidden', critico ? 'bg-white/20' : 'bg-white/70')} aria-hidden="true">
          <i className="block h-full origin-left bg-aurea-copper animate-encoger" style={{ animationDuration: `${ms}ms` }} />
        </span>
        <button
          type="button"
          onClick={() => onCerrar(aviso.id)}
          className={cn('min-h-10 px-3.5 rounded-lg text-[13px] font-bold', critico ? 'bg-white text-estado-error-900' : 'bg-white/80 text-aurea-navy border border-tinta-200')}
        >
          Entendido
        </button>
      </div>
    </div>
  );
};

/** Avisos flotantes de la esquina superior derecha: no bloquean la pantalla ni toman el foco del teclado. */
export const AvisosFlotantes: React.FC<Props> = ({ flotantes, onCerrar }) => (
  <div className="fixed top-[calc(env(safe-area-inset-top,0px)+4.25rem)] right-4 z-[60] grid w-[380px] max-w-[calc(100%-2rem)] gap-2.5 pointer-events-none">
    {flotantes.map((f) => (
      <Aviso key={f.aviso.id} flotante={f} onCerrar={onCerrar} />
    ))}
  </div>
);
