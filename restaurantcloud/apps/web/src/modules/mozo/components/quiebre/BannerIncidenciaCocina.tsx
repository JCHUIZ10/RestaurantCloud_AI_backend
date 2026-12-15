import React from 'react';
import { ChevronRight, OctagonAlert, Timer, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui';

interface BannerIncidenciaCocinaProps {
  mesaNumero: string;
  productoNombre: string;
  /** Solo se muestra si se conoce; no se inventa un tiempo. */
  minutosDesdeAlerta?: number;
  onAtender: () => void;
  onCerrar: () => void;
}

export const BannerIncidenciaCocina: React.FC<BannerIncidenciaCocinaProps> = ({
  mesaNumero,
  productoNombre,
  minutosDesdeAlerta,
  onAtender,
  onCerrar,
}) => {
  return (
    <aside
      role="alert"
      aria-label="Plato agotado en cocina"
      className="relative overflow-hidden mx-4 md:mx-6 mt-4 rounded-xl border border-estado-error-200 bg-estado-error-50 p-3 pl-5 flex flex-col sm:flex-row sm:items-center gap-3 shadow-[0_8px_24px_-12px_rgba(11,35,64,0.18)]"
    >
      <span className="absolute inset-y-0 left-0 w-1 bg-estado-error-600" aria-hidden="true" />
      <span className="w-11 h-11 shrink-0 rounded-xl bg-estado-error-700 text-white grid place-items-center motion-safe:animate-pulse">
        <OctagonAlert className="w-6 h-6" aria-hidden="true" />
      </span>
      <div className="mr-auto min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-estado-error-800 flex items-center gap-2">
          Plato agotado
          {typeof minutosDesdeAlerta === 'number' && (
            <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium tabular-nums">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              Hace {minutosDesdeAlerta} min
            </span>
          )}
        </p>
        <p className="text-sm text-aurea-navy">
          <strong className="font-semibold">Mesa {mesaNumero}:</strong> «{productoNombre}» no está disponible. Hay que
          avisar al cliente.
        </p>
      </div>
      <div className="flex items-center gap-2 self-end sm:self-auto">
        <Button onClick={onAtender}>
          Resolver en mesa {mesaNumero}
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </Button>
        <IconButton etiqueta="Minimizar aviso" icono={X} onClick={onCerrar} className="text-estado-error-800 hover:bg-estado-error-100" />
      </div>
    </aside>
  );
};
