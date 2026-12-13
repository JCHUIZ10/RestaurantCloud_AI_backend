import { CheckCircle2, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import type { TemaUI } from './Button';

export interface OpcionPestana<V extends string> {
  valor: V;
  etiqueta: string;
  conteo?: number;
  /** Clase de color del punto de estado que antecede a la etiqueta (ej. 'bg-estado-ok-500') */
  punto?: string;
  /** Marca la opción con un punto de alerta (ej. platos agotados en la categoría) */
  alerta?: string;
  /** Icono de la opción (en la segmentada solo se ve junto con `colorIcono`) */
  icono?: LucideIcon;
  /** Para qué sirve la vista (solo variante 'tarjetas') */
  detalle?: string;
  /** Tiñe de rojo la opción que trata de cierres o bloqueos (solo variante 'tarjetas') */
  tono?: 'error';
  /** Fondo y color del icono en la variante segmentada (ej. 'bg-estado-ok-100 text-estado-ok-700') */
  colorIcono?: string;
}

interface PestanasProps<V extends string> {
  opciones: OpcionPestana<V>[];
  valor: V;
  onCambiar: (valor: V) => void;
  /** Nombre accesible del grupo de filtros */
  etiqueta: string;
  tema?: TemaUI;
  className?: string;
  /** 'tarjetas': cambio entre vistas de una página, con icono y descripción (solo tema claro) */
  variante?: 'segmentada' | 'tarjetas';
}

/** Filtro segmentado con desplazamiento horizontal en móvil; cada opción mide 44px de alto. */
export function Pestanas<V extends string>({
  opciones,
  valor,
  onCambiar,
  etiqueta,
  tema = 'claro',
  className,
  variante = 'segmentada',
}: PestanasProps<V>) {
  const oscuro = tema === 'oscuro';

  if (variante === 'tarjetas') {
    return (
      <div role="group" aria-label={etiqueta} className={cn('grid gap-3 sm:grid-cols-2 max-w-2xl', className)}>
        {opciones.map(({ valor: opcion, etiqueta: titulo, detalle, icono: Icono, tono }) => {
          const activa = opcion === valor;
          const rojo = tono === 'error';
          return (
            <button
              key={opcion}
              type="button"
              aria-pressed={activa}
              onClick={() => onCambiar(opcion)}
              className={cn(
                'flex items-center gap-3 p-3 rounded-xl border text-left transition-all duration-200',
                activa
                  ? rojo
                    ? 'bg-red-800 border-red-800 shadow-lg shadow-red-900/25'
                    : 'bg-aurea-navy border-aurea-navy shadow-lg shadow-aurea-navy/25'
                  : cn(
                      'hover:shadow-md motion-safe:hover:-translate-y-0.5',
                      rojo
                        ? 'bg-red-50 border-red-200 hover:border-red-400 hover:bg-red-100'
                        : 'bg-white border-aurea-champagne/70 hover:border-aurea-copper hover:bg-cobre-50'
                    )
              )}
            >
              {Icono && (
                <span
                  className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                    activa
                      ? rojo
                        ? 'bg-red-100 text-red-800'
                        : 'bg-aurea-copper text-aurea-navy'
                      : rojo
                        ? 'bg-red-100 text-red-700'
                        : 'bg-cobre-100 text-cobre-600'
                  )}
                  aria-hidden="true"
                >
                  <Icono className="w-5 h-5" />
                </span>
              )}
              <span className="flex-1 min-w-0">
                <span className={cn('block text-sm font-bold', activa ? (rojo ? 'text-white' : 'text-aurea-champagne') : rojo ? 'text-red-800' : 'text-aurea-navy')}>
                  {titulo}
                </span>
                {detalle && (
                  <span className={cn('block text-xs', activa ? 'text-aurea-ivory/80' : 'text-aurea-navy/70')}>
                    {detalle}
                  </span>
                )}
              </span>
              {activa && <CheckCircle2 className={cn('w-5 h-5 shrink-0', rojo ? 'text-red-100' : 'text-aurea-copper')} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    );
  }

  const conColor = opciones.some((o) => o.colorIcono);

  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={cn(
        'flex items-center gap-1 p-1 rounded-xl border overflow-x-auto max-w-full',
        oscuro ? 'bg-tinta-900 border-tinta-800' : 'bg-white border-aurea-champagne/70 shadow-sm',
        conColor && 'w-full sm:w-auto',
        className
      )}
    >
      {opciones.map((op) => {
        const activa = op.valor === valor;
        return (
          <button
            key={op.valor}
            type="button"
            aria-pressed={activa}
            onClick={() => onCambiar(op.valor)}
            className={cn(
              'min-h-tactil px-3.5 rounded-lg text-sm font-medium whitespace-nowrap flex items-center gap-2 transition-colors',
              activa
                ? oscuro
                  ? 'bg-aurea-copper text-aurea-navy font-semibold'
                  : 'bg-aurea-navy text-white font-semibold'
                : oscuro
                  ? 'text-tinta-300 hover:bg-tinta-800 hover:text-white'
                  : 'text-aurea-navy/70 hover:bg-aurea-champagne/30 hover:text-aurea-navy',
              conColor && 'flex-1 sm:flex-none flex-col sm:flex-row justify-center gap-1 sm:gap-2 px-1 py-2 sm:py-0 sm:px-3'
            )}
          >
            {op.punto && (
              <span
                className={cn('w-2 h-2 rounded-full shrink-0', op.punto, activa && 'ring-2 ring-white/50')}
                aria-hidden="true"
              />
            )}
            {op.icono && op.colorIcono && (
              <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', op.colorIcono)} aria-hidden="true">
                <op.icono className="w-4 h-4" />
              </span>
            )}
            {/* Con iconos, etiqueta y conteo van juntos bajo el icono en móvil */}
            <span className={conColor ? 'flex items-center gap-1 sm:gap-1.5' : 'contents'}>
              <span>{op.etiqueta}</span>
              {op.conteo !== undefined && (
                <span
                  className={cn(
                    'px-1.5 rounded-full text-xs font-semibold tabular-nums',
                    activa
                      ? oscuro
                        ? 'bg-aurea-navy/15'
                        : 'bg-white/20'
                      : oscuro
                        ? 'bg-tinta-800 text-tinta-300'
                        : 'bg-aurea-champagne/40 text-aurea-navy'
                  )}
                >
                  {op.conteo}
                </span>
              )}
              {op.alerta && (
                <>
                  <span className="w-2 h-2 rounded-full bg-estado-error-500" aria-hidden="true" />
                  <span className="sr-only">{op.alerta}</span>
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
