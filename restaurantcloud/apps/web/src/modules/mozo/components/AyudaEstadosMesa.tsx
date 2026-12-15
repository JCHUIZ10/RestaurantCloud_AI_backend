import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, CircleHelp, Link2, OctagonAlert, Receipt, User, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Drawer, EstadoBadge, IconButton } from '@/components/ui';
import type { TonoEstado } from '@/components/ui';
import { cn } from '@/shared/utils';

interface EstadoAyuda {
  tono: TonoEstado;
  nombre: string;
  icono?: LucideIcon;
  descripcion: string;
}

const ESTADOS: EstadoAyuda[] = [
  { tono: 'ok', nombre: 'Libre', descripcion: 'Mesa disponible para sentar comensales.' },
  { tono: 'info', nombre: 'Ocupada', descripcion: 'Hay comensales en la mesa con un pedido en curso.' },
  { tono: 'alerta', nombre: 'Cuenta pedida', icono: Receipt, descripcion: 'El cliente pidió la cuenta y espera en caja.' },
  { tono: 'info', nombre: 'Reservada', icono: CalendarDays, descripcion: 'Apartada para un cliente; se muestra la hora de llegada.' },
  { tono: 'info', nombre: 'Unida', icono: Link2, descripcion: 'Forma parte de varias mesas juntas; se atiende desde la principal.' },
  {
    tono: 'error',
    nombre: 'Plato agotado',
    icono: OctagonAlert,
    descripcion: 'Cocina avisó que un plato no está disponible. Hay que resolverlo con el cliente.',
  },
];

const ES_ANCHO = '(min-width: 768px)';

function useEsAncho(): boolean {
  const [ancho, setAncho] = useState(() => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(ES_ANCHO).matches : true));
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(ES_ANCHO);
    const alCambiar = () => setAncho(mq.matches);
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, []);
  return ancho;
}

const ListaEstados: React.FC = () => (
  <>
    <ul className="divide-y divide-cobre-200">
      {ESTADOS.map((e) => (
        <li key={e.nombre} className="py-2.5 flex flex-col gap-1 md:flex-row md:items-start md:gap-3">
          <span className="md:w-32 md:shrink-0 md:pt-0.5">
            <EstadoBadge tono={e.tono} icono={e.icono}>{e.nombre}</EstadoBadge>
          </span>
          <span className="text-sm text-aurea-navy/80">{e.descripcion}</span>
        </li>
      ))}
    </ul>
    <p className="mt-3 pt-3 border-t border-cobre-200 text-xs text-aurea-navy/70 flex items-start gap-2">
      <User className="w-3.5 h-3.5 mt-0.5 text-aurea-copper shrink-0" aria-hidden="true" />
      <span>
        <strong className="text-aurea-navy">Mi mesa</strong> marca las mesas que atiendes tú.
      </span>
    </p>
  </>
);

/** Botón "¿Qué significa cada estado?": globo en tablet/escritorio y panel en móvil. */
export const AyudaEstadosMesa: React.FC = () => {
  const [abierto, setAbierto] = useState(false);
  const ancho = useEsAncho();
  const raiz = useRef<HTMLSpanElement>(null);
  const idPanel = useId();

  useEffect(() => {
    if (!abierto || !ancho) return undefined;
    const fuera = (ev: MouseEvent) => {
      if (raiz.current && !raiz.current.contains(ev.target as Node)) setAbierto(false);
    };
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto, ancho]);

  return (
    <span ref={raiz} className="relative">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={abierto ? idPanel : undefined}
        aria-haspopup="dialog"
        onClick={() => setAbierto((v) => !v)}
        className={cn(
          'min-h-tactil px-3 -mr-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors',
          abierto ? 'bg-aurea-champagne/40 text-aurea-navy' : 'text-cobre-700 hover:bg-aurea-champagne/25'
        )}
      >
        <CircleHelp className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">¿Qué significa cada estado?</span>
        <span className="sm:hidden">¿Qué significan?</span>
      </button>

      {abierto && ancho && (
        <div
          id={idPanel}
          role="dialog"
          aria-label="Qué significa cada estado"
          className="absolute z-30 right-0 top-full mt-2 w-[420px] max-w-[90vw] rounded-xl border border-aurea-champagne bg-white shadow-xl"
        >
          <span className="absolute -top-1.5 right-14 w-3 h-3 rotate-45 bg-white border-l border-t border-aurea-champagne" aria-hidden="true" />
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <h2 className="font-serif font-bold text-lg text-aurea-navy">Estados de las mesas</h2>
            <IconButton etiqueta="Cerrar" icono={X} onClick={() => setAbierto(false)} className="-mr-2" />
          </div>
          <div className="px-4 pb-4">
            <ListaEstados />
          </div>
        </div>
      )}

      {!ancho && (
        <Drawer abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Estados de las mesas">
          <ListaEstados />
        </Drawer>
      )}
    </span>
  );
};
