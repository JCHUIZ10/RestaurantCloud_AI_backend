import React from 'react';
import { Check, CheckCircle2, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/utils';

// Piezas que comparten los modales de anulación (anular un plato y anular la comanda completa)

export type TonoSeleccion = 'error' | 'alerta';

export interface OpcionMotivo<T extends string> {
  id: T;
  label: string;
  icono: LucideIcon;
}

const ESTILO_SELECCION: Record<TonoSeleccion, { caja: string; icono: string; texto: string; marca: string }> = {
  error: {
    caja: 'border-estado-error-600 bg-estado-error-50 ring-1 ring-estado-error-600/30',
    icono: 'bg-estado-error-600 text-white',
    texto: 'text-estado-error-900',
    marca: 'bg-estado-error-600',
  },
  alerta: {
    caja: 'border-estado-alerta-700 bg-estado-alerta-50 ring-1 ring-estado-alerta-700/30',
    icono: 'bg-estado-alerta-700 text-white',
    texto: 'text-estado-alerta-900',
    marca: 'bg-estado-alerta-700',
  },
};

const Rotulo: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-xs font-bold uppercase tracking-wide text-cobre-700">{children}</h3>
);

interface MotivosProps<T extends string> {
  /** Nombre del grupo para el lector de pantalla */
  nombre: string;
  opciones: OpcionMotivo<T>[];
  valor: T;
  onCambio: (id: T) => void;
  tono: TonoSeleccion;
  deshabilitado?: boolean;
}

/** Selector de motivo: opciones de 56 px con icono; la elegida cambia de color y lleva una marca. */
export function SelectorMotivo<T extends string>({ nombre, opciones, valor, onCambio, tono, deshabilitado }: MotivosProps<T>) {
  const estilo = ESTILO_SELECCION[tono];
  return (
    <fieldset className="flex flex-col gap-2" disabled={deshabilitado}>
      <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-cobre-700">Motivo</legend>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {opciones.map((op) => {
          const elegida = valor === op.id;
          const Icono = op.icono;
          return (
            <label key={op.id} className="relative block cursor-pointer">
              <input
                type="radio"
                name={nombre}
                value={op.id}
                checked={elegida}
                onChange={() => onCambio(op.id)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-xl border p-2.5 text-left text-sm transition-colors',
                  'peer-focus-visible:ring-2 peer-focus-visible:ring-aurea-navy peer-focus-visible:ring-offset-2',
                  elegida ? estilo.caja : 'border-tinta-200 bg-white hover:border-cobre-300'
                )}
              >
                <span
                  className={cn(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                    elegida ? estilo.icono : 'bg-tinta-100 text-tinta-600'
                  )}
                  aria-hidden="true"
                >
                  <Icono className="h-5 w-5" />
                </span>
                <span className={cn('leading-tight', elegida ? `font-semibold ${estilo.texto}` : 'text-tinta-700')}>{op.label}</span>
              </span>
              {elegida && (
                <span
                  className={cn(
                    'absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full text-white ring-2 ring-white',
                    estilo.marca
                  )}
                  aria-hidden="true"
                >
                  <Check className="h-3 w-3" />
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export const MINIMO_DETALLE = 10;

interface DetalleProps {
  id: string;
  valor: string;
  onCambio: (v: string) => void;
  deshabilitado?: boolean;
}

/** Campo «Qué pasó» con contador de letras y marca al llegar al mínimo. */
export const CampoDetalleAnulacion: React.FC<DetalleProps> = ({ id, valor, onCambio, deshabilitado }) => {
  const cantidad = valor.trim().length;
  const cumple = cantidad >= MINIMO_DETALLE;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id}>
          <Rotulo>Qué pasó</Rotulo>
        </label>
        <span
          aria-live="polite"
          className={cn('flex items-center gap-1 text-xs font-semibold', cumple ? 'text-estado-ok-700' : 'text-tinta-600')}
        >
          {cumple && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {cantidad} letras · mínimo {MINIMO_DETALLE}
        </span>
      </div>
      <textarea
        id={id}
        rows={3}
        value={valor}
        disabled={deshabilitado}
        onChange={(e) => onCambio(e.target.value)}
        placeholder="Cuenta brevemente el motivo. Queda registrado para la administración."
        className="min-h-[6rem] w-full resize-none rounded-xl border border-cobre-300 bg-white p-3 text-sm text-aurea-navy placeholder:text-tinta-400 focus:border-aurea-navy focus:outline-none focus:ring-2 focus:ring-aurea-navy/30"
      />
    </div>
  );
};

interface CasillaProps {
  titulo: string;
  ayuda?: string;
  marcada: boolean;
  onCambio: (v: boolean) => void;
  deshabilitada?: boolean;
  className?: string;
}

/** Casilla de confirmación: caja de 28 px y estado escrito («Falta marcar» / «Confirmado»). */
export const CasillaConfirmacion: React.FC<CasillaProps> = ({ titulo, ayuda, marcada, onCambio, deshabilitada, className }) => (
  <label
    className={cn(
      'relative flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3',
      marcada ? 'border-aurea-navy bg-aurea-navy/5' : 'border-cobre-300 bg-white',
      deshabilitada && 'pointer-events-none opacity-60',
      className
    )}
  >
    <input
      type="checkbox"
      checked={marcada}
      disabled={deshabilitada}
      onChange={(e) => onCambio(e.target.checked)}
      className="peer sr-only"
    />
    <span
      className={cn(
        'grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-aurea-navy peer-focus-visible:ring-offset-2',
        marcada ? 'border-aurea-navy bg-aurea-navy text-aurea-ivory' : 'border-tinta-400 bg-white'
      )}
      aria-hidden="true"
    >
      {marcada && <Check className="h-4 w-4" />}
    </span>
    <span className="mr-auto text-sm">
      <strong className="block font-semibold">{titulo}</strong>
      {ayuda && <span className="text-tinta-600">{ayuda}</span>}
    </span>
    <span
      className={cn(
        'mt-0.5 shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        marcada ? 'bg-estado-ok-100 text-estado-ok-800' : 'bg-estado-alerta-100 text-estado-alerta-800'
      )}
    >
      {marcada ? 'Confirmado' : 'Falta marcar'}
    </span>
  </label>
);

/** Texto de lo que falta para poder confirmar, junto al botón principal. */
export const PendienteConfirmar: React.FC<{ texto: string; className?: string }> = ({ texto, className }) => (
  <p className={cn('flex items-center gap-1.5 text-sm text-tinta-700', className)}>
    <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-dashed border-cobre-700" aria-hidden="true" />
    {texto}
  </p>
);
