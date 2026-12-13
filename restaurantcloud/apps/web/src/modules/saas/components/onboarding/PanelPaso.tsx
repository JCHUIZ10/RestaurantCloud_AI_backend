import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface PanelPasoProps {
  icono: LucideIcon;
  titulo: string;
  descripcion: string;
  /** Botones de navegación del paso */
  pie: React.ReactNode;
  children: React.ReactNode;
}

/** Marco común de los pasos: cabecera con icono, contenido y barra de acciones (fija al pie en móvil). */
export const PanelPaso: React.FC<PanelPasoProps> = ({ icono: Icono, titulo, descripcion, pie, children }) => (
  <div className="rounded-2xl border border-aurea-champagne/70 bg-white shadow-sm">
    <div className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-aurea-champagne/60">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-cobre-100 text-cobre-600">
        <Icono className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <h2 className="font-serif text-lg sm:text-xl text-aurea-navy">{titulo}</h2>
        <p className="text-sm text-aurea-navy/65">{descripcion}</p>
      </div>
    </div>
    <div className="p-4 sm:p-6 space-y-5">{children}</div>
    <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-aurea-champagne bg-aurea-ivory px-4 sm:px-6 py-3 md:static md:rounded-b-2xl md:border-aurea-champagne/60 md:py-4">
      {pie}
    </div>
  </div>
);
