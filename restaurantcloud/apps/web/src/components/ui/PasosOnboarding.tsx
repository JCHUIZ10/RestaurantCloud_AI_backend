import React from 'react';
import { Check, type LucideIcon } from 'lucide-react';

export interface PasoOnboarding {
  titulo: string;
  descripcion?: string;
  icono: LucideIcon;
}

interface PasosOnboardingProps {
  pasos: PasoOnboarding[];
  /** Paso en curso, empezando en 1 */
  actual: number;
  /** Si se indica, los pasos ya alcanzados se pueden pulsar */
  onSelect?: (paso: number) => void;
  maximoAlcanzado?: number;
}

/** Barra de pasos con icono centrado: completado en azul, actual resaltado, pendiente en claro. */
export const PasosOnboarding: React.FC<PasosOnboardingProps> = ({ pasos, actual, onSelect, maximoAlcanzado = actual }) => (
  <div className="w-full border-b border-cobre-100 bg-white/80 px-2 pt-4 pb-3">
    <ol className="mx-auto flex max-w-4xl">
      {pasos.map(({ titulo, descripcion, icono: Icono }, indice) => {
        const numero = indice + 1;
        const completado = numero < actual;
        const enCurso = numero === actual;
        const alcanzable = Boolean(onSelect) && numero <= maximoAlcanzado && !enCurso;

        return (
          <li key={titulo} className="relative flex-1 flex justify-center" aria-current={enCurso ? 'step' : undefined}>
            {/* Conector con el paso anterior; se llena al avanzar */}
            {indice > 0 && (
              <span aria-hidden="true" className="absolute top-[21px] -left-1/2 w-full px-7 sm:px-8">
                <span className="block h-[3px] rounded-full bg-tinta-100">
                  <span
                    className={`block h-full rounded-full bg-aurea-navy transition-[width] duration-500 ease-out motion-reduce:transition-none ${numero <= actual ? 'w-full' : 'w-0'}`}
                  />
                </span>
              </span>
            )}

            <button
              type="button"
              disabled={!alcanzable}
              onClick={() => onSelect?.(numero)}
              className={`relative flex flex-col items-center gap-1 text-center rounded-xl px-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-cobre-600 ${alcanzable ? 'cursor-pointer' : 'cursor-default'}`}
            >
              {/* La clave reinicia la animación cuando el paso cambia de estado */}
              <span
                key={completado ? 'hecho' : enCurso ? 'curso' : 'pendiente'}
                className={`grid size-11 place-items-center rounded-[13px] border motion-reduce:animate-none ${
                  completado
                    ? 'border-tinta-700 bg-tinta-700 text-white animate-pop'
                    : enCurso
                      ? 'border-aurea-navy bg-marino text-white ring-[5px] ring-tinta-100 animate-latido'
                      : 'border-tinta-100 bg-white text-tinta-400'
                }`}
              >
                {completado ? <Check aria-hidden="true" className="size-5" /> : <Icono aria-hidden="true" className="size-5" />}
              </span>
              <span className={`sr-only sm:not-sr-only text-[13px] font-bold ${completado || enCurso ? 'text-aurea-navy' : 'text-tinta-400'}`}>
                {titulo}
              </span>
              {descripcion && <span className="hidden lg:block text-xs text-tinta-400">{descripcion}</span>}
            </button>
          </li>
        );
      })}
    </ol>
    <p aria-hidden="true" className="sm:hidden mt-2 text-center text-xs font-bold text-aurea-navy">
      Paso {actual} de {pasos.length} · {pasos[actual - 1]?.titulo}
    </p>
  </div>
);
