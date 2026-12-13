import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/utils';

interface FilaDesplazableProps {
  /** `oscuro` cuando la fila va sobre fondo azul marino */
  fondo?: 'claro' | 'oscuro';
  className?: string;
  children: React.ReactNode;
}

/** Ancho que tapa cada flecha; coincide con `scroll-px-16` y `w-16` */
const MARGEN_FLECHA = 64;

const FONDOS = {
  claro: {
    borde: 'from-white via-white/90',
    boton: 'bg-white border-aurea-copper text-aurea-navy',
  },
  oscuro: {
    borde: 'from-aurea-navy via-aurea-navy/90',
    boton: 'bg-aurea-champagne border-aurea-champagne text-aurea-navy',
  },
} as const;

/**
 * Fila horizontal sin barra de desplazamiento: cuando el contenido no cabe, difumina el borde y
 * muestra una flecha hacia ese lado. En pantallas táctiles también se desliza con el dedo.
 */
export const FilaDesplazable: React.FC<FilaDesplazableProps> = ({
  fondo = 'claro',
  className,
  children,
}) => {
  const visorRef = useRef<HTMLDivElement>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  const [hay, setHay] = useState({ antes: false, despues: false });

  const medir = useCallback(() => {
    const visor = visorRef.current;
    if (!visor) return;
    const antes = visor.scrollLeft > 2;
    const despues = visor.scrollLeft + visor.clientWidth < visor.scrollWidth - 2;
    setHay((h) => (h.antes === antes && h.despues === despues ? h : { antes, despues }));
  }, []);

  // Si la fila se vuelve a montar (p. ej. al recargar una tabla), la opción elegida debe quedar a la vista
  useEffect(() => {
    const visor = visorRef.current;
    const elegida = visor?.querySelector('[aria-pressed="true"]');
    if (!visor || !elegida) return;
    const sobra = elegida.getBoundingClientRect().right - visor.getBoundingClientRect().right + MARGEN_FLECHA;
    if (sobra > MARGEN_FLECHA) visor.scrollLeft += sobra;
  }, []);

  useEffect(() => {
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(medir);
    if (visorRef.current) observador.observe(visorRef.current);
    if (contenidoRef.current) observador.observe(contenidoRef.current);
    return () => observador.disconnect();
  }, [medir]);

  const mover = (sentido: -1 | 1) => {
    const visor = visorRef.current;
    if (!visor) return;
    const sinAnimacion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    visor.scrollBy({ left: sentido * visor.clientWidth * 0.7, behavior: sinAnimacion ? 'auto' : 'smooth' });
  };

  const { borde, boton } = FONDOS[fondo];
  const flecha = (sentido: -1 | 1) => {
    const Icono = sentido < 0 ? ChevronLeft : ChevronRight;
    return (
      <div
        className={cn(
          'pointer-events-none absolute inset-y-0 w-16 flex items-center to-transparent',
          sentido < 0 ? 'left-0 justify-start bg-gradient-to-r' : 'right-0 justify-end bg-gradient-to-l',
          borde
        )}
      >
        <button
          type="button"
          aria-label={sentido < 0 ? 'Ver anteriores' : 'Ver siguientes'}
          onClick={() => mover(sentido)}
          className={cn('pointer-events-auto w-9 h-9 rounded-full border shadow-md flex items-center justify-center', boton)}
        >
          <Icono className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <div className={cn('relative', className)}>
      <div
        ref={visorRef}
        onScroll={medir}
        className="overflow-x-auto py-0.5 scroll-px-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div ref={contenidoRef} className="w-max">
          {children}
        </div>
      </div>
      {hay.antes && flecha(-1)}
      {hay.despues && flecha(1)}
    </div>
  );
};
