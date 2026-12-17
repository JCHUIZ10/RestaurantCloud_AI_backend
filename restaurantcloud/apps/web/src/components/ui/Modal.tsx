import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { X, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';
import { useCapaModal } from '@/shared/hooks/useCapaModal';
import { IconButton } from './IconButton';
import type { TemaUI } from './Button';

export interface ModalProps {
  abierto: boolean;
  onCerrar: () => void;
  titulo: React.ReactNode;
  /** Rótulo corto sobre el título */
  etiqueta?: string;
  descripcion?: React.ReactNode;
  icono?: LucideIcon;
  /** Contenido propio en lugar del icono (ej. inicial de la empresa) */
  emblema?: React.ReactNode;
  /** Cabecera con el degradado «marino» (fichas de detalle) */
  cabeceraMarina?: boolean;
  /** Fondo de cabecera propio en lugar del «marino» (con `cabeceraMarina`): da a cada caso su color de estado */
  claseCabecera?: string;
  /** Color del rótulo sobre el título cuando la cabecera es oscura */
  claseEtiqueta?: string;
  /** Tono del icono de cabecera para diálogos de alerta o bloqueo */
  tono?: 'neutro' | 'alerta' | 'error' | 'ok';
  tamano?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  /**
   * Bordes y divisores reforzados (cabecera y pie en champán con línea cobre, cuerpo marfil).
   * Solo tema claro; por defecto apagado para no alterar las demás vistas.
   */
  contraste?: boolean;
  /** Acciones del pie; se apilan a ancho completo en móvil */
  pie?: React.ReactNode;
  /** Franja fija bajo la cabecera que no se desplaza (pasos de un asistente, resumen en vivo) */
  barra?: React.ReactNode;
  /** false mientras una operación está en curso: desactiva Escape, fondo y botón de cierre */
  cerrable?: boolean;
  /** Ni Escape ni tocar el fondo cierran; solo el botón de cierre (formularios largos) */
  soloCierreExplicito?: boolean;
  tema?: TemaUI;
  /** Contenido de la cabecera a la izquierda del botón de cierre (datos y estado) */
  accesorio?: React.ReactNode;
  /** Ajustes puntuales del panel y del cuerpo (ej. cuerpo a dos columnas con scroll propio) */
  clasePanel?: string;
  claseCuerpo?: string;
  /** Ajuste del pie (por ejemplo, un fondo propio sobre un panel oscuro) */
  clasePie?: string;
  children: React.ReactNode;
}

const ANCHOS = {
  sm: 'md:max-w-sm',
  md: 'md:max-w-lg',
  lg: 'md:max-w-2xl',
  xl: 'md:max-w-4xl',
  '2xl': 'md:max-w-6xl',
};

const ICONO_TONO: Record<TemaUI, Record<NonNullable<ModalProps['tono']>, string>> = {
  claro: {
    neutro: 'bg-aurea-champagne/40 text-aurea-navy border-aurea-copper/30',
    alerta: 'bg-estado-alerta-50 text-estado-alerta-700 border-estado-alerta-200',
    error: 'bg-estado-error-50 text-estado-error-700 border-estado-error-200',
    ok: 'bg-estado-ok-50 text-estado-ok-700 border-estado-ok-200',
  },
  oscuro: {
    neutro: 'bg-tinta-800 text-aurea-champagne border-tinta-700',
    alerta: 'bg-estado-alerta-950/60 text-estado-alerta-300 border-estado-alerta-800',
    error: 'bg-estado-error-950/60 text-estado-error-300 border-estado-error-800',
    ok: 'bg-estado-ok-950/60 text-estado-ok-300 border-estado-ok-800',
  },
};

const ICONO_TONO_CONTRASTE: Record<NonNullable<ModalProps['tono']>, string> = {
  neutro: 'bg-aurea-champagne/50 text-aurea-navy border-cobre-400',
  alerta: 'bg-estado-alerta-100 text-estado-alerta-800 border-estado-alerta-400',
  error: 'bg-estado-error-100 text-estado-error-800 border-estado-error-400',
  ok: 'bg-estado-ok-100 text-estado-ok-800 border-estado-ok-400',
};

/**
 * Modal base (reglas RS4 y A2): hoja inferior a ancho completo en móvil, centrado desde md,
 * cabecera y pie siempre visibles con scroll solo en el cuerpo.
 */
export const Modal: React.FC<ModalProps> = ({
  abierto,
  onCerrar,
  titulo,
  etiqueta,
  descripcion,
  icono: Icono,
  emblema,
  cabeceraMarina = false,
  claseCabecera,
  claseEtiqueta,
  tono = 'neutro',
  tamano = 'md',
  pie,
  barra,
  cerrable = true,
  soloCierreExplicito = false,
  contraste = false,
  tema = 'claro',
  accesorio,
  clasePanel,
  claseCuerpo,
  clasePie,
  children,
}) => {
  const idTitulo = useId();
  const panelRef = useCapaModal<HTMLDivElement>(abierto, onCerrar, cerrable && !soloCierreExplicito);
  const oscuro = tema === 'oscuro';
  const cabeceraOscura = oscuro || cabeceraMarina;
  const reforzado = contraste && !oscuro;

  if (!abierto) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4">
      <div
        className={cn('absolute inset-0 backdrop-blur-sm', oscuro ? 'bg-black/70' : 'bg-aurea-navy/50')}
        onClick={cerrable && !soloCierreExplicito ? onCerrar : undefined}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={cn(
          'relative w-full flex flex-col max-h-[90dvh] rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden border focus:outline-none',
          ANCHOS[tamano],
          oscuro
            ? 'bg-tinta-900 border-tinta-700 text-tinta-100'
            : reforzado
              ? 'bg-white border-cobre-300 text-aurea-navy'
              : 'bg-white border-aurea-champagne/70 text-aurea-navy',
          clasePanel
        )}
      >
        <header
          className={cn(
            'shrink-0 flex items-start gap-3 px-4 sm:px-6 py-4 border-b',
            oscuro
              ? 'border-tinta-800 bg-tinta-950'
              : cabeceraMarina
                ? cn('border-aurea-copper/30', claseCabecera ?? 'bg-marino')
                : reforzado
                  ? 'border-b-2 border-cobre-400 bg-champan-100'
                  : 'border-aurea-champagne/40 bg-aurea-ivory/60'
          )}
        >
          {emblema}
          {Icono && (
            <span
              className={cn(
                'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
                reforzado ? ICONO_TONO_CONTRASTE[tono] : ICONO_TONO[tema][tono]
              )}
              aria-hidden="true"
            >
              <Icono className="w-5 h-5" />
            </span>
          )}
          <div className="flex-1 min-w-0">
            {etiqueta && (
              <p className={cn('text-xs font-semibold uppercase tracking-wide', cabeceraOscura ? (claseEtiqueta ?? 'text-aurea-copper') : reforzado ? 'font-bold text-aurea-navy' : 'text-aurea-navy/60')}>
                {etiqueta}
              </p>
            )}
            <h2
              id={idTitulo}
              className={cn(
                'text-lg leading-snug',
                oscuro ? 'font-semibold text-white' : 'font-serif font-bold text-xl',
                !oscuro && (cabeceraMarina ? 'text-aurea-ivory' : 'text-aurea-navy')
              )}
            >
              {titulo}
            </h2>
            {descripcion && (
              <p className={cn('mt-0.5 text-sm', oscuro ? 'text-tinta-300' : cabeceraMarina ? 'text-aurea-ivory/75' : reforzado ? 'text-aurea-navy/80' : 'text-aurea-navy/70')}>{descripcion}</p>
            )}
          </div>
          {accesorio}
          <IconButton etiqueta="Cerrar" icono={X} tema={cabeceraOscura ? 'oscuro' : 'claro'} onClick={onCerrar} disabled={!cerrable} className="-mr-2 -mt-1" />
        </header>

        {barra && (
          <div className={cn('shrink-0 border-b', oscuro ? 'border-tinta-800' : 'border-aurea-champagne/40')}>{barra}</div>
        )}

        <div className={cn('flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5', reforzado && 'bg-aurea-ivory', claseCuerpo)}>{children}</div>

        {pie && (
          <footer
            className={cn(
              'shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-4 sm:px-6 py-4 border-t',
              '[&>*]:w-full sm:[&>*]:w-auto',
              oscuro
                ? 'border-tinta-800 bg-tinta-950'
                : reforzado
                  ? 'border-t-2 border-cobre-400 bg-champan-100'
                  : 'border-aurea-champagne/40 bg-aurea-ivory/60',
              clasePie
            )}
          >
            {pie}
          </footer>
        )}
      </div>
    </div>,
    document.body
  );
};
